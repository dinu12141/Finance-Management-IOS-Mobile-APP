import { Customer, Loan, Payment, Lender, BorrowedMoney, BorrowedPayment, FamilyMember, FamilyMoneyRecord, FamilyPayment, Asset } from "@/src/db/models";
import { summarizeLoan } from "./interest";
import { summarizeBorrowed } from "./borrowedInterest";
import { summarizeFamilyMoney } from "./familyMoneyService";
import { computeNetWorth } from "./netWorthService";

export interface DateFilterRange {
  start: Date;
  end: Date;
}

export function getDateRange(filter: "today" | "this_week" | "this_month" | "last_month" | "custom", customStart?: string, customEnd?: string): DateFilterRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  switch (filter) {
    case "today":
      break;
    case "this_week": {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      end.setDate(end.getDate() + (6 - day));
      break;
    }
    case "this_month":
      start.setDate(1);
      end.setMonth(end.getMonth() + 1, 0);
      break;
    case "last_month":
      start.setMonth(start.getMonth() - 1, 1);
      end.setDate(0);
      break;
    case "custom":
      if (customStart) start.setTime(new Date(customStart).getTime());
      if (customEnd) end.setTime(new Date(customEnd).getTime());
      break;
  }
  return { start, end };
}

// A. Monthly Profit Report
export interface MonthlyProfitReport {
  totalCollectedInterest: number;
  expectedInterestIncome: number;
  pendingInterest: number;
  borrowedInterestPaid: number;
  borrowedInterestPayable: number;
  netInterestProfit: number;
  collectionEfficiency: number;
  overdueAmount: number;
}

export function generateMonthlyProfitReport(
  loans: Loan[],
  payments: Payment[],
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[],
  range: DateFilterRange
): MonthlyProfitReport {
  let totalCollectedInterest = 0;
  let expectedInterestIncome = 0;
  let pendingInterest = 0;
  let overdueAmount = 0;

  for (const loan of loans) {
    if (loan.deleted) continue;
    const loanPayments = payments.filter((p) => p.loanId === loan.id);
    const sum = summarizeLoan(loan, loanPayments);

    // Sum expected interest for loans active during this month
    const start = new Date(loan.startDate);
    if (start <= range.end) {
      expectedInterestIncome += sum.expectedInterest;
    }

    if (loan.status !== "settled" && loan.status !== "written_off") {
      pendingInterest += sum.pendingInterest;
      if (sum.isOverdue) {
        overdueAmount += sum.totalOutstanding;
      }
    }
  }

  // Filter payments within the range
  totalCollectedInterest = payments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= range.start && d <= range.end && (p.type === "interest" || p.type === "penalty");
    })
    .reduce((a, p) => a + p.amount, 0);

  const borrowedInterestPaid = borrowedPayments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= range.start && d <= range.end && (p.type === "interest" || p.type === "penalty");
    })
    .reduce((a, p) => a + p.amount, 0);

  let borrowedInterestPayable = 0;
  for (const bor of borrowed) {
    if (bor.deleted || bor.status === "settled" || bor.status === "written_off") continue;
    const borPayments = borrowedPayments.filter((p) => p.borrowedId === bor.id);
    const sum = summarizeBorrowed(bor, borPayments);
    borrowedInterestPayable += sum.pendingInterest;
  }

  const netInterestProfit = totalCollectedInterest - borrowedInterestPaid;
  const collectionEfficiency = expectedInterestIncome > 0 ? (totalCollectedInterest / expectedInterestIncome) * 100 : 100;

  return {
    totalCollectedInterest,
    expectedInterestIncome,
    pendingInterest,
    borrowedInterestPaid,
    borrowedInterestPayable,
    netInterestProfit,
    collectionEfficiency,
    overdueAmount,
  };
}

// B. Receivable Report
export interface ReceivableReport {
  totalToReceive: number;
  totalPendingPrincipal: number;
  totalPendingInterest: number;
  totalFamilyReceivable: number;
  totalOverdueReceivable: number;
}

