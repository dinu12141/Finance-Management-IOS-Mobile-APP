import { Customer, Loan, Payment } from "@/src/db/models";
import { summarizeLoan } from "./interest";

export interface DashboardMetrics {
  totalLent: number;
  activeLoansCount: number;
  totalCollectedInterest: number;
  pendingInterest: number;
  pendingCapital: number;
  todaysCollection: number;
  overdueCount: number;
  monthlyIncome: number;
  monthlyTrend: number[]; // last 6 months profit
  activeCount: number;
  completedCount: number;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function computeDashboard(
  customers: Customer[],
  loans: Loan[],
  payments: Payment[],
): DashboardMetrics {
  const today = startOfDay(new Date());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  let totalLent = 0;
  let activeLoansCount = 0;
  let pendingInterest = 0;
  let pendingCapital = 0;
  let overdueCount = 0;
  let completedCount = 0;

  for (const l of loans) {
    if (l.status === "settled" || l.status === "written_off") {
      completedCount++;
      continue;
    }
    activeLoansCount++;
    totalLent += l.principal;
    const ps = payments.filter((p) => p.loanId === l.id);
    const s = summarizeLoan(l, ps);
    pendingInterest += s.pendingInterest;
    pendingCapital += s.pendingCapital;
    if (s.isOverdue) overdueCount++;
  }

  const totalCollectedInterest = payments
    .filter((p) => p.type === "interest" || p.type === "full_settlement")
    .reduce((a, p) => a + (p.type === "interest" ? p.amount : 0), 0);

  const todaysCollection = payments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= today && d < tomorrow;
    })
    .reduce((a, p) => a + p.amount, 0);

  // monthly income — interest payments grouped by month for last 6 months
  const months: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = new Date();
    m.setMonth(m.getMonth() - i, 1);
    m.setHours(0, 0, 0, 0);
    const next = new Date(m);
    next.setMonth(next.getMonth() + 1);
    const total = payments
      .filter((p) => {
        const d = new Date(p.date);
        return d >= m && d < next && (p.type === "interest" || p.type === "penalty");
      })
      .reduce((a, p) => a + p.amount, 0);
    months.push(total);
  }

  return {
    totalLent,
    activeLoansCount,
    totalCollectedInterest,
    pendingInterest,
    pendingCapital,
    todaysCollection,
    overdueCount,
    monthlyIncome: months[months.length - 1] ?? 0,
    monthlyTrend: months,
    activeCount: activeLoansCount,
    completedCount,
  };
}

export interface DueRow {
  loan: Loan;
  customer: Customer | null;
  dueDate: Date;
  outstanding: number;
  status: "due_today" | "upcoming" | "overdue";
  daysDiff: number;
}

export function computeDueList(
  customers: Customer[],
  loans: Loan[],
  payments: Payment[],
): DueRow[] {
  const today = startOfDay(new Date());
  const rows: DueRow[] = [];
  for (const l of loans) {
    if (l.status !== "active") continue;
    const ps = payments.filter((p) => p.loanId === l.id);
    const s = summarizeLoan(l, ps);
    const due = s.nextDueDate ? new Date(s.nextDueDate) : null;
    if (!due) continue;
    const diffDays = Math.floor((+due - +today) / 86_400_000);
    let status: DueRow["status"] = "upcoming";
    if (s.isOverdue) status = "overdue";
    else if (diffDays === 0) status = "due_today";
    rows.push({
      loan: l,
      customer: customers.find((c) => c.id === l.customerId) ?? null,
      dueDate: due,
      outstanding: s.totalOutstanding,
      status,
      daysDiff: diffDays,
    });
  }
  return rows.sort((a, b) => +a.dueDate - +b.dueDate);
}
