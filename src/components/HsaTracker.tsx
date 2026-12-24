import React, { useEffect, useState } from "react";
import type { HsaExpense, HsaSummary } from "../types";

const money = (cents: number) =>
  "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });

export function HsaTracker() {
  const [summary, setSummary] = useState<HsaSummary | null>(null);
  const [expenses, setExpenses] = useState<HsaExpense[]>([]);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    const [s, list] = await Promise.all([
      fetch("/api/summary").then((r) => r.json()),
      fetch(`/api/expenses${status ? `?status=${status}` : ""}`).then((r) => r.json()),
    ]);
    setSummary(s);
    setExpenses(list.expenses);
  };

  useEffect(() => { load(); }, [status]);

  const act = async (id: string, action: "approve" | "reimburse") => {
    const res = await fetch(`/api/expenses/${id}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await res.json();
    setMessage(res.ok ? `${body.id} is now ${body.status}.` : `Could not update: ${body.error}`);
    await load();
  };

  return (
    <main>
      <h1>HSA Expense Tracker</h1>
      <p>Sample/fake data only — not tax or medical advice.</p>
      {summary && (
        <section aria-live="polite" aria-label="Account summary">
          <p>Balance: <strong>{money(summary.balanceCents)}</strong></p>
          <p>Available after approved reimbursements: <strong>{money(summary.availableAfterApprovedCents)}</strong></p>
          <p>Pending eligible expenses: <strong>{money(summary.pendingEligibleCents)}</strong>
            {summary.coversAllPendingEligible ? " (balance covers them)" : " (balance would not cover all of them)"}</p>
          <p>Contribution room vs sample limit: <strong>{money(summary.contributionRoomCents)}</strong>
            ({summary.contributionPercentUsed}% used)</p>
          <p>Expenses missing a receipt: <strong>{summary.missingReceiptCount}</strong></p>
        </section>
      )}
      <label>
        Status{" "}
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="reimbursed">Reimbursed</option>
          <option value="denied">Denied</option>
        </select>
      </label>
      <table>
        <caption>Sample HSA expenses; warnings are text, never colour alone</caption>
        <thead>
          <tr><th>Date</th><th>Provider</th><th>Category</th><th>Amount</th><th>Status</th><th>Warnings</th><th>Action</th></tr>
        </thead>
        <tbody>
          {expenses.map((e) => (
            <tr key={e.id}>
              <td>{e.date}</td>
              <td>{e.provider}</td>
              <td>{e.category}{e.eligible ? "" : " (ineligible)"}</td>
              <td>{money(e.amountCents)}</td>
              <td>{e.status}</td>
              <td>{e.warnings.join("; ")}</td>
              <td>
                {e.status === "pending" && <button onClick={() => act(e.id, "approve")}>Approve</button>}
                {e.status === "approved" && <button onClick={() => act(e.id, "reimburse")}>Reimburse</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p aria-live="polite">{message}</p>
    </main>
  );
}
