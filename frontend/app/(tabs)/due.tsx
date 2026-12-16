import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { useApp } from "@/src/state/AppState";
import { computeDueList } from "@/src/services/reports";
import { CustomerRow } from "@/src/components/CustomerRow";
import { EmptyState } from "@/src/components/EmptyState";

const EMPTY_IMG = "https://static.prod-images.emergentagent.com/jobs/baff8fc0-9030-46ea-9d34-755fb9757d98/images/64478b969bea119529848ac6fc52f5c51780f1679f6c454ffe98821a2526bb53.png";

type Tab = "due_today" | "upcoming" | "overdue";

export default function Due() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, settings } = useApp();
  const [tab, setTab] = useState<Tab>("due_today");

  const rows = useMemo(() => computeDueList(customers, loans, payments), [customers, loans, payments]);
  const counts = useMemo(
    () => ({
      due_today: rows.filter((r) => r.status === "due_today").length,
      upcoming: rows.filter((r) => r.status === "upcoming").length,
      overdue: rows.filter((r) => r.status === "overdue").length,
    }),
    [rows],
  );
  const filtered = rows.filter((r) => r.status === tab);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 10 }}>
        <BrandTopBar accentColor="#0D9488" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.due}
          icon="calendar-outline"
          title="Collections"
          subtitle="Track and collect loan repayments"
        />
        <View style={[styles.tabs, { marginTop: 0 }]}>
          {(
            [
              { v: "due_today", l: `Due Today · ${counts.due_today}` },
              { v: "overdue", l: `Overdue · ${counts.overdue}` },
              { v: "upcoming", l: `Upcoming · ${counts.upcoming}` },
            ] as { v: Tab; l: string }[]
          ).map((opt) => {
            const sel = tab === opt.v;
            return (
              <Pressable
                key={opt.v}
                onPress={() => setTab(opt.v)}
                testID={`due-tab-${opt.v}`}
                style={[
                  styles.tab,
                  {
                    backgroundColor: sel ? theme.colors.primary : theme.colors.surfaceElevated,
                    borderColor: sel ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  {opt.l}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {filtered.length === 0 ? (
          <EmptyState
            image={EMPTY_IMG}
            title={tab === "due_today" ? "Nothing due today" : tab === "overdue" ? "No overdue accounts" : "No upcoming dues"}
            subtitle="You're all caught up. Great job!"
            testID="due-empty"
          />
        ) : (
          filtered.map((r) => (
            <CustomerRow
              key={r.loan.id}
              name={r.customer?.name ?? "Unknown"}
              photo={r.customer?.photo}
              subtitle={
                r.status === "overdue"
                  ? `${Math.abs(r.daysDiff)} days overdue`
                  : r.status === "due_today"
                  ? "Due today"
                  : `In ${r.daysDiff} day${r.daysDiff === 1 ? "" : "s"} · ${r.dueDate.toLocaleDateString()}`
              }
              amount={r.outstanding}
              status={r.status}
              symbol={settings.currency}
              onPress={() => router.push(`/loan/${r.loan.id}`)}
              testID={`due-row-${r.loan.id}`}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: 8, marginTop: 14, flexWrap: "wrap" },
  tab: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
});
