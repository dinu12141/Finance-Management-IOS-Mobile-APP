import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState as RNAppState, AppStateStatus, View } from "react-native";
import { db } from "@/src/db/store";
import {
  AppSettings,
  Customer,
  Loan,
  Payment,
  Lender,
  BorrowedMoney,
  BorrowedPayment,
  FamilyMember,
  FamilyMoneyRecord,
  FamilyPayment,
  Asset,
} from "@/src/db/models";
import { rescheduleAll } from "@/src/services/notifications";
import { checkAndRunAutoBackup } from "@/src/utils/backup";
import { authService, UserProfile } from "@/src/services/auth";

type Ctx = {
  ready: boolean;
  currentUser: UserProfile | null;
  setCurrentUser: (u: UserProfile | null) => void;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  switchAccount: (userId: string) => Promise<void>;
  settings: AppSettings;
  customers: Customer[];
  loans: Loan[];
  payments: Payment[];
  lenders: Lender[];
  borrowed: BorrowedMoney[];
  borrowedPayments: BorrowedPayment[];
  familyMembers: FamilyMember[];
  familyMoney: FamilyMoneyRecord[];
  familyPayments: FamilyPayment[];
  assets: Asset[];
  financeMode: "lending" | "borrowing";
  setFinanceMode: (mode: "lending" | "borrowing") => void;
  refresh: () => Promise<void>;
  saveSettings: (next: AppSettings) => Promise<void>;
  unlocked: boolean;
  setUnlocked: (v: boolean) => void;
  lastActiveAt: number;
  touch: () => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>({} as AppSettings);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [lenders, setLenders] = useState<Lender[]>([]);
  const [borrowed, setBorrowed] = useState<BorrowedMoney[]>([]);
  const [borrowedPayments, setBorrowedPayments] = useState<BorrowedPayment[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyMoney, setFamilyMoney] = useState<FamilyMoneyRecord[]>([]);
  const [familyPayments, setFamilyPayments] = useState<FamilyPayment[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [financeMode, setFinanceMode] = useState<"lending" | "borrowing">("lending");
  const [unlocked, setUnlocked] = useState(false);
  const [lastActiveAt, setLastActiveAt] = useState(Date.now());

  const refresh = useCallback(async () => {
    const [s, c, l, p, len, bor, bp, fm, fmon, fp, ast] = await Promise.all([
      db.getSettings(),
      db.listCustomers(),
      db.listLoans(),
      db.listPayments(),
      db.listLenders(),
      db.listBorrowed(),
      db.listBorrowedPayments(),
      db.listFamilyMembers(),
      db.listFamilyMoney(),
      db.listFamilyPayments(),
      db.listAssets(),
    ]);
    setSettings(s);
    setCustomers(c);
    setLoans(l);
    setPayments(p);
    setLenders(len);
    setBorrowed(bor);
    setBorrowedPayments(bp);
    setFamilyMembers(fm);
    setFamilyMoney(fmon);
    setFamilyPayments(fp);
    setAssets(ast);
    // schedule due reminders in background; don't block UI
    rescheduleAll(l, c, p, s).catch(() => {});
  }, []);

  const saveSettings = useCallback(async (next: AppSettings) => {
    await db.saveSettings(next);
    setSettings(next);
  }, []);

  const login = useCallback(async (email: string, pass: string) => {
    const user = await authService.loginUser(email, pass);
    db.setOwnerId(user.id);
    setCurrentUser(user);
    setUnlocked(true);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await authService.logout();
    db.setOwnerId(null);
    setCurrentUser(null);
    setUnlocked(false);
    // WIPE CACHE IMMEDIATELY
    setCustomers([]);
    setLoans([]);
    setPayments([]);
    setLenders([]);
    setBorrowed([]);
    setBorrowedPayments([]);
    setFamilyMembers([]);
    setFamilyMoney([]);
    setFamilyPayments([]);
    setAssets([]);
    setSettings({} as AppSettings);
  }, []);

  const switchAccount = useCallback(async (userId: string) => {
    await authService.setActiveUserId(userId);
    const users = await authService.listUsers();
    const user = users.find((u) => u.id === userId) || null;
    if (user) {
      db.setOwnerId(user.id);
      setCurrentUser(user);
      setUnlocked(false); // Lock screen verification when switching
      await refresh();
    }
  }, [refresh]);

  useEffect(() => {
    (async () => {
      // 1. Run migrations to assign any existing records to the Primary Admin Owner
      await db.migrateOwnerIds();

      // 2. Fetch current active session from secure storage
      const activeUser = await authService.getActiveUser();
      if (activeUser) {
        db.setOwnerId(activeUser.id);
        setCurrentUser(activeUser);
        
        const s = await db.getSettings();
        if (!s.seeded) {
          s.seeded = true;
          await db.saveSettings(s);
        }
        await refresh();
      }
      setReady(true);
      // Run daily auto-backup check
      checkAndRunAutoBackup().catch(() => {});
    })();
  }, [refresh]);

  // Auto-lock on background
  useEffect(() => {
    const sub = RNAppState.addEventListener("change", (state: AppStateStatus) => {
      if (state !== "active") {
        setLastActiveAt(Date.now());
      } else {
        const elapsed = (Date.now() - lastActiveAt) / 1000;
        if (settings.pinHash && elapsed > (settings.autoLockSeconds ?? 120)) {
          setUnlocked(false);
        }
      }
    });
    return () => sub.remove();
  }, [lastActiveAt, settings.autoLockSeconds, settings.pinHash]);

  const touch = useCallback(() => setLastActiveAt(Date.now()), []);

  const value = useMemo(
    () => ({
      ready,
      currentUser,
      setCurrentUser,
      login,
      logout,
      switchAccount,
      settings,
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
      financeMode,
      setFinanceMode,
      refresh,
      saveSettings,
      unlocked,
      setUnlocked,
      lastActiveAt,
      touch,
    }),
    [
      ready,
      currentUser,
      login,
      logout,
      switchAccount,
      settings,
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
      financeMode,
      refresh,
      saveSettings,
      unlocked,
      lastActiveAt,
      touch,
    ],
  );

  return (
    <AppCtx.Provider value={value}>
      {ready ? (
        children
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0B1120" }}>
          <ActivityIndicator color="#10B981" />
        </View>
      )}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error("useApp must be inside AppStateProvider");
  return v;
}
