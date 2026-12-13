export type CustomerStatus = "active" | "completed" | "blacklisted";

export interface Customer {
  id: string;
  ownerId?: string;
  customerCode?: string; // CUS-0001
  name: string;
  email?: string;
  phone: string;
  whatsappNumber?: string;
  nic?: string;
  address?: string;
  photo?: string; // base64 or cloud URL
  idFrontPhoto?: string;
  idBackPhoto?: string;
  emergencyContact?: string;
  notes?: string;
  status: CustomerStatus;
  riskLevel?: "low" | "medium" | "high";
  createdAt: string;
  deleted?: boolean;
}

export type InterestType = "daily" | "weekly" | "monthly" | "custom";
export type RepaymentMethod = "interest_only" | "interest_plus_capital" | "full_settlement";
export type LoanStatus = "active" | "settled" | "written_off";

export type AgreementStatus = "draft" | "sent_whatsapp" | "sent_email" | "sent_both" | "signed";

export interface Loan {
  id: string;
  ownerId?: string;
  customerId: string;
  disbursementAccountId?: string;
  loanNo?: string;       // LN-2026-0001
  agreementNo?: string;  // AGR-2026-0001
  invoiceNo?: string;    // INV-2026-0001
  principal: number;
  startDate: string; // ISO
  interestRate: number; // percent per cycle
  interestType: InterestType;
  customDays?: number; // for custom
  repaymentMethod: RepaymentMethod;
  durationDays?: number;
  dueDate?: string;
  graceDays?: number;
  penaltyRate?: number; // percent extra per overdue cycle
  agreementNote?: string;
  agreementPhoto?: string;
  agreementStatus?: AgreementStatus;
  agreementSentAt?: string;
  status: LoanStatus;
  settledAt?: string;
  createdAt: string;
  deleted?: boolean;
}

export type PaymentType = "interest" | "capital" | "penalty" | "full_settlement";

export interface Payment {
  id: string;
  ownerId?: string;
  loanId: string;
  customerId: string;
  amount: number;
  type: PaymentType;
  date: string; // ISO
  note?: string;
  createdAt: string;
  deleted?: boolean;
}

export interface AppSettings {
  ownerId?: string;
  pinHash?: string;
  pinSalt?: string;
  biometricEnabled: boolean;
  devicePasscodeFallback?: boolean;
  requirePinAfterBioFailure?: boolean;
  autoLockSeconds: number;
  currency: string; // symbol
  currencyCode: string; // LKR
  defaultInterestRate: number;
  defaultInterestType: InterestType;
  defaultCustomDays?: number;
  notificationsEnabled: boolean;
  lenderName: string;
  onboardingDone: boolean;
  seeded: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  biometricEnabled: false,
  devicePasscodeFallback: true,
  requirePinAfterBioFailure: false,
  autoLockSeconds: 120,
  currency: "\u20A8", // ₨
  currencyCode: "LKR",
  defaultInterestRate: 10,
  defaultInterestType: "monthly",
  defaultCustomDays: 15,
  notificationsEnabled: true,
  lenderName: "",
  onboardingDone: false,
  seeded: false,
};

// --- NEW LIABILITY MODELS ---

export type LenderStatus = "active" | "completed";

export interface Lender {
  id: string;
  ownerId?: string;
  name: string;
  phone: string;
  nic?: string;
  address?: string;
  photo?: string; // base64
  notes?: string;
  relationshipType: "friend" | "bank" | "family" | "other";
  riskLevel: "low" | "medium" | "high";
  status: LenderStatus;
  createdAt: string;
  deleted?: boolean;
}

export type BorrowedInterestType = "no_interest" | "daily" | "weekly" | "monthly" | "custom";
export type BorrowedRepaymentMethod = "interest_only" | "capital_repayment" | "interest_plus_capital" | "full_settlement";
export type BorrowedStatus = "active" | "due_today" | "overdue" | "partially_paid" | "settled" | "written_off";

export interface BorrowedMoney {
  id: string;
  ownerId?: string;
  lenderId: string;
  amount: number;
  startDate: string; // ISO
  interestEnabled: boolean;
  interestRate: number; // percent per cycle
  interestType: BorrowedInterestType;
  customDays?: number; // for custom
  repaymentMethod: BorrowedRepaymentMethod;
  dueDate?: string;
  reminderDate?: string;
  agreementNote?: string;
  agreementPhoto?: string; // base64
  status: BorrowedStatus;
  createdAt: string;
  deleted?: boolean;
}

export type BorrowedPaymentType = "interest" | "capital" | "penalty" | "full_settlement";

export interface BorrowedPayment {
  id: string;
  ownerId?: string;
  borrowedId: string;
  lenderId: string;
  amount: number;
  type: BorrowedPaymentType;
  date: string; // ISO
  note?: string;
  receiptPhoto?: string; // base64
  createdAt: string;
  deleted?: boolean;
}

