import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { Loan, Customer, AppSettings } from "@/src/db/models";
import { summarizeLoan, cycleDays } from "./interest";
import type { Payment } from "@/src/db/models";

let configured = false;

async function configure() {
  if (configured) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      // Legacy fields for older SDK
      shouldShowAlert: true,
    } as any),
  });
  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("dues", {
        name: "Due reminders",
        importance: Notifications.AndroidImportance.HIGH,
      });
    } catch {}
  }
  configured = true;
}

export async function ensurePermission(): Promise<boolean> {
  try {
    await configure();
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (cur.canAskAgain === false) return false;
    const r = await Notifications.requestPermissionsAsync();
    return !!r.granted;
  } catch {
    return false;
  }
}

/** Cancel all scheduled, then schedule a reminder for next due date of each active loan. */
export async function rescheduleAll(
  loans: Loan[],
  customers: Customer[],
  payments: Payment[],
  settings: AppSettings,
): Promise<number> {
  try {
    await configure();
    if (!settings.notificationsEnabled) {
      await Notifications.cancelAllScheduledNotificationsAsync();
      return 0;
    }
    const ok = await ensurePermission();
    if (!ok) return 0;
    await Notifications.cancelAllScheduledNotificationsAsync();

    let count = 0;
    const now = Date.now();
    for (const l of loans) {
      if (l.status !== "active") continue;
      const ps = payments.filter((p) => p.loanId === l.id);
      const s = summarizeLoan(l, ps);
      if (s.totalOutstanding <= 0) continue;
      const nextDue = s.nextDueDate ? new Date(s.nextDueDate) : null;
      if (!nextDue) continue;
      // schedule at 9am local on due date
      const fire = new Date(nextDue);
      fire.setHours(9, 0, 0, 0);
      // if past, push to tomorrow 9am
      if (+fire <= now) {
        fire.setDate(fire.getDate() + 1);
        if (+fire <= now) continue;
      }
      const c = customers.find((x) => x.id === l.customerId);
      const cycle = cycleDays(l);
      const label = cycle === 1 ? "daily" : cycle === 7 ? "weekly" : cycle === 30 ? "monthly" : `${cycle}-day`;
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${c?.name ?? "Customer"} — payment due`,
            body: `${label} interest collection · LKR ${Math.round(s.totalOutstanding).toLocaleString()}`,
            data: { loanId: l.id, customerId: l.customerId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fire,
            channelId: "dues",
          } as Notifications.DateTriggerInput,
        });
        count++;
      } catch {
        // ignore individual schedule failures
      }
    }
    return count;
  } catch {
    return 0;
  }
}

export async function cancelAll() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}
