import { BorrowedMoney, BorrowedPayment } from "@/src/db/models";

export interface BorrowedSummary {
  totalBorrowed: number;
  totalInterestPayable: number;
  totalInterestPaid: number;
  pendingInterest: number;
  totalCapitalPaid: number;
  pendingCapital: number;
  totalOutstanding: number;
  isOverdue: boolean;
  nextDueDate: string | null;
  daysSinceStart: number;
  cyclesElapsed: number;
}

function daysBetween(a: Date, b: Date) {
  return Math.max(0, Math.floor((+b - +a) / 86_400_000));
}

function getCycleDays(b: BorrowedMoney): number {
  switch (b.interestType) {
    case "daily":
      return 1;
    case "weekly":
      return 7;
    case "monthly":
      return 30;
    case "custom":
      return b.customDays ?? 30;
    default:
      return 0; // no_interest
  }
}

export function summarizeBorrowed(
  b: BorrowedMoney,
  payments: BorrowedPayment[],
): BorrowedSummary {
  const now = new Date();
  const start = new Date(b.startDate);
  const daysSinceStart = daysBetween(start, now);

  // Capital payments
  const capitalPaid = payments
    .filter((p) => p.type === "capital" || p.type === "full_settlement")
    .reduce((a, p) => a + p.amount, 0);
  const pendingCapital = Math.max(0, b.amount - capitalPaid);

  // Interest calculation
  let totalInterestPayable = 0;
  let cyclesElapsed = 0;

  if (b.interestEnabled && b.interestType !== "no_interest") {
    const cycleDays = getCycleDays(b);
    if (cycleDays > 0) {
      cyclesElapsed = Math.floor(daysSinceStart / cycleDays);
      // Interest is calculated on remaining principal
      totalInterestPayable = pendingCapital * (b.interestRate / 100) * cyclesElapsed;
    }
  }

  const interestPaid = payments
    .filter((p) => p.type === "interest")
    .reduce((a, p) => a + p.amount, 0);

  const penaltyPaid = payments
    .filter((p) => p.type === "penalty")
    .reduce((a, p) => a + p.amount, 0);

  const pendingInterest = Math.max(0, totalInterestPayable - interestPaid - penaltyPaid);
  const totalOutstanding = pendingCapital + pendingInterest;

  // Overdue check
  let isOverdue = false;
  if (b.dueDate) {
    isOverdue = new Date(b.dueDate) < now && b.status !== "settled" && b.status !== "written_off";
  }

  // Next due date
  let nextDueDate: string | null = null;
  if (b.interestEnabled && b.interestType !== "no_interest" && b.status === "active") {
    const cycleDays = getCycleDays(b);
    if (cycleDays > 0) {
      const nextCycle = new Date(start);
      nextCycle.setDate(nextCycle.getDate() + cycleDays * (cyclesElapsed + 1));
      nextDueDate = nextCycle.toISOString();
    }
  }
  if (!nextDueDate && b.dueDate) {
    nextDueDate = b.dueDate;
  }

  return {
    totalBorrowed: b.amount,
    totalInterestPayable,
    totalInterestPaid: interestPaid + penaltyPaid,
    pendingInterest,
    totalCapitalPaid: capitalPaid,
    pendingCapital,
    totalOutstanding,
    isOverdue,
    nextDueDate,
    daysSinceStart,
    cyclesElapsed,
  };
}

export interface BorrowedDashboardMetrics {
  totalBorrowed: number;
  activeBorrowedCount: number;
  totalInterestExpense: number;
  pendingInterestPayable: number;
  pendingCapitalPayable: number;
  overdueCount: number;
  todaysRepayment: number;
  settledCount: number;
}

export function computeBorrowedDashboard(
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[],
): BorrowedDashboardMetrics {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  let totalBorrowed = 0;
  let activeBorrowedCount = 0;
  let pendingInterestPayable = 0;
  let pendingCapitalPayable = 0;
  let overdueCount = 0;
  let settledCount = 0;

  for (const b of borrowed) {
    if (b.status === "settled" || b.status === "written_off") {
      settledCount++;
      continue;
    }
    activeBorrowedCount++;
    totalBorrowed += b.amount;
    const ps = borrowedPayments.filter((p) => p.borrowedId === b.id);
    const s = summarizeBorrowed(b, ps);
    pendingInterestPayable += s.pendingInterest;
    pendingCapitalPayable += s.pendingCapital;
    if (s.isOverdue) overdueCount++;
  }

  const totalInterestExpense = borrowedPayments
    .filter((p) => p.type === "interest" || p.type === "penalty")
    .reduce((a, p) => a + p.amount, 0);

  const todaysRepayment = borrowedPayments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= today && d < tomorrow;
    })
    .reduce((a, p) => a + p.amount, 0);

  return {
    totalBorrowed,
    activeBorrowedCount,
    totalInterestExpense,
    pendingInterestPayable,
    pendingCapitalPayable,
    overdueCount,
    todaysRepayment,
    settledCount,
  };
}
