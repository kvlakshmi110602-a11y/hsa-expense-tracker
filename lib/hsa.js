// HSA Expense Tracker — shared core. Sample/fake data only, not tax or medical advice.
// Money is integer cents everywhere; division/rounding happens once at display time.

const ELIGIBLE_CATEGORIES = ["Medical", "Dental", "Vision", "Prescription", "Mental Health"];
const INELIGIBLE_CATEGORIES = ["Cosmetic", "General Wellness", "Gym"];
const ALL_CATEGORIES = [...ELIGIBLE_CATEGORIES, ...INELIGIBLE_CATEGORIES];
const STATUSES = ["pending", "approved", "reimbursed", "denied"];

// Sample account. annualLimitCents is an illustrative sample limit, not a tax figure.
const SAMPLE_ACCOUNT = {
  balanceCents: 285000, // $2,850.00
  contributionsYtdCents: 240000, // $2,400.00
  annualLimitCents: 430000, // $4,300.00 sample limit
};

const SAMPLE_EXPENSES = [
  { id: "HSA-001", date: "2026-11-04", provider: "Sample Dental Studio", category: "Dental", amountCents: 18000, receipt: true, status: "reimbursed", note: "Cleaning + X-rays (sample)" },
  { id: "HSA-002", date: "2026-11-18", provider: "Sample Vision Center", category: "Vision", amountCents: 24000, receipt: true, status: "approved", note: "Prescription glasses (sample)" },
  { id: "HSA-003", date: "2026-12-02", provider: "Sample Pharmacy", category: "Prescription", amountCents: 4250, receipt: true, status: "pending", note: "Monthly prescription (sample)" },
  { id: "HSA-004", date: "2026-12-05", provider: "Sample Clinic", category: "Medical", amountCents: 9500, receipt: false, status: "pending", note: "Office visit copay (sample) — receipt missing" },
  { id: "HSA-005", date: "2026-12-08", provider: "Sample Therapy Practice", category: "Mental Health", amountCents: 12000, receipt: true, status: "pending", note: "Therapy session (sample)" },
  { id: "HSA-006", date: "2026-12-10", provider: "Sample Gym", category: "Gym", amountCents: 6000, receipt: true, status: "pending", note: "Gym membership (sample) — generally ineligible" },
  { id: "HSA-007", date: "2026-10-21", provider: "Sample Clinic", category: "Medical", amountCents: 35000, receipt: true, status: "reimbursed", note: "Lab work (sample)" },
  { id: "HSA-008", date: "2026-12-12", provider: "Sample Cosmetic Studio", category: "Cosmetic", amountCents: 30000, receipt: true, status: "denied", note: "Cosmetic procedure (sample)", denialReason: "Cosmetic category is not eligible in this sample ruleset" },
  { id: "HSA-009", date: "2026-12-15", provider: "Sample Dental Studio", category: "Dental", amountCents: 65000, receipt: true, status: "pending", note: "Crown (sample)" },
  { id: "HSA-010", date: "2026-12-18", provider: "Sample Pharmacy", category: "Prescription", amountCents: 2875, receipt: false, status: "approved", note: "Prescription refill (sample) — receipt missing" },
];

function isEligibleCategory(category) {
  return ELIGIBLE_CATEGORIES.includes(category);
}

function analyzeExpense(expense, account = SAMPLE_ACCOUNT) {
  const eligible = isEligibleCategory(expense.category);
  const warnings = [];
  if (!eligible) warnings.push(`Category "${expense.category}" is not eligible in this sample ruleset`);
  if (!expense.receipt) warnings.push("No receipt on file — keep documentation before reimbursing");
  if (expense.amountCents > account.balanceCents) warnings.push("Amount exceeds the current sample balance");
  return { ...expense, eligible, warnings };
}

function summarize(expenses, account = SAMPLE_ACCOUNT) {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, { count: 0, totalCents: 0 }]));
  const byCategory = {};
  for (const e of expenses) {
    byStatus[e.status].count += 1;
    byStatus[e.status].totalCents += e.amountCents;
    if (!byCategory[e.category]) byCategory[e.category] = { count: 0, totalCents: 0, eligible: isEligibleCategory(e.category) };
    byCategory[e.category].count += 1;
    byCategory[e.category].totalCents += e.amountCents;
  }
  const approvedAwaitingCents = byStatus.approved.totalCents;
  const pendingEligibleCents = expenses
    .filter((e) => e.status === "pending" && isEligibleCategory(e.category))
    .reduce((sum, e) => sum + e.amountCents, 0);
  return {
    balanceCents: account.balanceCents,
    contributionsYtdCents: account.contributionsYtdCents,
    annualLimitCents: account.annualLimitCents,
    contributionRoomCents: Math.max(0, account.annualLimitCents - account.contributionsYtdCents),
    contributionPercentUsed: Math.round((account.contributionsYtdCents / account.annualLimitCents) * 100),
    approvedAwaitingCents,
    // Money already committed to approved-but-not-yet-paid reimbursements.
    availableAfterApprovedCents: account.balanceCents - approvedAwaitingCents,
    pendingEligibleCents,
    // If every eligible pending expense were approved and paid, would the balance cover it?
    coversAllPendingEligible: account.balanceCents - approvedAwaitingCents >= pendingEligibleCents,
    missingReceiptCount: expenses.filter((e) => !e.receipt && e.status !== "denied").length,
    byStatus,
    byCategory,
  };
}

