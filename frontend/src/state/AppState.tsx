import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState as RNAppState, AppStateStatus, View } from "react-native";
import { router } from "expo-router";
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
  Account,
  Expense,
} from "@/src/db/models";
import { rescheduleAll } from "@/src/services/notifications";
import { checkAndRunAutoBackup } from "@/src/utils/backup";
import { authService, UserProfile } from "@/src/services/auth";
import { getSupabaseClient } from "@/src/lib/supabase";
import { pullFromSupabase } from "@/src/services/cloudSync";

type Ctx = {
  ready: boolean;
  currentUser: UserProfile | null;
  setCurrentUser: (u: UserProfile | null) => void;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  switchAccount: () => Promise<void>;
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
  accounts: Account[];
  expenses: Expense[];
  financeMode: "lending" | "borrowing";
  setFinanceMode: (mode: "lending" | "borrowing") => void;
  refresh: () => Promise<void>;
  saveSettings: (next: AppSettings) => Promise<void>;
  unlocked: boolean;
  setUnlocked: (v: boolean) => void;
  lastActiveAt: number;
  touch: () => void;
  currentOwnerId: string | null;
  currentEmail: string | null;
  isAuthenticated: boolean;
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
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [financeMode, setFinanceMode] = useState<"lending" | "borrowing">("lending");
  const [unlocked, setUnlocked] = useState(false);
  const [lastActiveAt, setLastActiveAt] = useState(Date.now());

  const currentOwnerId = currentUser?.id || null;
  const currentEmail = currentUser?.email || null;
  const isAuthenticated = !!currentUser;

  const refresh = useCallback(async () => {
    const [s, c, l, p, len, bor, bp, fm, fmon, fp, ast, accs, exps] = await Promise.all([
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
      db.listAccounts(),
      db.listExpenses(),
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
    setAccounts(accs);
    setExpenses(exps);
    // schedule due reminders in background; don't block UI
    rescheduleAll(l, c, p, s).catch(() => {});
  }, []);

  const saveSettings = useCallback(async (next: AppSettings) => {
    if (next.ownerId) {
      await authService.setBiometricPreference(next.ownerId, next.biometricEnabled);
    }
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
    getSupabaseClient()?.auth.signOut().catch(() => {});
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
    setAccounts([]);
    setExpenses([]);
    setSettings({} as AppSettings);
    router.replace("/login");
  }, []);

  const switchAccount = useCallback(async () => {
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
    setAccounts([]);
    setExpenses([]);
    setSettings({} as AppSettings);
    router.replace("/login");
  }, []);

  useEffect(() => {
    (async () => {
      // 1. Run migrations to assign any existing records to the Primary Admin Owner
      await db.migrateOwnerIds();

      // 2. Validate current active session from secure storage
      const isValid = await authService.validateSession();
      if (isValid) {
        const activeUser = await authService.getActiveUser();
        if (activeUser) {
          db.setOwnerId(activeUser.id);
          setCurrentUser(activeUser);
          
          const s = await db.getSettings();
          if (!s.seeded) {
            s.seeded = true;
            await db.saveSettings(s);
          }
          // Sync settings biometric preference with Keychain preference
          const bioPref = await authService.getBiometricPreference(activeUser.id);
          if (s.biometricEnabled !== bioPref) {
            s.biometricEnabled = bioPref;
            await db.saveSettings(s);
          }
          await refresh();
          pullFromSupabase()
            .then((res) => {
              if (res.ok) refresh();
            })
            .catch(() => {});
        } else {
          await authService.logout();
          db.setOwnerId(null);
          setCurrentUser(null);
        }
      } else {
        // Safe logout - clear active session reference from Keychain if invalid
        await authService.logout();
        db.setOwnerId(null);
        setCurrentUser(null);
      }
      setReady(true);
      // Run daily auto-backup check
      checkAndRunAutoBackup().catch(() => {});
    })();
  }, [refresh]);

  // Realtime sync with Supabase Cloud so Web System changes appear immediately on Mobile
  useEffect(() => {
    if (!currentUser) return;
    const client = getSupabaseClient();
    if (!client) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleSync = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        pullFromSupabase()
          .then((res) => {
            if (res.ok) refresh();
          })
          .catch(() => {});
      }, 600);
    };

    const channel = client
      .channel("lendbook-mobile-sync")
      .on("postgres_changes", { event: "*", schema: "public" }, scheduleSync)
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      client.removeChannel(channel);
    };
  }, [currentUser, refresh]);

  // Auto-lock immediately when app goes to background
  useEffect(() => {
    const sub = RNAppState.addEventListener("change", (state: AppStateStatus) => {
      if (state !== "active") {
        setUnlocked(false);
        setLastActiveAt(Date.now());
      }
    });
    return () => sub.remove();
  }, []);

  // Redirect to lock screen when app locks
  useEffect(() => {
    if (ready && currentUser && !unlocked) {
      router.replace("/lock");
    }
  }, [ready, currentUser, unlocked]);

  // Auto-lock when inactive for selected time in foreground
  useEffect(() => {
    if (!unlocked || !currentUser) return;
    const interval = setInterval(() => {
      const elapsed = (Date.now() - lastActiveAt) / 1000;
      const limit = settings.autoLockSeconds ?? 120;
      if (elapsed > limit) {
        setUnlocked(false);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [unlocked, currentUser, lastActiveAt, settings.autoLockSeconds]);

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
      accounts,
      expenses,
      financeMode,
      setFinanceMode,
      refresh,
      saveSettings,
      unlocked,
      setUnlocked,
      lastActiveAt,
      touch,
      currentOwnerId,
      currentEmail,
      isAuthenticated,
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
      accounts,
      expenses,
      financeMode,
      refresh,
      saveSettings,
      unlocked,
      lastActiveAt,
      touch,
      currentOwnerId,
      currentEmail,
      isAuthenticated,
    ],
  );

  return (
    <AppCtx.Provider value={value}>
      {ready ? (
        <View
          style={{ flex: 1 }}
          onStartShouldSetResponderCapture={() => {
            touch();
            return false; // Intercept touches to reset inactivity timer, without consuming the touch event
          }}
        >
          {children}
        </View>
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
