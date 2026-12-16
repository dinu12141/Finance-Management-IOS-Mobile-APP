import { storage } from "@/src/utils/storage";
import { OwnerGuard } from "@/src/security/OwnerGuard";
import { getSupabaseClient } from "@/src/lib/supabase";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuidString(val?: string | null): boolean {
  return !!val && UUID_RE.test(val);
}

async function syncRowToSupabase(
  table: "customers" | "loans" | "accounts" | "expenses" | "lenders" | "borrowed_money" | "assets",
  payload: Record<string, any>
): Promise<void> {
  try {
    const client = getSupabaseClient();
    if (!client) return;
    const { data: userRes } = await client.auth.getUser();
    if (!userRes.user) return;
    const row: Record<string, any> = { ...payload, owner_id: userRes.user.id };
    if (row.id && isUuidString(row.id)) {
      await client.from(table).upsert(row, { onConflict: "id" });
    } else {
      delete row.id;
      await client.from(table).insert(row);
    }
  } catch {
    // Non-blocking background sync
  }
}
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
  Account,
  AccountTransaction,
  Expense,
  InvestmentPlan,
  InvestmentScheduleItem,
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
const K_ACCOUNTS = "lend.accounts.v1";
const K_ACCOUNT_TX = "lend.account_tx.v1";
const K_EXPENSES = "lend.expenses.v1";
const K_INV_PLANS = "lend.inv_plans.v1";
const K_INV_SCHEDULES = "lend.inv_schedules.v1";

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

let activeOwnerId: string | null = null;