function listExpenses(expenses, { status, category, query, sort = "date-desc" } = {}, account = SAMPLE_ACCOUNT) {
  let rows = expenses.map((e) => analyzeExpense(e, account));
  if (status) rows = rows.filter((e) => e.status === status);
  if (category) rows = rows.filter((e) => e.category === category);
  if (query) {
    const q = String(query).toLowerCase();
    rows = rows.filter((e) => `${e.provider} ${e.note} ${e.id}`.toLowerCase().includes(q));
  }
  const sorts = {
    "date-desc": (a, b) => b.date.localeCompare(a.date),
    "date-asc": (a, b) => a.date.localeCompare(b.date),
    "amount-desc": (a, b) => b.amountCents - a.amountCents,
    "amount-asc": (a, b) => a.amountCents - b.amountCents,
  };
  rows.sort(sorts[sort] || sorts["date-desc"]);
  return rows;
}

function validateNewExpense(input = {}) {
  const errors = {};
  if (!input.provider || !String(input.provider).trim()) errors.provider = "Provider is required";
  if (!ALL_CATEGORIES.includes(input.category)) errors.category = `Category must be one of: ${ALL_CATEGORIES.join(", ")}`;
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) errors.amountCents = "Amount must be a positive integer number of cents";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || "") || Number.isNaN(Date.parse(input.date))) errors.date = "Date must be YYYY-MM-DD";
  if (typeof input.receipt !== "boolean") errors.receipt = "Receipt must be true or false";
  return errors;
}

// Reimbursement state machine: pending -> approved -> reimbursed; pending -> denied (reason required).
// Approved/reimbursed/denied cannot go backwards; ineligible or over-balance expenses cannot be approved.
function transition(expense, action, { reason, account = SAMPLE_ACCOUNT } = {}) {
  if (!expense) return { error: "Expense not found" };
  if (action === "approve") {
    if (expense.status !== "pending") return { error: `Cannot approve an expense that is ${expense.status}` };
    if (!isEligibleCategory(expense.category)) return { error: `Category "${expense.category}" is not eligible in this sample ruleset` };
    if (expense.amountCents > account.balanceCents) return { error: "Amount exceeds the current sample balance" };
    return { expense: { ...expense, status: "approved" } };
  }
  if (action === "reimburse") {
    if (expense.status !== "approved") return { error: `Cannot reimburse an expense that is ${expense.status}; approve it first` };
    return { expense: { ...expense, status: "reimbursed" } };
  }
  if (action === "deny") {
    if (expense.status !== "pending") return { error: `Cannot deny an expense that is ${expense.status}` };
    if (!reason || !String(reason).trim()) return { error: "A denial reason is required" };
    return { expense: { ...expense, status: "denied", denialReason: String(reason).trim() } };
  }
  return { error: `Unknown action "${action}" (use approve, reimburse, or deny)` };
}

function createStore() {
  let expenses = SAMPLE_EXPENSES.map((e) => ({ ...e }));
  let nextId = SAMPLE_EXPENSES.length + 1;
  return {
    account: { ...SAMPLE_ACCOUNT },
    list: (opts) => listExpenses(expenses, opts),
    summary: () => summarize(expenses),
    get: (id) => {
      const found = expenses.find((e) => e.id === id);
      return found ? analyzeExpense(found) : null;
    },
    add(input) {
      const errors = validateNewExpense(input);
      if (Object.keys(errors).length) return { errors };
      const expense = {
        id: `HSA-${String(nextId++).padStart(3, "0")}`,
        date: input.date,
        provider: String(input.provider).trim(),
        category: input.category,
        amountCents: input.amountCents,
        receipt: input.receipt,
        status: "pending",
        note: input.note ? String(input.note) : "",
      };
      expenses = [expense, ...expenses];
      return { expense: analyzeExpense(expense) };
    },
    transition(id, action, opts) {
      const idx = expenses.findIndex((e) => e.id === id);
      if (idx === -1) return { error: "Expense not found", notFound: true };
      const result = transition(expenses[idx], action, opts);
      if (result.error) return result;
      expenses[idx] = result.expense;
      return { expense: analyzeExpense(result.expense) };
    },
  };
}

module.exports = {
  ELIGIBLE_CATEGORIES, INELIGIBLE_CATEGORIES, ALL_CATEGORIES, STATUSES,
  SAMPLE_ACCOUNT, SAMPLE_EXPENSES,
  isEligibleCategory, analyzeExpense, summarize, listExpenses, validateNewExpense, transition, createStore,
};
