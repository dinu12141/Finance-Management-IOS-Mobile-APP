import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, Modal } from "react-native";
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
import { BrandTopBar, PastelStatCard, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

export default function Dashboard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, borrowed, borrowedPayments, assets, familyMoney, familyPayments, settings, refresh, currentUser, logout } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [trendRange, setTrendRange] = useState<1 | 3 | 6 | 12>(1);
  const [trendMenuOpen, setTrendMenuOpen] = useState(false);

  const incomeTrend = useMemo(() => {
    const now = new Date();
    if (trendRange === 1) {
      // Last 1 month split into 4 weekly buckets
      const buckets: number[] = [];
      const labels: string[] = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];
      for (let w = 3; w >= 0; w--) {
        const end = new Date(now);
        end.setDate(now.getDate() - w * 7);
        end.setHours(23, 59, 59, 999);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        start.setHours(0, 0, 0, 0);
        const total = payments
          .filter((p) => {
            const d = new Date(p.date);
            return d >= start && d <= end && (p.type === "interest" || p.type === "penalty");
          })
          .reduce((a, p) => a + p.amount, 0);
        buckets.push(total);
      }
      return { data: buckets, labels };
    }

    const months: number[] = [];
    const labels: string[] = [];
    for (let i = trendRange - 1; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      m.setHours(0, 0, 0, 0);
      const next = new Date(m);
      next.setMonth(next.getMonth() + 1);
      const total = payments
        .filter((p) => {
          const d = new Date(p.date);
          return d >= m && d < next && (p.type === "interest" || p.type === "penalty");
        })
        .reduce((a, p) => a + p.amount, 0);
      months.push(total);
      labels.push(m.toLocaleDateString(undefined, { month: "short" }));
    }
    return { data: months, labels };
  }, [payments, trendRange]);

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
    { label: "Add\nCustomer", icon: "people-outline" as const, onPress: () => router.push("/customer/new"), color: "#0D9488", bg: "#CCFBF1" },
    { label: "Add\nLoan", icon: "document-text-outline" as const, onPress: () => router.push("/loan/new"), color: "#7C3AED", bg: "#EDE9FE" },
    { label: "Collect\nPayment", icon: "wallet-outline" as const, onPress: () => router.push("/payment/new"), color: "#D97706", bg: "#FEF3C7" },
    { label: "Borrow\nMoney", icon: "cash-outline" as const, onPress: () => router.push("/borrowed/new"), color: "#E11D48", bg: "#FFE4E6" },
    { label: "Family\nMoney", icon: "people-circle-outline" as const, onPress: () => router.push("/(tabs)/family"), color: "#2563EB", bg: "#DBEAFE" },
    { label: "Manage\nAssets", icon: "layers-outline" as const, onPress: () => router.push("/(tabs)/assets"), color: "#16A34A", bg: "#DCFCE7" },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      testID="dashboard-scroll"
    >
      {/* Top Bar */}
      <View style={{ paddingHorizontal: 20 }}>
        <BrandTopBar
          accentColor="#0D9488"
          rightContent={
            <>
              <Pressable
                onPress={() => router.push("/(tabs)/due")}
                style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name="notifications-outline" size={19} color={theme.colors.textPrimary} />
                {overdueLoans.length > 0 && <View style={{ position: "absolute", top: 7, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: "#E11D48" }} />}
              </Pressable>
              <Pressable
                onPress={() => setProfileModalVisible(true)}
                style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                testID="profile-icon"
              >
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#047857", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
                    {(settings.lenderName || "AD").slice(0, 2).toUpperCase()}
                  </Text>
                </View>
              </Pressable>
            </>
          }
        />
      </View>

      {/* Emerald-Teal Overview Hero Card */}
      <Pressable
        onPress={() => router.push("/(tabs)/assets")}
        style={({ pressed }) => [
          {
            marginHorizontal: 20,
            marginBottom: 14,
            borderRadius: 22,
            overflow: "hidden",
            opacity: pressed ? 0.96 : 1,
            shadowColor: "#047857",
            shadowOpacity: 0.18,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }
        ]}
        testID="net-worth-banner"
      >
        <LinearGradient
          colors={SCREEN_GRADIENTS.dashboard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20 }}
        >
          <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 21 }}>
            Overview Dashboard
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.88)", fontFamily: theme.fonts.body, fontSize: 12.5, marginTop: 3 }}>
            {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.85)", fontFamily: theme.fonts.medium, fontSize: 12.5, marginTop: 12 }}>
            Net Worth
          </Text>
          <Currency amount={netWorthVal} symbol={settings.currency} color="#FFFFFF" style={{ fontSize: 30, fontFamily: theme.fonts.heading, marginTop: 2 }} />
          <View style={{ alignSelf: "flex-start", marginTop: 14, backgroundColor: "#FFFFFF", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="layers-outline" size={14} color="#047857" />
            <Text style={{ color: "#0F172A", fontFamily: theme.fonts.headingSemi, fontSize: 12.5 }}>
              Manage Assets
            </Text>
            <Ionicons name="chevron-forward" size={14} color="#0F172A" />
          </View>
        </LinearGradient>
      </Pressable>

      {/* 2x2 Pastel Summary Grid */}
      <View style={{ paddingHorizontal: 20, marginBottom: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <PastelStatCard
            icon="cash-outline"
            iconColor="#16A34A"
            iconBg="#DCFCE7"
            label="Money Lent"
            value={`${settings.currency || "Rs"} ${metrics.totalLent.toLocaleString()}`}
          />
          <PastelStatCard
            icon="arrow-down-circle-outline"
            iconColor="#E11D48"
            iconBg="#FFE4E6"
            label="Money Borrowed"
            value={`${settings.currency || "Rs"} ${bMetrics.totalBorrowed.toLocaleString()}`}
          />
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <PastelStatCard
            icon="stats-chart-outline"
            iconColor="#7C3AED"
            iconBg="#EDE9FE"
            label="Net Interest Profit"
            value={`${settings.currency || "Rs"} ${netProfit.toLocaleString()}`}
          />
          <PastelStatCard
            icon="wallet-outline"
            iconColor="#0D9488"
            iconBg="#CCFBF1"
            label="Net Cash Position"
            value={`${settings.currency || "Rs"} ${netCashPosition.toLocaleString()}`}
          />
        </View>
      </View>

      {/* Separate Interest Income Chart Card */}
      <View style={{ paddingHorizontal: 20, marginBottom: 18 }}>
        <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 16 }}>
              Interest Income
            </Text>
            <Pressable
              onPress={() => setTrendMenuOpen((v) => !v)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: "#F1F5F9",
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
              testID="interest-range-selector"
            >
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                {trendRange === 1 ? "Last 1 month" : `Last ${trendRange} months`}
              </Text>
              <Ionicons name={trendMenuOpen ? "chevron-up" : "chevron-down"} size={14} color={theme.colors.textSecondary} />
            </Pressable>
          </View>

          {trendMenuOpen && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {([1, 3, 6, 12] as const).map((m) => {
                const active = trendRange === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => {
                      setTrendRange(m);
                      setTrendMenuOpen(false);
                    }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: active ? "#047857" : "#F8FAFC",
                      borderWidth: 1,
                      borderColor: active ? "#047857" : theme.colors.border,
                    }}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 11.5 }}>
                      {m === 1 ? "1 Month" : `${m} Months`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <ProfitChart data={incomeTrend.data} labels={incomeTrend.labels} height={110} />
        </View>
      </View>

      {/* Quick Actions Grid */}
      <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16, marginBottom: 10 }}>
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
                  {
                    flex: 1,
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderWidth: 1,
                    borderRadius: 16,
                    padding: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  }
                ]}
              >
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: a.bg, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={a.icon} size={17} color={a.color} />
                </View>
                <Text style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11, lineHeight: 14 }}>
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
                  {
                    flex: 1,
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderWidth: 1,
                    borderRadius: 16,
                    padding: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  }
                ]}
              >
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: a.bg, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={a.icon} size={17} color={a.color} />
                </View>
                <Text style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11, lineHeight: 14 }}>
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
          <KpiCard label="Active Loans" amount={metrics.activeLoansCount} isCount icon="calendar-outline" accent={theme.colors.primary} testID="kpi-active" />
          <KpiCard label="Today's Collection" amount={metrics.todaysCollection} icon="cash-outline" symbol={settings.currency} accent={theme.colors.primary} testID="kpi-today" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Pending Interest" amount={metrics.pendingInterest} icon="pie-chart-outline" symbol={settings.currency} accent={theme.colors.primary} testID="kpi-pending-interest" />
          <KpiCard label="Interest Earned" amount={metrics.totalCollectedInterest} icon="bar-chart-outline" symbol={settings.currency} accent={theme.colors.primary} testID="kpi-earned" />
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
          <KpiCard label="Active Borrowed" amount={bMetrics.activeBorrowedCount} isCount icon="calendar-outline" accent={theme.colors.primary} testID="kpi-b-active" />
          <KpiCard label="Today's Repayment" amount={bMetrics.todaysRepayment} icon="cash-outline" symbol={settings.currency} accent={theme.colors.primary} testID="kpi-b-today" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiCard label="Interest Expense" amount={bMetrics.totalInterestExpense} icon="pie-chart-outline" symbol={settings.currency} accent={theme.colors.primary} testID="kpi-b-expense" />
          <KpiCard label="Overdue Payments" amount={bMetrics.overdueCount} isCount icon="warning-outline" accent={theme.colors.danger} testID="kpi-b-overdue" />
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

      {/* Profile Details Modal */}
      <Modal
        visible={profileModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setProfileModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalDismissArea} onPress={() => setProfileModalVisible(false)} />
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={[styles.grabHandle, { backgroundColor: theme.colors.border }]} />
            
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
                Profile Overview
              </Text>
              <Pressable onPress={() => setProfileModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.avatarContainer}>
              <View style={[styles.largeAvatar, { backgroundColor: theme.colors.primary + "15", borderColor: theme.colors.primary + "40" }]}>
                <Text style={[styles.largeAvatarText, { color: theme.colors.primary, fontFamily: theme.fonts.heading }]}>
                  {(currentUser?.name || "L").slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.profileName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
                {currentUser?.name || "Lender"}
              </Text>
              <Text style={[styles.profileEmail, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                {currentUser?.email}
              </Text>
            </View>

            <View style={[styles.detailsList, { borderColor: theme.colors.border }]}>
              <View style={[styles.detailRow, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>Account Type</Text>
                <Text style={[styles.detailValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                  {currentUser?.id === "owner-primary-admin" ? "Primary Vault Owner" : "Secondary Account"}
                </Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>Security Vault ID</Text>
                <Text style={[styles.detailValue, { color: theme.colors.textSecondary, fontFamily: "monospace", fontSize: 11 }]}>
                  {currentUser?.id?.slice(0, 16)}...
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>Registered On</Text>
                <Text style={[styles.detailValue, { color: theme.colors.textPrimary, fontFamily: theme.fonts.body }]}>
                  {currentUser?.createdAt ? new Date(currentUser.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "N/A"}
                </Text>
              </View>
            </View>

            <View style={{ gap: 10, marginTop: 12 }}>
              <Pressable
                onPress={() => {
                  setProfileModalVisible(false);
                  router.push("/(tabs)/settings");
                }}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.9 : 1,
                  }
                ]}
              >
                <Ionicons name="settings-outline" size={18} color={theme.colors.primary} />
                <Text style={[styles.actionButtonText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                  Manage Vault & Settings
                </Text>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} style={{ marginLeft: "auto" }} />
              </Pressable>

              <Pressable
                onPress={() => {
                  setProfileModalVisible(false);
                  router.replace("/login");
                }}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.9 : 1,
                  }
                ]}
              >
                <Ionicons name="swap-horizontal" size={18} color={theme.colors.primary} />
                <Text style={[styles.actionButtonText, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                  Switch Vault Account
                </Text>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} style={{ marginLeft: "auto" }} />
              </Pressable>

              <Pressable
                onPress={async () => {
                  setProfileModalVisible(false);
                  await logout();
                  router.replace("/login");
                }}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: theme.colors.danger + "15",
                    borderColor: theme.colors.danger + "30",
                    opacity: pressed ? 0.9 : 1,
                  }
                ]}
              >
                <Ionicons name="log-out-outline" size={18} color={theme.colors.danger} />
                <Text style={[styles.actionButtonText, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]}>
                  Secure Sign Out
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalDismissArea: {
    flex: 1,
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  grabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  largeAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    marginBottom: 12,
  },
  largeAvatarText: {
    fontSize: 24,
  },
  profileName: {
    fontSize: 18,
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  detailsList: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailLabel: {
    fontSize: 13,
  },
  detailValue: {
    fontSize: 13,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionButtonText: {
    fontSize: 14,
    marginLeft: 12,
  },
});
