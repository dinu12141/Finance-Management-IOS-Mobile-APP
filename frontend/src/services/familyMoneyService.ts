import { FamilyMoneyRecord, FamilyPayment } from "@/src/db/models";

export interface FamilyMoneySummary {
  totalGiven: number;
  totalRepaid: number;
  pendingPrincipal: number;
  pendingInterest: number;
  totalOutstanding: number;
  isOverdue: boolean;
  daysSinceStart: number;
  cyclesElapsed: number;
}

function daysBetween(a: Date, b: Date) {
  return Math.max(0, Math.floor((+b - +a) / 86_400_000));
}

function getCycleDays(b: FamilyMoneyRecord): number {
  switch (b.repaymentCycle) {
    case "daily":
      return 1;
    case "weekly":
      return 7;
    case "monthly":
      return 30;
    case "custom":
      return b.customDays ?? 30;
    default:
      return 0;
  }
}

export function summarizeFamilyMoney(
  record: FamilyMoneyRecord,
  payments: FamilyPayment[],
): FamilyMoneySummary {
  const now = new Date();
  const start = new Date(record.givenDate);
  const daysSinceStart = daysBetween(start, now);

  const totalRepaid = payments.reduce((sum, p) => sum + p.amount, 0);

  if (record.isGift) {
    return {
      totalGiven: record.amount,
      totalRepaid,
      pendingPrincipal: 0,
      pendingInterest: 0,
      totalOutstanding: 0,
      isOverdue: false,
      daysSinceStart,
      cyclesElapsed: 0,
    };
  }

  const pendingCapital = Math.max(0, record.amount - totalRepaid);

  let interestPayable = 0;
  let cyclesElapsed = 0;

  if (record.interestEnabled && record.interestRate && record.repaymentCycle !== "no_interest") {
    const cycleDays = getCycleDays(record);
    if (cycleDays > 0) {
      cyclesElapsed = Math.floor(daysSinceStart / cycleDays);
      interestPayable = record.amount * (record.interestRate / 100) * cyclesElapsed;
    }
  }

  // Repayments first pay off interest, then principal
  const pendingInterest = Math.max(0, interestPayable - Math.max(0, totalRepaid - record.amount));
  const totalOutstanding = record.status === "written_off" ? 0 : pendingCapital + pendingInterest;

  let isOverdue = false;
  if (record.expectedReturnDate && record.status === "active") {
    isOverdue = new Date(record.expectedReturnDate) < now && totalOutstanding > 0;
  }

  return {
    totalGiven: record.amount,
    totalRepaid,
    pendingPrincipal: record.status === "written_off" ? 0 : pendingCapital,
    pendingInterest: record.status === "written_off" ? 0 : pendingInterest,
    totalOutstanding,
    isOverdue,
    daysSinceStart,
    cyclesElapsed,
  };
}

export interface FamilyDashboardMetrics {
  totalGiven: number;
  totalPending: number;
  totalRepaid: number;
  totalWrittenOff: number;
  totalGifts: number;
  activeCount: number;
  overdueCount: number;
}

export function computeFamilyDashboard(
  records: FamilyMoneyRecord[],
  payments: FamilyPayment[],
): FamilyDashboardMetrics {
  let totalGiven = 0;
  let totalPending = 0;
  let totalRepaid = 0;
  let totalWrittenOff = 0;
  let totalGifts = 0;
  let activeCount = 0;
  let overdueCount = 0;

  for (const r of records) {
    const ps = payments.filter((p) => p.familyMoneyRecordId === r.id);
    const sum = summarizeFamilyMoney(r, ps);

    totalRepaid += sum.totalRepaid;

    if (r.isGift) {
      totalGifts += r.amount;
    } else if (r.status === "written_off") {
      totalWrittenOff += Math.max(0, r.amount - sum.totalRepaid);
    } else {
      totalGiven += r.amount;
      totalPending += sum.totalOutstanding;
      if (r.status === "active") {
        activeCount++;
        if (sum.isOverdue) overdueCount++;
      }
    }
  }

  return {
    totalGiven,
    totalPending,
    totalRepaid,
    totalWrittenOff,
    totalGifts,
    activeCount,
    overdueCount,
  };
}
