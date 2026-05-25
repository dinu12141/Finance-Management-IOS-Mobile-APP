import { storage } from "@/src/utils/storage";
import { OwnerGuard } from "@/src/security/OwnerGuard";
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
  async saveCustomer(c: Customer) {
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
  async saveLoan(l: Loan) {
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
  async saveLender(l: Lender) {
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
  async saveBorrowed(b: BorrowedMoney) {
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
  async saveAsset(a: Asset) {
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
