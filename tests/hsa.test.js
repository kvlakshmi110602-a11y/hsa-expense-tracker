const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  SAMPLE_ACCOUNT, SAMPLE_EXPENSES, isEligibleCategory, analyzeExpense,
  summarize, listExpenses, validateNewExpense, transition, createStore,
} = require("../lib/hsa");

test("eligible vs ineligible categories", () => {
  assert.equal(isEligibleCategory("Dental"), true);
  assert.equal(isEligibleCategory("Mental Health"), true);
  assert.equal(isEligibleCategory("Gym"), false);
  assert.equal(isEligibleCategory("Cosmetic"), false);
});

test("summary: contribution room and percent used", () => {
  const s = summarize(SAMPLE_EXPENSES);
  assert.equal(s.contributionRoomCents, 430000 - 240000); // $1,900
  assert.equal(s.contributionPercentUsed, 56);
});

test("summary: approved awaiting and available-after-approved", () => {
  const s = summarize(SAMPLE_EXPENSES);
  assert.equal(s.approvedAwaitingCents, 24000 + 2875); // HSA-002 + HSA-010
  assert.equal(s.availableAfterApprovedCents, 285000 - 26875);
});

test("summary: pending eligible excludes ineligible gym expense", () => {
  const s = summarize(SAMPLE_EXPENSES);
  // pending eligible: 4250 + 9500 + 12000 + 65000 (gym 6000 excluded)
  assert.equal(s.pendingEligibleCents, 90750);
  assert.equal(s.coversAllPendingEligible, true);
});

test("summary: status and category totals", () => {
  const s = summarize(SAMPLE_EXPENSES);
  assert.equal(s.byStatus.reimbursed.count, 2);
  assert.equal(s.byStatus.denied.totalCents, 30000);
  assert.equal(s.byCategory.Dental.totalCents, 18000 + 65000);
  assert.equal(s.missingReceiptCount, 2); // HSA-004 pending + HSA-010 approved
});

test("warnings: ineligible, missing receipt, over balance", () => {
  const gym = analyzeExpense(SAMPLE_EXPENSES.find((e) => e.id === "HSA-006"));
  assert.equal(gym.eligible, false);
  assert.match(gym.warnings.join(" "), /not eligible/);
  const noReceipt = analyzeExpense(SAMPLE_EXPENSES.find((e) => e.id === "HSA-004"));
  assert.match(noReceipt.warnings.join(" "), /No receipt/);
  const huge = analyzeExpense({ id: "X", date: "2026-12-01", provider: "P", category: "Medical", amountCents: 999999, receipt: true, status: "pending", note: "" });
  assert.match(huge.warnings.join(" "), /exceeds/);
});

test("list: filter by status and category, search, sort", () => {
  assert.equal(listExpenses(SAMPLE_EXPENSES, { status: "pending" }).length, 5);
  assert.equal(listExpenses(SAMPLE_EXPENSES, { category: "Prescription" }).length, 2);
  assert.equal(listExpenses(SAMPLE_EXPENSES, { query: "dental" }).length, 2);
  const byAmount = listExpenses(SAMPLE_EXPENSES, { sort: "amount-desc" });
  assert.equal(byAmount[0].id, "HSA-009"); // $650 crown is largest
});

test("validation rejects bad input with field errors", () => {
  const errors = validateNewExpense({ provider: "", category: "Travel", amountCents: -5, date: "12/01/2026", receipt: "yes" });
  assert.deepEqual(Object.keys(errors).sort(), ["amountCents", "category", "date", "provider", "receipt"]);
  assert.deepEqual(validateNewExpense({ provider: "Clinic", category: "Medical", amountCents: 1000, date: "2026-12-20", receipt: true }), {});
});

test("state machine: pending -> approved -> reimbursed", () => {
  const pending = SAMPLE_EXPENSES.find((e) => e.id === "HSA-003");
  const approved = transition(pending, "approve");
  assert.equal(approved.expense.status, "approved");
  const paid = transition(approved.expense, "reimburse");
  assert.equal(paid.expense.status, "reimbursed");
});

test("state machine: cannot reimburse before approval, cannot move backwards", () => {
  const pending = SAMPLE_EXPENSES.find((e) => e.id === "HSA-003");
  assert.match(transition(pending, "reimburse").error, /approve it first/);
  const reimbursed = SAMPLE_EXPENSES.find((e) => e.id === "HSA-001");
  assert.match(transition(reimbursed, "approve").error, /Cannot approve/);
  assert.match(transition(reimbursed, "deny", { reason: "x" }).error, /Cannot deny/);
});

test("state machine: ineligible category cannot be approved", () => {
  const gym = SAMPLE_EXPENSES.find((e) => e.id === "HSA-006");
  assert.match(transition(gym, "approve").error, /not eligible/);
});

test("state machine: over-balance expense cannot be approved", () => {
  const big = { id: "X", date: "2026-12-01", provider: "P", category: "Medical", amountCents: SAMPLE_ACCOUNT.balanceCents + 1, receipt: true, status: "pending", note: "" };
  assert.match(transition(big, "approve").error, /exceeds/);
});

test("state machine: deny requires a reason and records it", () => {
  const pending = SAMPLE_EXPENSES.find((e) => e.id === "HSA-005");
  assert.match(transition(pending, "deny").error, /reason is required/);
  const denied = transition(pending, "deny", { reason: "Duplicate submission (sample)" });
  assert.equal(denied.expense.status, "denied");
  assert.equal(denied.expense.denialReason, "Duplicate submission (sample)");
});

test("store: add assigns next id and starts pending; unknown id 404s at store level", () => {
  const store = createStore();
  const added = store.add({ provider: "Sample Clinic", category: "Medical", amountCents: 5000, date: "2026-12-20", receipt: true });
  assert.equal(added.expense.id, "HSA-011");
  assert.equal(added.expense.status, "pending");
  assert.equal(store.get("HSA-999"), null);
  assert.equal(store.transition("HSA-999", "approve").notFound, true);
  assert.equal(store.summary().byStatus.pending.count, 6);
});
