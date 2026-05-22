import { Loan, Payment } from "@/src/db/models";

const MS_DAY = 86_400_000;

export function daysBetween(start: string | Date, end: string | Date): number {
  const s = typeof start === "string" ? new Date(start) : start;
  const e = typeof end === "string" ? new Date(end) : end;
  return Math.max(0, Math.floor((+e - +s) / MS_DAY));
}

export function cycleDays(loan: Loan): number {
  switch (loan.interestType) {
    case "daily":
      return 1;
    case "weekly":
      return 7;
    case "monthly":
      return 30;
    case "custom":
      return Math.max(1, loan.customDays ?? 30);
  }
}

/** Expected accrued interest (simple interest, percent per cycle). */
export function expectedInterest(loan: Loan, asOf: Date = new Date()): number {
  const days = daysBetween(loan.startDate, asOf);
  const cycle = cycleDays(loan);
  const cycles = days / cycle;
  return round2(loan.principal * (loan.interestRate / 100) * cycles);
}

/** Penalty interest accrued past dueDate + grace. */
export function penaltyInterest(loan: Loan, asOf: Date = new Date()): number {
  if (!loan.dueDate || !loan.penaltyRate) return 0;
  const due = new Date(loan.dueDate);
  due.setDate(due.getDate() + (loan.graceDays ?? 0));
  if (asOf <= due) return 0;
  const overdueDays = daysBetween(due, asOf);
  const cycle = cycleDays(loan);
  const cycles = overdueDays / cycle;
  return round2(loan.principal * (loan.penaltyRate / 100) * cycles);
}

export interface LoanSummary {
  principal: number;
  expectedInterest: number;
  penalty: number;
  paidInterest: number;
  paidCapital: number;
  paidPenalty: number;
  pendingInterest: number;
  pendingCapital: number;
  pendingPenalty: number;
  totalPaid: number;
  totalPayable: number;
  totalOutstanding: number;
  isOverdue: boolean;
  daysOverdue: number;
  nextDueDate?: string;
}

export function summarizeLoan(
  loan: Loan,
  payments: Payment[],
  asOf: Date = new Date(),
): LoanSummary {
  const ei = expectedInterest(loan, asOf);
  const pen = penaltyInterest(loan, asOf);

  const paid = payments.reduce(
    (acc, p) => {
      if (p.type === "interest") acc.interest += p.amount;
      else if (p.type === "capital") acc.capital += p.amount;
      else if (p.type === "penalty") acc.penalty += p.amount;
      else if (p.type === "full_settlement") acc.settle += p.amount;
      return acc;
    },
    { interest: 0, capital: 0, penalty: 0, settle: 0 },
  );

  // full_settlement payments reduce outstanding holistically (apply to penalty -> interest -> capital)
  let remainingSettle = paid.settle;
  let paidPenalty = paid.penalty;
  let paidInterest = paid.interest;
  let paidCapital = paid.capital;

  const penDue = Math.max(0, pen - paidPenalty);
  const useForPen = Math.min(remainingSettle, penDue);
  paidPenalty += useForPen;
  remainingSettle -= useForPen;

  const intDue = Math.max(0, ei - paidInterest);
  const useForInt = Math.min(remainingSettle, intDue);
  paidInterest += useForInt;
  remainingSettle -= useForInt;

  const capDue = Math.max(0, loan.principal - paidCapital);
  const useForCap = Math.min(remainingSettle, capDue);
  paidCapital += useForCap;
  remainingSettle -= useForCap;

  const pendingInterest = round2(Math.max(0, ei - paidInterest));
  const pendingCapital = round2(Math.max(0, loan.principal - paidCapital));
  const pendingPenalty = round2(Math.max(0, pen - paidPenalty));

  const totalPaid = round2(paidInterest + paidCapital + paidPenalty);
  const totalPayable = round2(loan.principal + ei + pen);
  const totalOutstanding = round2(pendingInterest + pendingCapital + pendingPenalty);

  const due = loan.dueDate ? new Date(loan.dueDate) : null;
  const isOverdue = !!due && asOf > due && totalOutstanding > 0;
  const daysOverdue = due && isOverdue ? daysBetween(due, asOf) : 0;

  // next due cycle date (start + ceil(daysSinceStart/cycle)*cycle)
  const days = daysBetween(loan.startDate, asOf);
  const cycle = cycleDays(loan);
  const cyclesPassed = Math.floor(days / cycle);
  const next = new Date(loan.startDate);
  next.setDate(next.getDate() + (cyclesPassed + 1) * cycle);

  return {
    principal: loan.principal,
    expectedInterest: ei,
    penalty: pen,
    paidInterest: round2(paidInterest),
    paidCapital: round2(paidCapital),
    paidPenalty: round2(paidPenalty),
    pendingInterest,
    pendingCapital,
    pendingPenalty,
    totalPaid,
    totalPayable,
    totalOutstanding,
    isOverdue,
    daysOverdue,
    nextDueDate: next.toISOString(),
  };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function formatCurrency(amount: number, symbol = "\u20A8"): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  const [whole, frac = ""] = abs.toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${symbol} ${grouped}.${frac.padEnd(2, "0")}`;
}

export function formatCompact(amount: number, symbol = "\u20A8"): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${symbol} ${(amount / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${symbol} ${(amount / 1_000).toFixed(1)}K`;
  return formatCurrency(amount, symbol);
}
