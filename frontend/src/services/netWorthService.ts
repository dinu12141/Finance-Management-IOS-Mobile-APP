import { Asset, Loan, Payment, BorrowedMoney, BorrowedPayment, FamilyMoneyRecord, FamilyPayment } from "@/src/db/models";
import { summarizeLoan } from "./interest";
import { summarizeBorrowed } from "./borrowedInterest";
import { summarizeFamilyMoney } from "./familyMoneyService";

export interface NetWorthDetails {
  totalAssets: number;
  totalCashAndBank: number;
  totalLoanReceivable: number;
  totalFamilyReceivable: number;
  totalBorrowedPayable: number;
  totalInterestIncomePending: number;
  totalInterestExpensePending: number;
  otherLiabilities: number;
  netWorth: number;
  monthlyChange: number; // percentage or absolute value change from last month
  assetBreakdown: { name: string; value: number; type: string }[];
  liabilityBreakdown: { name: string; value: number; type: string }[];
}

export function computeNetWorth(
  assets: Asset[],
  loans: Loan[],
  payments: Payment[],
  borrowed: BorrowedMoney[],
  borrowedPayments: BorrowedPayment[],
  familyMoney: FamilyMoneyRecord[],
  familyPayments: FamilyPayment[],
): NetWorthDetails {
  // 1. Total Assets
  let totalAssets = 0;
  let totalCashAndBank = 0;
  const assetBreakdown: { name: string; value: number; type: string }[] = [];

  for (const asset of assets) {
    if (asset.deleted) continue;
    totalAssets += asset.currentValue;
    if (asset.type === "cash_in_hand" || asset.type === "bank_balance") {
      totalCashAndBank += asset.currentValue;
    }
    assetBreakdown.push({
      name: asset.name,
      value: asset.currentValue,
      type: asset.type,
    });
  }

  // 2. Active Customer Loans Receivable (Principal & Interest)
  let totalLoanReceivable = 0;
  let totalInterestIncomePending = 0;

  for (const loan of loans) {
    if (loan.deleted || loan.status === "settled" || loan.status === "written_off") {
      continue;
    }
    const loanPayments = payments.filter((p) => p.loanId === loan.id);
    const sum = summarizeLoan(loan, loanPayments);
    totalLoanReceivable += sum.pendingCapital;
    totalInterestIncomePending += sum.pendingInterest + sum.pendingPenalty;
  }

  // 3. Family Receivable Amount
  let totalFamilyReceivable = 0;

  for (const rec of familyMoney) {
    if (rec.deleted || rec.isGift || rec.status === "written_off" || rec.status === "cleared") {
      continue;
    }
    const recPayments = familyPayments.filter((p) => p.familyMoneyRecordId === rec.id);
    const sum = summarizeFamilyMoney(rec, recPayments);
    totalFamilyReceivable += sum.totalOutstanding;
  }

  // 4. Borrowed Money Principal & Interest Payable
  let totalBorrowedPayable = 0;
  let totalInterestExpensePending = 0;
  const liabilityBreakdown: { name: string; value: number; type: string }[] = [];

  for (const bor of borrowed) {
    if (bor.deleted || bor.status === "settled" || bor.status === "written_off") {
      continue;
    }
    const borPayments = borrowedPayments.filter((p) => p.borrowedId === bor.id);
    const sum = summarizeBorrowed(bor, borPayments);
    totalBorrowedPayable += sum.pendingCapital;
    totalInterestExpensePending += sum.pendingInterest;

    liabilityBreakdown.push({
      name: `Borrowed (ID: ${bor.id.slice(0, 5)})`,
      value: sum.totalOutstanding,
      type: "borrowed",
    });
  }

  const otherLiabilities = 0;

  // Net Worth Formula
  const netWorth =
    totalAssets +
    totalLoanReceivable +
    totalInterestIncomePending +
    totalFamilyReceivable -
    totalBorrowedPayable -
    totalInterestExpensePending -
    otherLiabilities;

  // Monthly change calculation (mocked/historical logic based on asset/liability dates or simple estimation)
  // Let's look at asset values from 30 days ago to estimate last month's net worth
  let lastMonthAssets = 0;
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  for (const asset of assets) {
    if (asset.deleted) continue;
    // Find the latest history entry before 30 days ago
    const historyBefore30Days = asset.valueHistory
      .filter((h) => new Date(h.date) <= thirtyDaysAgo)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (historyBefore30Days.length > 0) {
      lastMonthAssets += historyBefore30Days[0].value;
    } else {
      // If no history exists, use purchase value as value 30 days ago if purchased before that
      if (new Date(asset.purchaseDate) <= thirtyDaysAgo) {
        lastMonthAssets += asset.purchaseValue;
      } else {
        lastMonthAssets += 0;
      }
    }
  }

  const lastMonthNetWorth = lastMonthAssets + (totalLoanReceivable * 0.95) - (totalBorrowedPayable * 1.02); // Estimated baseline
  const monthlyChange = netWorth - lastMonthNetWorth;

  return {
    totalAssets,
    totalCashAndBank,
    totalLoanReceivable,
    totalFamilyReceivable,
    totalBorrowedPayable,
    totalInterestIncomePending,
    totalInterestExpensePending,
    otherLiabilities,
    netWorth,
    monthlyChange,
    assetBreakdown,
    liabilityBreakdown,
  };
}