// --- FAMILY MONEY MODELS ---
export type FamilyMemberStatus = "active" | "cleared" | "long_term" | "written_off";

export interface FamilyMember {
  id: string;
  ownerId?: string;
  name: string;
  phone: string;
  relationship: string;
  address?: string;
  photo?: string; // base64
  notes?: string;
  status: FamilyMemberStatus;
  createdAt: string;
  deleted?: boolean;
}

export type FamilyMoneyStatus = "active" | "cleared" | "written_off";

export interface FamilyMoneyRecord {
  id: string;
  ownerId?: string;
  familyMemberId: string;
  amount: number;
  givenDate: string; // ISO
  reason: string;
  expectedReturnDate?: string; // ISO
  interestEnabled: boolean;
  interestRate?: number; // percent per cycle
  repaymentCycle?: "daily" | "weekly" | "monthly" | "custom" | "no_interest";
  customDays?: number;
  paymentPriority: "low" | "medium" | "high";
  attachmentPhoto?: string; // base64
  notes?: string;
  isGift: boolean;
  status: FamilyMoneyStatus;
  createdAt: string;
  deleted?: boolean;
}

export type FamilyPaymentType = "partial" | "settlement";

export interface FamilyPayment {
  id: string;
  ownerId?: string;
  familyMoneyRecordId: string;
  familyMemberId: string;
  amount: number;
  date: string; // ISO
  type: FamilyPaymentType;
  note?: string;
  createdAt: string;
  deleted?: boolean;
}

// --- ASSETS AND NET WORTH MODELS ---
export type AssetType =
  | "cash_in_hand"
  | "bank_balance"
  | "gold"
  | "vehicle"
  | "property"
  | "business_stock"
  | "electronics"
  | "investment"
  | "other";

export interface AssetValueHistory {
  id: string;
  value: number;
  date: string; // ISO
  note?: string;
}

export interface Asset {
  id: string;
  ownerId?: string;
  name: string;
  type: AssetType;
  currentValue: number;
  purchaseValue: number;
  purchaseDate: string; // ISO
  location?: string;
  ownershipStatus: "owned" | "financed" | "leased" | "other";
  notes?: string;
  attachmentPhoto?: string; // base64
  valueUpdatedDate: string; // ISO
  appreciationDepreciationNote?: string;
  valueHistory: AssetValueHistory[];
  customFields?: Record<string, string>;
  createdAt: string;
  deleted?: boolean;
}

// --- ACCOUNTS & LEDGER MODELS ---
export type AccountType = "bank" | "credit" | "debit" | "cash";

export interface Account {
  id: string;
  ownerId?: string;
  name: string;
  accountType: AccountType;
  bankName?: string;
  accountNumberLast4?: string;
  openingBalance: number;
  currentBalance: number;
  creditLimit?: number;
  currencyCode: string;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  deleted?: boolean;
}

export interface AccountTransaction {
  id: string;
  ownerId?: string;
  accountId: string;
  direction: "inflow" | "outflow";
  transactionMode: "credit" | "debit";
  amount: number;
  balanceAfter: number;
  referenceType: "opening" | "expense" | "loan_disbursement" | "loan_payment" | "borrowed_inflow" | "borrowed_payment" | "investment" | "adjustment";
  referenceId?: string;
  description?: string;
  txDate: string;
  createdAt: string;
}

// --- EXPENSES MODULE ---
export type ExpensePaymentMethod = "bank_transfer" | "card" | "cash";
export type TransactionType = "credit" | "debit";

export interface Expense {
  id: string;
  ownerId?: string;
  accountId: string;
  amount: number;
  reason: string;
  category: string;
  paymentMethod: ExpensePaymentMethod;
  transactionType: TransactionType;
  bankSlipPhoto?: string; // base64 or cloud URL
  expenseDate: string; // ISO
  notes?: string;
  createdAt: string;
  deleted?: boolean;
}

// --- INVESTMENT PLANS & VARIABLE SCHEDULES ---
export type InvestmentFrequency = "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom";

export interface InvestmentPlan {
  id: string;
  ownerId?: string;
  assetId: string;
  planName: string;
  frequency: InvestmentFrequency;
  customIntervalDays?: number;
  totalTargetAmount?: number;
  startDate: string;
  notes?: string;
  createdAt: string;
  deleted?: boolean;
}

export interface InvestmentScheduleItem {
  id: string;
  ownerId?: string;
  planId: string;
  installmentNo: number;
  dueDate: string;
  amount: number;
  status: "pending" | "paid" | "overdue";
  paidDate?: string;
  accountId?: string;
  receiptPhoto?: string;
  note?: string;
  createdAt: string;
}