export function generateReceivableReport(
  loans: Loan[],
  payments: Payment[],
  familyMoney: FamilyMoneyRecord[],
  familyPayments: FamilyPayment[]
): ReceivableReport {
  let totalPendingPrincipal = 0;
  let totalPendingInterest = 0;
  let totalOverdueReceivable = 0;

  for (const loan of loans) {
    if (loan.deleted || loan.status === "settled" || loan.status === "written_off") continue;
    const loanPayments = payments.filter((p) => p.loanId === loan.id);
    const sum = summarizeLoan(loan, loanPayments);

    totalPendingPrincipal += sum.pendingCapital;
    totalPendingInterest += sum.pendingInterest + sum.pendingPenalty;
    if (sum.isOverdue) {
      totalOverdueReceivable += sum.totalOutstanding;
    }
  }

  let totalFamilyReceivable = 0;
  for (const rec of familyMoney) {
    if (rec.deleted || rec.isGift || rec.status === "cleared" || rec.status === "written_off") continue;
    const recPayments = familyPayments.filter((p) => p.familyMoneyRecordId === rec.id);
    const sum = summarizeFamilyMoney(rec, recPayments);
    totalFamilyReceivable += sum.totalOutstanding;
  }

  return {
    totalToReceive: totalPendingPrincipal + totalPendingInterest + totalFamilyReceivable,
    totalPendingPrincipal,
    totalPendingInterest,
    totalFamilyReceivable,
    totalOverdueReceivable,
  };
}

// C. Payable Report
export interface PayableReport {
  totalToPay: number;
  pendingBorrowedPrincipal: number;
  pendingBorrowedInterest: number;
  upcomingRepayments: number;
  overdueRepayments: number;
}

export function generatePayableReport(
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[]
): PayableReport {
  let pendingBorrowedPrincipal = 0;
  let pendingBorrowedInterest = 0;
  let upcomingRepayments = 0;
  let overdueRepayments = 0;

  const now = new Date();

  for (const bor of borrowed) {
    if (bor.deleted || bor.status === "settled" || bor.status === "written_off") continue;
    const borPayments = borrowedPayments.filter((p) => p.borrowedId === bor.id);
    const sum = summarizeBorrowed(bor, borPayments);

    pendingBorrowedPrincipal += sum.pendingCapital;
    pendingBorrowedInterest += sum.pendingInterest;

    if (sum.isOverdue) {
      overdueRepayments += sum.totalOutstanding;
    } else if (sum.nextDueDate) {
      const due = new Date(sum.nextDueDate);
      if (due > now) {
        upcomingRepayments += sum.totalOutstanding;
      }
    }
  }

  return {
    totalToPay: pendingBorrowedPrincipal + pendingBorrowedInterest,
    pendingBorrowedPrincipal,
    pendingBorrowedInterest,
    upcomingRepayments,
    overdueRepayments,
  };
}

// E. Cash Flow Report
export interface CashFlowReport {
  moneyGivenOut: number;
  moneyReceived: number;
  moneyBorrowed: number;
  moneyRepaid: number;
  familyMoneyGiven: number;
  familyMoneyReceived: number;
  netCashMovement: number;
}

export function generateCashFlowReport(
  loans: Loan[],
  payments: Payment[],
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[],
  familyMoney: FamilyMoneyRecord[],
  familyPayments: FamilyPayment[],
  range: DateFilterRange
): CashFlowReport {
  const moneyGivenOut = loans
    .filter((l) => {
      const d = new Date(l.startDate);
      return d >= range.start && d <= range.end && !l.deleted;
    })
    .reduce((a, l) => a + l.principal, 0);

  const moneyReceived = payments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= range.start && d <= range.end && !p.deleted;
    })
    .reduce((a, p) => a + p.amount, 0);

  const moneyBorrowed = borrowed
    .filter((b) => {
      const d = new Date(b.startDate);
      return d >= range.start && d <= range.end && !b.deleted;
    })
    .reduce((a, b) => a + b.amount, 0);

  const moneyRepaid = borrowedPayments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= range.start && d <= range.end && !p.deleted;
    })
    .reduce((a, p) => a + p.amount, 0);

  const familyMoneyGiven = familyMoney
    .filter((r) => {
      const d = new Date(r.givenDate);
      return d >= range.start && d <= range.end && !r.deleted;
    })
    .reduce((a, r) => a + r.amount, 0);

  const familyMoneyReceived = familyPayments
    .filter((p) => {
      const d = new Date(p.date);
      return d >= range.start && d <= range.end && !p.deleted;
    })
    .reduce((a, p) => a + p.amount, 0);

  // Inflow = moneyReceived (loan collections) + moneyBorrowed (inflow liability) + familyMoneyReceived (family returns)
  // Outflow = moneyGivenOut (loan disbursements) + moneyRepaid (paying debt) + familyMoneyGiven (giving to family)
  const netCashMovement = (moneyReceived + moneyBorrowed + familyMoneyReceived) - (moneyGivenOut + moneyRepaid + familyMoneyGiven);

  return {
    moneyGivenOut,
    moneyReceived,
    moneyBorrowed,
    moneyRepaid,
    familyMoneyGiven,
    familyMoneyReceived,
    netCashMovement,
  };
}

