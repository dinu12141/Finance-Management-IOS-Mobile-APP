import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState as RNAppState, AppStateStatus, View } from "react-native";
import { db } from "@/src/db/store";
import { AppSettings, Customer, Loan, Payment } from "@/src/db/models";
import { seedDemoData } from "@/src/db/seed";
import { rescheduleAll } from "@/src/services/notifications";
import { checkAndRunAutoBackup } from "@/src/utils/backup";

type Ctx = {
  ready: boolean;
  settings: AppSettings;
  customers: Customer[];
  loans: Loan[];
  payments: Payment[];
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
  const [settings, setSettings] = useState<AppSettings>({} as AppSettings);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [unlocked, setUnlocked] = useState(false);
  const [lastActiveAt, setLastActiveAt] = useState(Date.now());

  const refresh = useCallback(async () => {
    const [s, c, l, p] = await Promise.all([
      db.getSettings(),
      db.listCustomers(),
      db.listLoans(),
      db.listPayments(),
    ]);
    setSettings(s);
    setCustomers(c);
    setLoans(l);
    setPayments(p);
    // schedule due reminders in background; don't block UI
    rescheduleAll(l, c, p, s).catch(() => {});
  }, []);

  const saveSettings = useCallback(async (next: AppSettings) => {
    await db.saveSettings(next);
    setSettings(next);
  }, []);

  useEffect(() => {
    (async () => {
      const s = await db.getSettings();
      if (!s.seeded) {
        await seedDemoData();
        s.seeded = true;
        await db.saveSettings(s);
      }
      await refresh();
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
      settings,
      customers,
      loans,
      payments,
      refresh,
      saveSettings,
      unlocked,
      setUnlocked,
      lastActiveAt,
      touch,
    }),
    [ready, settings, customers, loans, payments, refresh, saveSettings, unlocked, lastActiveAt, touch],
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
