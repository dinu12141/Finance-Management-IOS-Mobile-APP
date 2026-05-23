import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { computeDashboard } from "@/src/services/reports";
import { computeBorrowedDashboard } from "@/src/services/borrowedInterest";
import { KpiCard } from "@/src/components/KpiCard";
import { Currency } from "@/src/components/Currency";
import { ProfitChart } from "@/src/components/ProfitChart";
import { CustomerRow } from "@/src/components/CustomerRow";
import { computeNetWorth } from "@/src/services/netWorthService";

export default function Dashboard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, borrowed, borrowedPayments, assets, familyMoney, familyPayments, settings, refresh } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);

  const metrics = useMemo(
    () => computeDashboard(customers, loans, payments),
    [customers, loans, payments],
  );

  const bMetrics = useMemo(
    () => computeBorrowedDashboard(borrowed, borrowedPayments),
    [borrowed, borrowedPayments],
  );

  const netProfit = useMemo(
    () => metrics.totalCollectedInterest - bMetrics.totalInterestExpense,
    [metrics.totalCollectedInterest, bMetrics.totalInterestExpense],
  );

  const netCashPosition = useMemo(
    () => metrics.totalLent - bMetrics.totalBorrowed,
    [metrics.totalLent, bMetrics.totalBorrowed],
  );

  const netWorthVal = useMemo(() => {
    const netDetails = computeNetWorth(assets, loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments);
    return netDetails.netWorth;
  }, [assets, loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments]);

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
    { label: "Add Customer", icon: "person-add" as const, onPress: () => router.push("/customer/new"), color: theme.colors.primary },
    { label: "Add Loan", icon: "trending-up" as const, onPress: () => router.push("/loan/new"), color: theme.colors.primary },
    { label: "Collect", icon: "wallet" as const, onPress: () => router.push("/payment/new"), color: theme.colors.accentGold },
    { label: "Borrow", icon: "trending-down" as const, onPress: () => router.push("/borrowed/new"), color: theme.colors.danger },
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

      {/* Net Worth Banner */}
      <Pressable
        onPress={() => router.push("/(tabs)/assets")}
        style={({ pressed }) => [
          {
            marginHorizontal: 20,
            marginBottom: 16,
            padding: 16,
            borderRadius: 16,
            backgroundColor: "#D97706",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            opacity: pressed ? 0.9 : 1,
          }
        ]}
        testID="net-worth-banner"
      >
        <View>
          <Text style={{ color: "#FEF3C7", fontFamily: theme.fonts.medium, fontSize: 11, letterSpacing: 0.5 }}>
            ESTIMATED NET WORTH
          </Text>
          <Text style={{ color: "#FFF", fontFamily: theme.fonts.heading, fontSize: 20, marginTop: 4 }}>
            <Currency amount={netWorthVal} symbol={settings.currency} />
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text style={{ color: "#FEF3C7", fontFamily: theme.fonts.medium, fontSize: 12 }}>
            Manage Assets
          </Text>
          <Ionicons name="chevron-forward" size={16} color="#FEF3C7" />
        </View>
      </Pressable>

      {/* Net Position Hero */}
      <View style={{ paddingHorizontal: 20 }}>
        <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {/* Top row: Money Lent vs Money Borrowed */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 16 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary, marginRight: 6 }} />
                <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6 }}>
                  Money Lent
                </Text>
              </View>
              <Currency amount={metrics.totalLent} size="lg" color={theme.colors.primary} symbol={settings.currency} />
            </View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.danger, marginRight: 6 }} />
                <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6 }}>
                  Money Borrowed
                </Text>
              </View>
              <Currency amount={bMetrics.totalBorrowed} size="lg" color={theme.colors.danger} symbol={settings.currency} />
            </View>
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: theme.colors.border, marginBottom: 16 }} />

          {/* Net Profit & Cash Position */}
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 }}>
                Net Interest Profit
              </Text>
              <Currency amount={netProfit} size="md" color={netProfit >= 0 ? theme.colors.primary : theme.colors.danger} symbol={settings.currency} />
            </View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 }}>
                Net Cash Position
              </Text>
              <Currency amount={netCashPosition} size="md" color={netCashPosition >= 0 ? theme.colors.primary : theme.colors.danger} symbol={settings.currency} />
            </View>
          </View>

          {/* Chart */}
          <View style={{ marginTop: 16 }}>
            <ProfitChart data={metrics.monthlyTrend} height={100} />
            <Text style={{ color: theme.colors.textMuted, fontSize: 10, marginTop: 4, fontFamily: theme.fonts.body }}>
              Interest income — last 6 months
            </Text>
          </View>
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
            <View style={{ backgroundColor: a.color + "22", padding: 10, borderRadius: 12 }}>
              <Ionicons name={a.icon} size={20} color={a.color} />
            </View>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 11, marginTop: 6, textAlign: "center" }}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Lending KPIs */}
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
          <Ionicons name="trending-up" size={18} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15, marginLeft: 8 }}>
            Loans Given
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Active Loans" amount={metrics.activeLoansCount} hint="Outstanding" symbol="" testID="kpi-active" />
          <KpiCard label="Today's Collection" amount={metrics.todaysCollection} symbol={settings.currency} accent={theme.colors.primary} testID="kpi-today" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Pending Interest" amount={metrics.pendingInterest} symbol={settings.currency} accent={theme.colors.warning} testID="kpi-pending-interest" />
          <KpiCard label="Interest Earned" amount={metrics.totalCollectedInterest} symbol={settings.currency} accent={theme.colors.accentGold} testID="kpi-earned" />
        </View>
      </View>

      {/* Borrowing KPIs */}
      <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
          <Ionicons name="trending-down" size={18} color={theme.colors.danger} />
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15, marginLeft: 8 }}>
            Money Borrowed
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Active Borrowed" amount={bMetrics.activeBorrowedCount} hint="Outstanding" symbol="" accent={theme.colors.danger} testID="kpi-b-active" />
          <KpiCard label="Today's Repayment" amount={bMetrics.todaysRepayment} symbol={settings.currency} accent={theme.colors.danger} testID="kpi-b-today" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Interest Expense" amount={bMetrics.totalInterestExpense} symbol={settings.currency} accent={theme.colors.warning} testID="kpi-b-expense" />
          <KpiCard label="Overdue Payments" amount={bMetrics.overdueCount} hint="Past due" symbol="" accent={theme.colors.danger} testID="kpi-b-overdue" />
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
    paddingHorizontal: 6,
    borderRadius: 18,
    borderWidth: 1,
  },
});
