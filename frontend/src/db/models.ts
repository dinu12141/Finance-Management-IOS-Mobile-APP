export type CustomerStatus = "active" | "completed" | "blacklisted";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  nic?: string;
  address?: string;
  photo?: string; // base64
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

export interface Loan {
  id: string;
  customerId: string;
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
  status: LoanStatus;
  createdAt: string;
  deleted?: boolean;
}

export type PaymentType = "interest" | "capital" | "penalty" | "full_settlement";

export interface Payment {
  id: string;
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
  pinHash?: string;
  pinSalt?: string;
  biometricEnabled: boolean;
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
