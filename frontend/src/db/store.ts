import { storage } from "@/src/utils/storage";
import {
  AppSettings,
  Customer,
  DEFAULT_SETTINGS,
  Loan,
  Payment,
  Lender,
  BorrowedMoney,
  BorrowedPayment,
  FamilyMember,
  FamilyMoneyRecord,
  FamilyPayment,
  Asset,
} from "./models";

const K_CUSTOMERS = "lend.customers.v1";
const K_LOANS = "lend.loans.v1";
const K_PAYMENTS = "lend.payments.v1";
const K_SETTINGS = "lend.settings.v1";

const K_LENDERS = "lend.lenders.v1";
const K_BORROWED = "lend.borrowed.v1";
const K_BORROWED_PAYMENTS = "lend.borrowed_payments.v1";

const K_FAMILY_MEMBERS = "lend.family_members.v1";
const K_FAMILY_MONEY = "lend.family_money.v1";
const K_FAMILY_PAYMENTS = "lend.family_payments.v1";
const K_ASSETS = "lend.assets.v1";

async function readArr<T>(key: string): Promise<T[]> {
  const raw = await storage.getItem<string>(key, "");
  if (!raw) return [];
  try {
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

async function writeArr<T>(key: string, val: T[]) {
  await storage.setItem(key, JSON.stringify(val));
}

export const db = {
  // Customers
  async listCustomers(): Promise<Customer[]> {
    const arr = await readArr<Customer>(K_CUSTOMERS);
    return arr.filter((c) => !c.deleted);
  },
  async getCustomer(id: string): Promise<Customer | null> {
    const arr = await readArr<Customer>(K_CUSTOMERS);
    return arr.find((c) => c.id === id && !c.deleted) ?? null;
  },
  async saveCustomer(c: Customer) {
    const arr = await readArr<Customer>(K_CUSTOMERS);
    const idx = arr.findIndex((x) => x.id === c.id);
    if (idx >= 0) arr[idx] = c;
    else arr.unshift(c);
    await writeArr(K_CUSTOMERS, arr);
  },
  async softDeleteCustomer(id: string) {
    const arr = await readArr<Customer>(K_CUSTOMERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_CUSTOMERS, arr);
    }
  },
  // Loans
  async listLoans(): Promise<Loan[]> {
    const arr = await readArr<Loan>(K_LOANS);
    return arr.filter((l) => !l.deleted);
  },
  async getLoan(id: string): Promise<Loan | null> {
    const arr = await readArr<Loan>(K_LOANS);
    return arr.find((l) => l.id === id && !l.deleted) ?? null;
  },
  async listLoansByCustomer(customerId: string): Promise<Loan[]> {
    const arr = await readArr<Loan>(K_LOANS);
    return arr.filter((l) => l.customerId === customerId && !l.deleted);
  },
  async saveLoan(l: Loan) {
    const arr = await readArr<Loan>(K_LOANS);
    const idx = arr.findIndex((x) => x.id === l.id);
    if (idx >= 0) arr[idx] = l;
    else arr.unshift(l);
    await writeArr(K_LOANS, arr);
  },
  async softDeleteLoan(id: string) {
    const arr = await readArr<Loan>(K_LOANS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_LOANS, arr);
    }
  },
  // Payments
  async listPayments(): Promise<Payment[]> {
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr.filter((p) => !p.deleted);
  },
  async listPaymentsByLoan(loanId: string): Promise<Payment[]> {
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr
      .filter((p) => p.loanId === loanId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listPaymentsByCustomer(customerId: string): Promise<Payment[]> {
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr.filter((p) => p.customerId === customerId && !p.deleted);
  },
  async savePayment(p: Payment) {
    const arr = await readArr<Payment>(K_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) arr[idx] = p;
    else arr.unshift(p);
    await writeArr(K_PAYMENTS, arr);
  },
  async softDeletePayment(id: string) {
    const arr = await readArr<Payment>(K_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_PAYMENTS, arr);
    }
  },

  // --- LENDERS ---
  async listLenders(): Promise<Lender[]> {
    const arr = await readArr<Lender>(K_LENDERS);
    return arr.filter((l) => !l.deleted);
  },
  async getLender(id: string): Promise<Lender | null> {
    const arr = await readArr<Lender>(K_LENDERS);
    return arr.find((l) => l.id === id && !l.deleted) ?? null;
  },
  async saveLender(l: Lender) {
    const arr = await readArr<Lender>(K_LENDERS);
    const idx = arr.findIndex((x) => x.id === l.id);
    if (idx >= 0) arr[idx] = l;
    else arr.unshift(l);
    await writeArr(K_LENDERS, arr);
  },
  async softDeleteLender(id: string) {
    const arr = await readArr<Lender>(K_LENDERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_LENDERS, arr);
    }
  },

  // --- BORROWED MONEY ---
  async listBorrowed(): Promise<BorrowedMoney[]> {
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    return arr.filter((b) => !b.deleted);
  },
  async getBorrowed(id: string): Promise<BorrowedMoney | null> {
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    return arr.find((b) => b.id === id && !b.deleted) ?? null;
  },
  async listBorrowedByLender(lenderId: string): Promise<BorrowedMoney[]> {
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    return arr.filter((b) => b.lenderId === lenderId && !b.deleted);
  },
  async saveBorrowed(b: BorrowedMoney) {
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    const idx = arr.findIndex((x) => x.id === b.id);
    if (idx >= 0) arr[idx] = b;
    else arr.unshift(b);
    await writeArr(K_BORROWED, arr);
  },
  async softDeleteBorrowed(id: string) {
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_BORROWED, arr);
    }
  },

  // --- BORROWED PAYMENTS ---
  async listBorrowedPayments(): Promise<BorrowedPayment[]> {
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr.filter((p) => !p.deleted);
  },
  async listBorrowedPaymentsByBorrowed(borrowedId: string): Promise<BorrowedPayment[]> {
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr
      .filter((p) => p.borrowedId === borrowedId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listBorrowedPaymentsByLender(lenderId: string): Promise<BorrowedPayment[]> {
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr.filter((p) => p.lenderId === lenderId && !p.deleted);
  },
  async saveBorrowedPayment(p: BorrowedPayment) {
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) arr[idx] = p;
    else arr.unshift(p);
    await writeArr(K_BORROWED_PAYMENTS, arr);
  },
  async softDeleteBorrowedPayment(id: string) {
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_BORROWED_PAYMENTS, arr);
    }
  },

  // Settings
  async getSettings(): Promise<AppSettings> {
    const raw = await storage.getItem<string>(K_SETTINGS, "");
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as AppSettings) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },
  async saveSettings(s: AppSettings) {
    await storage.setItem(K_SETTINGS, JSON.stringify(s));
  },

  // --- FAMILY MEMBERS ---
  async listFamilyMembers(): Promise<FamilyMember[]> {
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    return arr.filter((f) => !f.deleted);
  },
  async getFamilyMember(id: string): Promise<FamilyMember | null> {
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    return arr.find((f) => f.id === id && !f.deleted) ?? null;
  },
  async saveFamilyMember(f: FamilyMember) {
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    const idx = arr.findIndex((x) => x.id === f.id);
    if (idx >= 0) arr[idx] = f;
    else arr.unshift(f);
    await writeArr(K_FAMILY_MEMBERS, arr);
  },
  async softDeleteFamilyMember(id: string) {
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_MEMBERS, arr);
    }
  },

  // --- FAMILY MONEY ---
  async listFamilyMoney(): Promise<FamilyMoneyRecord[]> {
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    return arr.filter((b) => !b.deleted);
  },
  async getFamilyMoney(id: string): Promise<FamilyMoneyRecord | null> {
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    return arr.find((b) => b.id === id && !b.deleted) ?? null;
  },
  async listFamilyMoneyByMember(familyMemberId: string): Promise<FamilyMoneyRecord[]> {
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    return arr.filter((b) => b.familyMemberId === familyMemberId && !b.deleted);
  },
  async saveFamilyMoney(b: FamilyMoneyRecord) {
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    const idx = arr.findIndex((x) => x.id === b.id);
    if (idx >= 0) arr[idx] = b;
    else arr.unshift(b);
    await writeArr(K_FAMILY_MONEY, arr);
  },
  async softDeleteFamilyMoney(id: string) {
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_MONEY, arr);
    }
  },

  // --- FAMILY PAYMENTS ---
  async listFamilyPayments(): Promise<FamilyPayment[]> {
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr.filter((p) => !p.deleted);
  },
  async listFamilyPaymentsByRecord(familyMoneyRecordId: string): Promise<FamilyPayment[]> {
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr
      .filter((p) => p.familyMoneyRecordId === familyMoneyRecordId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listFamilyPaymentsByMember(familyMemberId: string): Promise<FamilyPayment[]> {
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr.filter((p) => p.familyMemberId === familyMemberId && !p.deleted);
  },
  async saveFamilyPayment(p: FamilyPayment) {
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) arr[idx] = p;
    else arr.unshift(p);
    await writeArr(K_FAMILY_PAYMENTS, arr);
  },
  async softDeleteFamilyPayment(id: string) {
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_PAYMENTS, arr);
    }
  },

  // --- ASSETS ---
  async listAssets(): Promise<Asset[]> {
    const arr = await readArr<Asset>(K_ASSETS);
    return arr.filter((a) => !a.deleted);
  },
  async getAsset(id: string): Promise<Asset | null> {
    const arr = await readArr<Asset>(K_ASSETS);
    return arr.find((a) => a.id === id && !a.deleted) ?? null;
  },
  async saveAsset(a: Asset) {
    const arr = await readArr<Asset>(K_ASSETS);
    const idx = arr.findIndex((x) => x.id === a.id);
    if (idx >= 0) arr[idx] = a;
    else arr.unshift(a);
    await writeArr(K_ASSETS, arr);
  },
  async softDeleteAsset(id: string) {
    const arr = await readArr<Asset>(K_ASSETS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      arr[idx].deleted = true;
      await writeArr(K_ASSETS, arr);
    }
  },

  // Backup
  async exportAll(): Promise<string> {
    const [
      customers,
      loans,
      payments,
      lenders,
      borrowed,
      borrowedPayments,
      familyMembers,
      familyMoney,
      familyPayments,
      assets,
      settings,
    ] = await Promise.all([
      readArr<Customer>(K_CUSTOMERS),
      readArr<Loan>(K_LOANS),
      readArr<Payment>(K_PAYMENTS),
      readArr<Lender>(K_LENDERS),
      readArr<BorrowedMoney>(K_BORROWED),
      readArr<BorrowedPayment>(K_BORROWED_PAYMENTS),
      readArr<FamilyMember>(K_FAMILY_MEMBERS),
      readArr<FamilyMoneyRecord>(K_FAMILY_MONEY),
      readArr<FamilyPayment>(K_FAMILY_PAYMENTS),
      readArr<Asset>(K_ASSETS),
      db.getSettings(),
    ]);
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        customers,
        loans,
        payments,
        lenders,
        borrowed,
        borrowedPayments,
        familyMembers,
        familyMoney,
        familyPayments,
        assets,
        settings,
      },
      null,
      2,
    );
  },
  async importAll(json: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(json);
      if (parsed.customers) await writeArr(K_CUSTOMERS, parsed.customers);
      if (parsed.loans) await writeArr(K_LOANS, parsed.loans);
      if (parsed.payments) await writeArr(K_PAYMENTS, parsed.payments);
      if (parsed.lenders) await writeArr(K_LENDERS, parsed.lenders);
      if (parsed.borrowed) await writeArr(K_BORROWED, parsed.borrowed);
      if (parsed.borrowedPayments) await writeArr(K_BORROWED_PAYMENTS, parsed.borrowedPayments);
      if (parsed.familyMembers) await writeArr(K_FAMILY_MEMBERS, parsed.familyMembers);
      if (parsed.familyMoney) await writeArr(K_FAMILY_MONEY, parsed.familyMoney);
      if (parsed.familyPayments) await writeArr(K_FAMILY_PAYMENTS, parsed.familyPayments);
      if (parsed.assets) await writeArr(K_ASSETS, parsed.assets);
      if (parsed.settings) await db.saveSettings(parsed.settings);
      return true;
    } catch {
      return false;
    }
  },
  async clearAll() {
    await Promise.all([
      storage.removeItem(K_CUSTOMERS),
      storage.removeItem(K_LOANS),
      storage.removeItem(K_PAYMENTS),
      storage.removeItem(K_LENDERS),
      storage.removeItem(K_BORROWED),
      storage.removeItem(K_BORROWED_PAYMENTS),
      storage.removeItem(K_FAMILY_MEMBERS),
      storage.removeItem(K_FAMILY_MONEY),
      storage.removeItem(K_FAMILY_PAYMENTS),
      storage.removeItem(K_ASSETS),
    ]);
  },
};
