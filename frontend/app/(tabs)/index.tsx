import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
    { label: "Add Loan", icon: "arrow-up-circle" as const, onPress: () => router.push("/loan/new"), color: theme.colors.primary },
    { label: "Collect Pay", icon: "wallet" as const, onPress: () => router.push("/payment/new"), color: theme.colors.accentGold },
    { label: "Borrow Money", icon: "arrow-down-circle" as const, onPress: () => router.push("/borrowed/new"), color: theme.colors.danger },
    { label: "Family Money", icon: "heart" as const, onPress: () => router.push("/(tabs)/family"), color: "#EC4899" },
    { label: "Manage Assets", icon: "cube" as const, onPress: () => router.push("/(tabs)/assets"), color: "#3B82F6" },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      testID="dashboard-scroll"
    >
      {/* Premium Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 20 }}>
        <View>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </Text>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 26, letterSpacing: -0.5, marginTop: 2 }}>
            {settings.lenderName || "Lender"}
          </Text>
        </View>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primary + "15", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.colors.primary + "30" }}>
          <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 16 }}>
            {(settings.lenderName || "L").charAt(0).toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Net Worth Hero Card */}
      <Pressable
        onPress={() => router.push("/(tabs)/assets")}
        style={({ pressed }) => [
          {
            marginHorizontal: 20,
            marginBottom: 20,
            borderRadius: 24,
            overflow: "hidden",
            elevation: 4,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.12,
            shadowRadius: 8,
            opacity: pressed ? 0.95 : 1,
          }
        ]}
        testID="net-worth-banner"
      >
        <LinearGradient
          colors={["#0F172A", "#1E293B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 22 }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={{ color: "#94A3B8", fontFamily: theme.fonts.medium, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" }}>
                ESTIMATED NET WORTH
              </Text>
              <Text style={{ color: "#FBBF24", fontFamily: theme.fonts.heading, fontSize: 28, marginTop: 4, letterSpacing: -0.5 }}>
                <Currency amount={netWorthVal} symbol={settings.currency} />
              </Text>
            </View>
            <View style={{ backgroundColor: "#FBBF241A", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: "#FBBF2433" }}>
              <Text style={{ color: "#FBBF24", fontFamily: theme.fonts.medium, fontSize: 11 }}>
                Pillars of Asset
              </Text>
            </View>
          </View>

          <View style={{ height: 1, backgroundColor: "#334155", marginVertical: 16 }} />

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Text style={{ color: "#64748B", fontFamily: theme.fonts.body, fontSize: 11 }}>
                Aggregated active balance
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              <Text style={{ color: "#FBBF24", fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
                Manage Assets
              </Text>
              <Ionicons name="arrow-forward" size={14} color="#FBBF24" />
            </View>
          </View>
        </LinearGradient>
      </Pressable>

      {/* Net Position Hero Panel */}
      <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
        <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {/* Top row: Money Lent vs Money Borrowed */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 16 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary, marginRight: 6 }} />
                <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6 }}>
                  Money Lent (Receivables)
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
            <Text style={{ color: theme.colors.textMuted, fontSize: 10, marginTop: 8, fontFamily: theme.fonts.body }}>
              Interest income — last 6 months
            </Text>
          </View>
        </View>
      </View>

      {/* Quick Actions Grid */}
      <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
        <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 }}>
          Quick Actions
        </Text>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {quickActions.slice(0, 3).map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                testID={`qa-${a.label.toLowerCase().replace(/\s+/g, "-")}`}
                style={({ pressed }) => [
                  styles.actionGridButton,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  }
                ]}
              >
                <View style={{ backgroundColor: a.color + "12", width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={a.icon} size={18} color={a.color} />
                </View>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 11, marginTop: 6, textAlign: "center" }}>
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {quickActions.slice(3, 6).map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                testID={`qa-${a.label.toLowerCase().replace(/\s+/g, "-")}`}
                style={({ pressed }) => [
                  styles.actionGridButton,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  }
                ]}
              >
                <View style={{ backgroundColor: a.color + "12", width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={a.icon} size={18} color={a.color} />
                </View>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 11, marginTop: 6, textAlign: "center" }}>
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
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
  hero: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  actionGridButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
});
