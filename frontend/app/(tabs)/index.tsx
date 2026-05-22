import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { computeDashboard } from "@/src/services/reports";
import { KpiCard } from "@/src/components/KpiCard";
import { Currency } from "@/src/components/Currency";
import { ProfitChart } from "@/src/components/ProfitChart";
import { CustomerRow } from "@/src/components/CustomerRow";

export default function Dashboard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, settings, refresh } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);

  const metrics = useMemo(
    () => computeDashboard(customers, loans, payments),
    [customers, loans, payments],
  );

  const overdueLoans = useMemo(() => {
    return loans
      .filter((l) => l.status === "active")
      .map((l) => {
        const ps = payments.filter((p) => p.loanId === l.id);
        const c = customers.find((x) => x.id === l.customerId);
        return { l, ps, c };
      })
      .filter(({ l }) => {
        if (!l.dueDate) return false;
        return new Date(l.dueDate) < new Date();
      })
      .slice(0, 3);
  }, [loans, payments, customers]);

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  const quickActions = [
    { label: "Add Customer", icon: "person-add" as const, onPress: () => router.push("/customer/new") },
    { label: "Add Loan", icon: "cash" as const, onPress: () => router.push("/loan/new") },
    { label: "Collect", icon: "wallet" as const, onPress: () => router.push("/payment/new") },
    { label: "Due Today", icon: "calendar" as const, onPress: () => router.push("/(tabs)/due") },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      testID="dashboard-scroll"
    >
      {/* Greeting */}
      <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13 }}>
          Welcome back
        </Text>
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 24 }}>
          {settings.lenderName || "Lender"}
        </Text>
      </View>

      {/* Hero — Total Lent */}
      <View style={{ paddingHorizontal: 20 }}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" }}>
            Total Money Lent
          </Text>
          <View style={{ marginTop: 8, marginBottom: 16 }}>
            <Currency amount={metrics.totalLent} size="xl" color={theme.colors.textPrimary} symbol={settings.currency} />
          </View>
          <ProfitChart data={metrics.monthlyTrend} height={120} />
          <Text style={{ color: theme.colors.textMuted, fontSize: 11, marginTop: 6, fontFamily: theme.fonts.body }}>
            Interest income — last 6 months
          </Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.actions}>
        {quickActions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            testID={`qa-${a.label.toLowerCase().replace(/\s+/g, "-")}`}
            style={({ pressed }) => [
              styles.action,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <View style={{ backgroundColor: theme.colors.primary + "22", padding: 10, borderRadius: 12 }}>
              <Ionicons name={a.icon} size={22} color={theme.colors.primary} />
            </View>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12, marginTop: 8, textAlign: "center" }}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* KPI Grid */}
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Active Loans" amount={metrics.activeLoansCount} hint="Currently outstanding" symbol="" testID="kpi-active" />
          <KpiCard label="Today's Collection" amount={metrics.todaysCollection} symbol={settings.currency} accent={theme.colors.primary} testID="kpi-today" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Pending Interest" amount={metrics.pendingInterest} symbol={settings.currency} accent={theme.colors.warning} testID="kpi-pending-interest" />
          <KpiCard label="Pending Capital" amount={metrics.pendingCapital} symbol={settings.currency} testID="kpi-pending-capital" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Overdue" amount={metrics.overdueCount} hint="Customers past due" symbol="" accent={theme.colors.danger} testID="kpi-overdue" />
          <KpiCard label="Interest Earned" amount={metrics.totalCollectedInterest} symbol={settings.currency} accent={theme.colors.accentGold} testID="kpi-earned" />
        </View>
      </View>

      {/* Overdue list */}
      {overdueLoans.length > 0 ? (
        <View style={{ marginTop: 24, paddingHorizontal: 20 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18 }}>
              Needs attention
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/due")} testID="see-all-due">
              <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 13 }}>See all</Text>
            </Pressable>
          </View>
          {overdueLoans.map(({ l, c, ps }) => {
            const outstanding = l.principal - ps.filter((p) => p.type === "capital").reduce((a, p) => a + p.amount, 0);
            return (
              <CustomerRow
                key={l.id}
                name={c?.name ?? "Unknown"}
                photo={c?.photo}
                subtitle={`Due ${l.dueDate ? new Date(l.dueDate).toLocaleDateString() : "—"}`}
                amount={outstanding}
                status="overdue"
                symbol={settings.currency}
                onPress={() => router.push(`/loan/${l.id}`)}
                testID={`overdue-${l.id}`}
              />
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, borderRadius: 24, borderWidth: 1 },
  actions: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    marginVertical: 16,
  },
  action: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
});