// F. Person-wise Report Details
export interface PersonReportRow {
  id: string;
  name: string;
  type: "customer" | "family" | "borrowed";
  totalTransactions: number;
  totalReceived: number;
  totalPaid: number;
  outstanding: number;
}

export function generatePersonWiseReport(
  customers: Customer[],
  loans: Loan[],
  payments: Payment[],
  familyMembers: FamilyMember[],
  familyMoney: FamilyMoneyRecord[],
  familyPayments: FamilyPayment[],
  lenders: Lender[],
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[]
): PersonReportRow[] {
  const rows: PersonReportRow[] = [];

  // Customer Rows
  for (const c of customers) {
    const custLoans = loans.filter((l) => l.customerId === c.id && !l.deleted);
    const custPayments = payments.filter((p) => p.customerId === c.id && !p.deleted);

    let totalPaid = custLoans.reduce((a, l) => a + l.principal, 0);
    let totalReceived = custPayments.reduce((a, p) => a + p.amount, 0);
    let outstanding = 0;

    for (const l of custLoans) {
      if (l.status !== "settled" && l.status !== "written_off") {
        const ps = custPayments.filter((p) => p.loanId === l.id);
        const sum = summarizeLoan(l, ps);
        outstanding += sum.totalOutstanding;
      }
    }

    rows.push({
      id: c.id,
      name: c.name,
      type: "customer",
      totalTransactions: custLoans.length + custPayments.length,
      totalReceived,
      totalPaid, // For customer, we paid/lent them this total principal
      outstanding,
    });
  }

  // Family Rows
  for (const fm of familyMembers) {
    const fmRecords = familyMoney.filter((r) => r.familyMemberId === fm.id && !r.deleted);
    const fmPayments = familyPayments.filter((p) => p.familyMemberId === fm.id && !p.deleted);

    let totalPaid = fmRecords.reduce((a, r) => a + r.amount, 0);
    let totalReceived = fmPayments.reduce((a, p) => a + p.amount, 0);
    let outstanding = 0;

    for (const r of fmRecords) {
      if (r.status !== "cleared" && r.status !== "written_off" && !r.isGift) {
        const ps = fmPayments.filter((p) => p.familyMoneyRecordId === r.id);
        const sum = summarizeFamilyMoney(r, ps);
        outstanding += sum.totalOutstanding;
      }
    }

    rows.push({
      id: fm.id,
      name: fm.name,
      type: "family",
      totalTransactions: fmRecords.length + fmPayments.length,
      totalReceived,
      totalPaid,
      outstanding,
    });
  }

  // Borrowed (Lender) Rows
  for (const len of lenders) {
    const lenRecords = borrowed.filter((b) => b.lenderId === len.id && !b.deleted);
    const lenPayments = borrowedPayments.filter((p) => p.lenderId === len.id && !p.deleted);

    let totalReceived = lenRecords.reduce((a, b) => a + b.amount, 0); // We received borrowed principal
    let totalPaid = lenPayments.reduce((a, p) => a + p.amount, 0); // We paid them back
    let outstanding = 0;

    for (const b of lenRecords) {
      if (b.status !== "settled" && b.status !== "written_off") {
        const ps = lenPayments.filter((p) => p.borrowedId === b.id);
        const sum = summarizeBorrowed(b, ps);
        outstanding += sum.totalOutstanding;
      }
    }

    rows.push({
      id: len.id,
      name: len.name,
      type: "borrowed",
      totalTransactions: lenRecords.length + lenPayments.length,
      totalReceived,
      totalPaid,
      outstanding,
    });
  }

  return rows;
}