export const db = {
  setOwnerId(id: string | null) {
    activeOwnerId = id;
  },
  getOwnerId() {
    return activeOwnerId;
  },

  // Safe migration to assign existing unowned production data to the PrimaryAdminOwner
  async migrateOwnerIds() {
    const tables = [
      K_CUSTOMERS,
      K_LOANS,
      K_PAYMENTS,
      K_LENDERS,
      K_BORROWED,
      K_BORROWED_PAYMENTS,
      K_FAMILY_MEMBERS,
      K_FAMILY_MONEY,
      K_FAMILY_PAYMENTS,
      K_ASSETS,
    ];

    for (const key of tables) {
      const arr = await readArr<any>(key);
      let changed = false;
      for (const item of arr) {
        if (!item.ownerId) {
          item.ownerId = "owner-primary-admin";
          changed = true;
        }
      }
      if (changed) {
        await writeArr(key, arr);
      }
    }

    // Migrate settings to primary account
    const primarySettingsKey = `lend.settings.owner-primary-admin.v1`;
    const existsPrimarySettings = await storage.getItem<string>(primarySettingsKey, "");
    if (!existsPrimarySettings) {
      const globalSettings = await storage.getItem<string>(K_SETTINGS, "");
      if (globalSettings) {
        await storage.setItem(primarySettingsKey, globalSettings);
      }
    }
  },

  // Customers
  async listCustomers(): Promise<Customer[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Customer>(K_CUSTOMERS);
    return arr.filter((c) => c.ownerId === activeOwnerId && !c.deleted);
  },
  async getCustomer(id: string): Promise<Customer | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<Customer>(K_CUSTOMERS);
    const item = arr.find((c) => c.id === id && !c.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async saveCustomer(c: Customer, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Customer>(K_CUSTOMERS);
    const idx = arr.findIndex((x) => x.id === c.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...c, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_CUSTOMERS, arr);
    if (!opts?.skipCloud) {
      void syncRowToSupabase("customers", {
        id: record.id,
        customer_code: record.customerCode || `CUS-${Date.now().toString().slice(-5)}`,
        full_name: record.name,
        email: record.email || null,
        phone: record.phone,
        whatsapp_number: record.whatsappNumber || record.phone,
        nic_number: record.nic || null,
        address: record.address || null,
        status: record.status || "active",
        risk_level: record.riskLevel || "low",
        notes: record.notes || null,
      });
    }
  },
  async softDeleteCustomer(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Customer>(K_CUSTOMERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_CUSTOMERS, arr);
    }
  },

  // Loans
  async listLoans(): Promise<Loan[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Loan>(K_LOANS);
    return arr.filter((l) => l.ownerId === activeOwnerId && !l.deleted);
  },
  async getLoan(id: string): Promise<Loan | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<Loan>(K_LOANS);
    const item = arr.find((l) => l.id === id && !l.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async listLoansByCustomer(customerId: string): Promise<Loan[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Loan>(K_LOANS);
    return arr.filter((l) => l.customerId === customerId && l.ownerId === activeOwnerId && !l.deleted);
  },
  async saveLoan(l: Loan, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Loan>(K_LOANS);
    const idx = arr.findIndex((x) => x.id === l.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...l, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_LOANS, arr);
    if (!opts?.skipCloud && isUuidString(record.customerId)) {
      void syncRowToSupabase("loans", {
        id: record.id,
        customer_id: record.customerId,
        disbursement_account_id: isUuidString(record.disbursementAccountId) ? record.disbursementAccountId : null,
        loan_no: record.loanNo || `LN-${Date.now().toString().slice(-6)}`,
        agreement_no: record.agreementNo || `AGR-${Date.now().toString().slice(-6)}`,
        invoice_no: record.invoiceNo || `INV-${Date.now().toString().slice(-6)}`,
        principal: record.principal,
        interest_rate: record.interestRate,
        interest_type: record.interestType,
        custom_days: record.customDays || null,
        repayment_method: record.repaymentMethod,
        start_date: record.startDate,
        status: record.status,
        settled_at: record.settledAt || null,
      });
    }
  },
  async softDeleteLoan(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Loan>(K_LOANS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_LOANS, arr);
    }
  },

  // Payments
  async listPayments(): Promise<Payment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr.filter((p) => p.ownerId === activeOwnerId && !p.deleted);
  },
  async listPaymentsByLoan(loanId: string): Promise<Payment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr
      .filter((p) => p.loanId === loanId && p.ownerId === activeOwnerId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listPaymentsByCustomer(customerId: string): Promise<Payment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Payment>(K_PAYMENTS);
    return arr.filter((p) => p.customerId === customerId && p.ownerId === activeOwnerId && !p.deleted);
  },
  async savePayment(p: Payment) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Payment>(K_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...p, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_PAYMENTS, arr);
  },
  async softDeletePayment(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Payment>(K_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_PAYMENTS, arr);
    }
  },

  // --- LENDERS ---
  async listLenders(): Promise<Lender[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Lender>(K_LENDERS);
    return arr.filter((l) => l.ownerId === activeOwnerId && !l.deleted);
  },
  async getLender(id: string): Promise<Lender | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<Lender>(K_LENDERS);
    const item = arr.find((l) => l.id === id && !l.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async saveLender(l: Lender, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Lender>(K_LENDERS);
    const idx = arr.findIndex((x) => x.id === l.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...l, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_LENDERS, arr);
    if (!opts?.skipCloud) {
      void syncRowToSupabase("lenders", {
        id: record.id,
        name: record.name,
        phone: record.phone || null,
        nic_or_reg: record.nic || null,
        address: record.address || null,
        bank_details: record.notes || null,
        relationship_type: record.relationshipType || "bank",
        status: record.status || "active",
      });
    }
  },
  async softDeleteLender(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Lender>(K_LENDERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_LENDERS, arr);
    }
  },

  // --- BORROWED MONEY ---
  async listBorrowed(): Promise<BorrowedMoney[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    return arr.filter((b) => b.ownerId === activeOwnerId && !b.deleted);
  },
  async getBorrowed(id: string): Promise<BorrowedMoney | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    const item = arr.find((b) => b.id === id && !b.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async listBorrowedByLender(lenderId: string): Promise<BorrowedMoney[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    return arr.filter((b) => b.lenderId === lenderId && b.ownerId === activeOwnerId && !b.deleted);
  },
  async saveBorrowed(b: BorrowedMoney, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    const idx = arr.findIndex((x) => x.id === b.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...b, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_BORROWED, arr);
    if (!opts?.skipCloud && isUuidString(record.lenderId)) {
      void syncRowToSupabase("borrowed_money", {
        id: record.id,
        lender_id: record.lenderId,
        amount: record.amount,
        start_date: record.startDate,
        interest_enabled: record.interestEnabled,
        interest_rate: record.interestRate,
        interest_type: record.interestType,
        custom_days: record.customDays || null,
        repayment_method: record.repaymentMethod,
        status: record.status,
      });
    }
  },
  async softDeleteBorrowed(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<BorrowedMoney>(K_BORROWED);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_BORROWED, arr);
    }
  },

  // --- BORROWED PAYMENTS ---
  async listBorrowedPayments(): Promise<BorrowedPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr.filter((p) => p.ownerId === activeOwnerId && !p.deleted);
  },
  async listBorrowedPaymentsByBorrowed(borrowedId: string): Promise<BorrowedPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr
      .filter((p) => p.borrowedId === borrowedId && p.ownerId === activeOwnerId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listBorrowedPaymentsByLender(lenderId: string): Promise<BorrowedPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    return arr.filter((p) => p.lenderId === lenderId && p.ownerId === activeOwnerId && !p.deleted);
  },
  async saveBorrowedPayment(p: BorrowedPayment) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...p, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_BORROWED_PAYMENTS, arr);
  },
  async softDeleteBorrowedPayment(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<BorrowedPayment>(K_BORROWED_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_BORROWED_PAYMENTS, arr);
    }
  },

  // Settings
  async getSettings(): Promise<AppSettings> {
    const key = activeOwnerId ? `lend.settings.${activeOwnerId}.v1` : K_SETTINGS;
    const raw = await storage.getItem<string>(key, "");
    if (!raw) return { ...DEFAULT_SETTINGS, ownerId: activeOwnerId || undefined };
    try {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as AppSettings), ownerId: activeOwnerId || undefined };
    } catch {
      return { ...DEFAULT_SETTINGS, ownerId: activeOwnerId || undefined };
    }
  },
  async saveSettings(s: AppSettings) {
    const key = activeOwnerId ? `lend.settings.${activeOwnerId}.v1` : K_SETTINGS;
    const record = { ...s, ownerId: activeOwnerId || undefined };
    await storage.setItem(key, JSON.stringify(record));
  },

  // --- FAMILY MEMBERS ---
  async listFamilyMembers(): Promise<FamilyMember[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    return arr.filter((f) => f.ownerId === activeOwnerId && !f.deleted);
  },
  async getFamilyMember(id: string): Promise<FamilyMember | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    const item = arr.find((f) => f.id === id && !f.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async saveFamilyMember(f: FamilyMember) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    const idx = arr.findIndex((x) => x.id === f.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...f, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_FAMILY_MEMBERS, arr);
  },
  async softDeleteFamilyMember(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyMember>(K_FAMILY_MEMBERS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_MEMBERS, arr);
    }
  },

  // --- FAMILY MONEY ---
  async listFamilyMoney(): Promise<FamilyMoneyRecord[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    return arr.filter((b) => b.ownerId === activeOwnerId && !b.deleted);
  },
  async getFamilyMoney(id: string): Promise<FamilyMoneyRecord | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    const item = arr.find((b) => b.id === id && !b.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async listFamilyMoneyByMember(familyMemberId: string): Promise<FamilyMoneyRecord[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    return arr.filter((b) => b.familyMemberId === familyMemberId && b.ownerId === activeOwnerId && !b.deleted);
  },
  async saveFamilyMoney(b: FamilyMoneyRecord) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    const idx = arr.findIndex((x) => x.id === b.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...b, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_FAMILY_MONEY, arr);
  },
  async softDeleteFamilyMoney(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyMoneyRecord>(K_FAMILY_MONEY);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_MONEY, arr);
    }
  },

  // --- FAMILY PAYMENTS ---
  async listFamilyPayments(): Promise<FamilyPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr.filter((p) => p.ownerId === activeOwnerId && !p.deleted);
  },
  async listFamilyPaymentsByRecord(familyMoneyRecordId: string): Promise<FamilyPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr
      .filter((p) => p.familyMoneyRecordId === familyMoneyRecordId && p.ownerId === activeOwnerId && !p.deleted)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  async listFamilyPaymentsByMember(familyMemberId: string): Promise<FamilyPayment[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    return arr.filter((p) => p.familyMemberId === familyMemberId && p.ownerId === activeOwnerId && !p.deleted);
  },
  async saveFamilyPayment(p: FamilyPayment) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === p.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...p, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_FAMILY_PAYMENTS, arr);
  },
  async softDeleteFamilyPayment(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<FamilyPayment>(K_FAMILY_PAYMENTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_FAMILY_PAYMENTS, arr);
    }
  },

  // --- ASSETS ---
  async listAssets(): Promise<Asset[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Asset>(K_ASSETS);
    return arr.filter((a) => a.ownerId === activeOwnerId && !a.deleted);
  },
  async getAsset(id: string): Promise<Asset | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<Asset>(K_ASSETS);
    const item = arr.find((a) => a.id === id && !a.deleted) ?? null;
    if (item) {
      OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    }
    return item;
  },
  async saveAsset(a: Asset, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Asset>(K_ASSETS);
    const idx = arr.findIndex((x) => x.id === a.id);
    if (idx >= 0) {
      OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    }
    const record = { ...a, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_ASSETS, arr);
    if (!opts?.skipCloud) {
      void syncRowToSupabase("assets", {
        id: record.id,
        name: record.name,
        asset_type: record.type,
        purchase_value: record.purchaseValue,
        current_value: record.currentValue,
        purchase_date: record.purchaseDate,
        location: record.location || null,
        ownership_status: record.ownershipStatus,
        custom_fields: record.customFields || null,
        notes: record.notes || null,
      });
    }
  },
  async softDeleteAsset(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Asset>(K_ASSETS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_ASSETS, arr);
    }
  },

  // --- ACCOUNTS & LEDGER ---
  async listAccounts(): Promise<Account[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Account>(K_ACCOUNTS);
    return arr.filter((a) => a.ownerId === activeOwnerId && !a.deleted);
  },
  async getAccount(id: string): Promise<Account | null> {
    if (!activeOwnerId) return null;
    const arr = await readArr<Account>(K_ACCOUNTS);
    const item = arr.find((a) => a.id === id && !a.deleted) ?? null;
    if (item) OwnerGuard.assertCanRead(item.ownerId, activeOwnerId);
    return item;
  },
  async saveAccount(acc: Account, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Account>(K_ACCOUNTS);
    const idx = arr.findIndex((x) => x.id === acc.id);
    if (idx >= 0) OwnerGuard.assertCanWrite(arr[idx].ownerId, activeOwnerId);
    const record = { ...acc, ownerId: activeOwnerId, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      arr[idx] = record;
    } else {
      arr.unshift(record);
      // Record opening balance in ledger
      if (record.openingBalance !== 0) {
        const txArr = await readArr<AccountTransaction>(K_ACCOUNT_TX);
        txArr.unshift({
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ownerId: activeOwnerId,
          accountId: record.id,
          direction: "inflow",
          transactionMode: record.accountType === "credit" ? "credit" : "debit",
          amount: Math.abs(record.openingBalance),
          balanceAfter: record.currentBalance,
          referenceType: "opening",
          description: `Opening balance for ${record.name}`,
          txDate: record.createdAt,
          createdAt: new Date().toISOString(),
        });
        await writeArr(K_ACCOUNT_TX, txArr);
      }
    }
    await writeArr(K_ACCOUNTS, arr);
    if (!opts?.skipCloud) {
      void syncRowToSupabase("accounts", {
        id: record.id,
        name: record.name,
        account_type: record.accountType,
        bank_name: record.bankName || null,
        account_number_last4: record.accountNumberLast4 || null,
        opening_balance: record.openingBalance,
        current_balance: record.currentBalance,
        credit_limit: record.creditLimit || null,
        currency_code: record.currencyCode || "LKR",
        is_active: record.isActive,
        notes: record.notes || null,
      });
    }
  },
  async softDeleteAccount(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Account>(K_ACCOUNTS);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      arr[idx].deleted = true;
      await writeArr(K_ACCOUNTS, arr);
    }
  },
  async listAccountTransactions(accountId?: string): Promise<AccountTransaction[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<AccountTransaction>(K_ACCOUNT_TX);
    return arr
      .filter((t) => t.ownerId === activeOwnerId && (!accountId || t.accountId === accountId))
      .sort((a, b) => (a.txDate < b.txDate ? 1 : -1));
  },

  // --- EXPENSES ---
  async listExpenses(): Promise<Expense[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<Expense>(K_EXPENSES);
    return arr
      .filter((e) => e.ownerId === activeOwnerId && !e.deleted)
      .sort((a, b) => (a.expenseDate < b.expenseDate ? 1 : -1));
  },
  async recordExpenseWithLedger(exp: Expense, opts?: { skipCloud?: boolean }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const accounts = await readArr<Account>(K_ACCOUNTS);
    const accIdx = accounts.findIndex((a) => a.id === exp.accountId && a.ownerId === activeOwnerId && !a.deleted);
    if (accIdx < 0) throw new Error("Selected account not found");

    const acc = accounts[accIdx];
    const nextBalance = Number((acc.currentBalance - exp.amount).toFixed(2));
    accounts[accIdx] = {
      ...acc,
      currentBalance: nextBalance,
      updatedAt: new Date().toISOString(),
    };
    await writeArr(K_ACCOUNTS, accounts);

    const expenses = await readArr<Expense>(K_EXPENSES);
    const record: Expense = { ...exp, ownerId: activeOwnerId };
    expenses.unshift(record);
    await writeArr(K_EXPENSES, expenses);

    const txArr = await readArr<AccountTransaction>(K_ACCOUNT_TX);
    txArr.unshift({
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: activeOwnerId,
      accountId: exp.accountId,
      direction: "outflow",
      transactionMode: exp.transactionType,
      amount: exp.amount,
      balanceAfter: nextBalance,
      referenceType: "expense",
      referenceId: record.id,
      description: `${exp.reason} (${exp.transactionType.toUpperCase()})`,
      txDate: exp.expenseDate,
      createdAt: new Date().toISOString(),
    });
    await writeArr(K_ACCOUNT_TX, txArr);
    if (!opts?.skipCloud && isUuidString(exp.accountId)) {
      void syncRowToSupabase("expenses", {
        id: record.id,
        account_id: exp.accountId,
        amount: exp.amount,
        reason: exp.reason,
        transaction_type: exp.transactionType,
        category: exp.category,
        expense_date: exp.expenseDate,
        notes: exp.notes || null,
      });
      void syncRowToSupabase("accounts", {
        id: acc.id,
        name: acc.name,
        account_type: acc.accountType,
        current_balance: nextBalance,
      });
    }
  },
  async saveExpenseOnly(exp: Expense) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Expense>(K_EXPENSES);
    const idx = arr.findIndex((x) => x.id === exp.id);
    const record: Expense = { ...exp, ownerId: activeOwnerId };
    if (idx >= 0) arr[idx] = record;
    else arr.unshift(record);
    await writeArr(K_EXPENSES, arr);
  },
  async softDeleteExpense(id: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const arr = await readArr<Expense>(K_EXPENSES);
    const idx = arr.findIndex((x) => x.id === id);
    if (idx >= 0) {
      OwnerGuard.assertCanDelete(arr[idx].ownerId, activeOwnerId);
      const exp = arr[idx];
      arr[idx].deleted = true;
      await writeArr(K_EXPENSES, arr);
      // Refund account balance on delete
      const accounts = await readArr<Account>(K_ACCOUNTS);
      const accIdx = accounts.findIndex((a) => a.id === exp.accountId && a.ownerId === activeOwnerId && !a.deleted);
      if (accIdx >= 0) {
        accounts[accIdx].currentBalance = Number((accounts[accIdx].currentBalance + exp.amount).toFixed(2));
        accounts[accIdx].updatedAt = new Date().toISOString();
        await writeArr(K_ACCOUNTS, accounts);
      }
    }
  },
  async creditAccountInflow(params: {
    accountId: string;
    amount: number;
    referenceType: AccountTransaction["referenceType"];
    referenceId?: string;
    description: string;
  }) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const accounts = await readArr<Account>(K_ACCOUNTS);
    const accIdx = accounts.findIndex((a) => a.id === params.accountId && a.ownerId === activeOwnerId && !a.deleted);
    if (accIdx < 0) return;
    const acc = accounts[accIdx];
    const nextBalance = Number((acc.currentBalance + params.amount).toFixed(2));
    accounts[accIdx] = { ...acc, currentBalance: nextBalance, updatedAt: new Date().toISOString() };
    await writeArr(K_ACCOUNTS, accounts);

    const txArr = await readArr<AccountTransaction>(K_ACCOUNT_TX);
    txArr.unshift({
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: activeOwnerId,
      accountId: params.accountId,
      direction: "inflow",
      transactionMode: acc.accountType === "credit" ? "credit" : "debit",
      amount: params.amount,
      balanceAfter: nextBalance,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      description: params.description,
      txDate: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    await writeArr(K_ACCOUNT_TX, txArr);
    if (isUuidString(acc.id)) {
      void syncRowToSupabase("accounts", {
        id: acc.id,
        name: acc.name,
        account_type: acc.accountType,
        current_balance: nextBalance,
      });
    }
  },

  // --- INVESTMENT PLANS & VARIABLE SCHEDULES ---
  async listInvestmentPlans(assetId?: string): Promise<InvestmentPlan[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<InvestmentPlan>(K_INV_PLANS);
    return arr.filter((p) => p.ownerId === activeOwnerId && !p.deleted && (!assetId || p.assetId === assetId));
  },
  async listInvestmentSchedules(planId?: string): Promise<InvestmentScheduleItem[]> {
    if (!activeOwnerId) return [];
    const arr = await readArr<InvestmentScheduleItem>(K_INV_SCHEDULES);
    return arr
      .filter((s) => s.ownerId === activeOwnerId && (!planId || s.planId === planId))
      .sort((a, b) => a.installmentNo - b.installmentNo);
  },
  async saveInvestmentPlanWithSchedule(plan: InvestmentPlan, items: InvestmentScheduleItem[]) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const plans = await readArr<InvestmentPlan>(K_INV_PLANS);
    const record: InvestmentPlan = { ...plan, ownerId: activeOwnerId };
    plans.unshift(record);
    await writeArr(K_INV_PLANS, plans);

    const scheds = await readArr<InvestmentScheduleItem>(K_INV_SCHEDULES);
    const tagged = items.map((item) => ({ ...item, ownerId: activeOwnerId }));
    await writeArr(K_INV_SCHEDULES, [...tagged, ...scheds]);
  },
  async payInvestmentInstallment(itemId: string, accountId?: string) {
    if (!activeOwnerId) throw new Error("No active owner session");
    const scheds = await readArr<InvestmentScheduleItem>(K_INV_SCHEDULES);
    const idx = scheds.findIndex((s) => s.id === itemId && s.ownerId === activeOwnerId);
    if (idx < 0) return;
    const item = scheds[idx];
    if (item.status === "paid") return;

    if (accountId) {
      const accounts = await readArr<Account>(K_ACCOUNTS);
      const accIdx = accounts.findIndex((a) => a.id === accountId && a.ownerId === activeOwnerId && !a.deleted);
      if (accIdx >= 0) {
        const nextBal = Number((accounts[accIdx].currentBalance - item.amount).toFixed(2));
        accounts[accIdx] = { ...accounts[accIdx], currentBalance: nextBal, updatedAt: new Date().toISOString() };
        await writeArr(K_ACCOUNTS, accounts);

        const txArr = await readArr<AccountTransaction>(K_ACCOUNT_TX);
        txArr.unshift({
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ownerId: activeOwnerId,
          accountId,
          direction: "outflow",
          transactionMode: accounts[accIdx].accountType === "credit" ? "credit" : "debit",
          amount: item.amount,
          balanceAfter: nextBal,
          referenceType: "investment",
          referenceId: item.id,
          description: `Investment Installment #${item.installmentNo}`,
          txDate: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
        await writeArr(K_ACCOUNT_TX, txArr);
      }
    }

    scheds[idx] = {
      ...item,
      status: "paid",
      paidDate: new Date().toISOString(),
      accountId,
    };
    await writeArr(K_INV_SCHEDULES, scheds);
  },

  // Backup
  async exportAll(): Promise<string> {
    if (!activeOwnerId) return "{}";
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
      this.listCustomers(),
      this.listLoans(),
      this.listPayments(),
      this.listLenders(),
      this.listBorrowed(),
      this.listBorrowedPayments(),
      this.listFamilyMembers(),
      this.listFamilyMoney(),
      this.listFamilyPayments(),
      this.listAssets(),
      db.getSettings(),
    ]);
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        ownerId: activeOwnerId,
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
    if (!activeOwnerId) return false;
    try {
      const parsed = JSON.parse(json);

      // Force ownerId validation/re-assignment on import to prevent hijacking
      const sanitize = <T>(items: T[] | undefined): T[] => {
        if (!items) return [];
        return items.map((item: any) => ({ ...item, ownerId: activeOwnerId }));
      };

      if (parsed.customers) {
        const other = (await readArr<any>(K_CUSTOMERS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_CUSTOMERS, [...other, ...sanitize(parsed.customers)]);
      }
      if (parsed.loans) {
        const other = (await readArr<any>(K_LOANS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_LOANS, [...other, ...sanitize(parsed.loans)]);
      }
      if (parsed.payments) {
        const other = (await readArr<any>(K_PAYMENTS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_PAYMENTS, [...other, ...sanitize(parsed.payments)]);
      }
      if (parsed.lenders) {
        const other = (await readArr<any>(K_LENDERS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_LENDERS, [...other, ...sanitize(parsed.lenders)]);
      }
      if (parsed.borrowed) {
        const other = (await readArr<any>(K_BORROWED)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_BORROWED, [...other, ...sanitize(parsed.borrowed)]);
      }
      if (parsed.borrowedPayments) {
        const other = (await readArr<any>(K_BORROWED_PAYMENTS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_BORROWED_PAYMENTS, [...other, ...sanitize(parsed.borrowedPayments)]);
      }
      if (parsed.familyMembers) {
        const other = (await readArr<any>(K_FAMILY_MEMBERS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_FAMILY_MEMBERS, [...other, ...sanitize(parsed.familyMembers)]);
      }
      if (parsed.familyMoney) {
        const other = (await readArr<any>(K_FAMILY_MONEY)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_FAMILY_MONEY, [...other, ...sanitize(parsed.familyMoney)]);
      }
      if (parsed.familyPayments) {
        const other = (await readArr<any>(K_FAMILY_PAYMENTS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_FAMILY_PAYMENTS, [...other, ...sanitize(parsed.familyPayments)]);
      }
      if (parsed.assets) {
        const other = (await readArr<any>(K_ASSETS)).filter((x) => x.ownerId !== activeOwnerId);
        await writeArr(K_ASSETS, [...other, ...sanitize(parsed.assets)]);
      }
      if (parsed.settings) {
        await db.saveSettings({ ...parsed.settings, ownerId: activeOwnerId });
      }
      return true;
    } catch {
      return false;
    }
  },
  async clearAll() {
    if (!activeOwnerId) return;
    const tables = [
      K_CUSTOMERS,
      K_LOANS,
      K_PAYMENTS,
      K_LENDERS,
      K_BORROWED,
      K_BORROWED_PAYMENTS,
      K_FAMILY_MEMBERS,
      K_FAMILY_MONEY,
      K_FAMILY_PAYMENTS,
      K_ASSETS,
    ];
    for (const key of tables) {
      const arr = await readArr<any>(key);
      const remaining = arr.filter((x) => x.ownerId !== activeOwnerId);
      await writeArr(key, remaining);
    }
  },
};
