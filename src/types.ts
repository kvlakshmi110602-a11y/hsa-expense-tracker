export type ExpenseStatus = "pending" | "approved" | "reimbursed" | "denied";

export interface HsaExpense {
  id: string;
  date: string; // YYYY-MM-DD
  provider: string;
  category: string;
  amountCents: number; // integer cents, never float dollars
  receipt: boolean;
  status: ExpenseStatus;
  note: string;
  denialReason?: string;
  eligible: boolean;
  warnings: string[];
}

export interface HsaSummary {
  balanceCents: number;
  contributionsYtdCents: number;
  annualLimitCents: number; // sample limit, illustrative only
  contributionRoomCents: number;
  contributionPercentUsed: number;
  approvedAwaitingCents: number;
  availableAfterApprovedCents: number;
  pendingEligibleCents: number;
  coversAllPendingEligible: boolean;
  missingReceiptCount: number;
}
