import { storage } from "@/src/utils/storage";
import {
  AppSettings,
  Customer,
  DEFAULT_SETTINGS,
  Loan,
  Payment,
} from "./models";

const K_CUSTOMERS = "lend.customers.v1";
const K_LOANS = "lend.loans.v1";
const K_PAYMENTS = "lend.payments.v1";
const K_SETTINGS = "lend.settings.v1";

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
  // Backup
  async exportAll(): Promise<string> {
    const [customers, loans, payments, settings] = await Promise.all([
      readArr<Customer>(K_CUSTOMERS),
      readArr<Loan>(K_LOANS),
      readArr<Payment>(K_PAYMENTS),
      db.getSettings(),
    ]);
    return JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), customers, loans, payments, settings },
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
    ]);
  },
};
