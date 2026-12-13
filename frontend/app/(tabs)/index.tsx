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

export default function Dashboard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, borrowed, borrowedPayments, assets, familyMoney, familyPayments, settings, refresh, currentUser, logout } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);
  const [profileModalVisible, setProfileModalVisible] = useState(false);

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
    { label: "Add Customer", icon: "person-add-outline" as const, onPress: () => router.push("/customer/new"), color: theme.colors.primary },
    { label: "Add Loan", icon: "layers-outline" as const, onPress: () => router.push("/loan/new"), color: theme.colors.primary },
    { label: "Collect Payment", icon: "wallet-outline" as const, onPress: () => router.push("/payment/new"), color: theme.colors.primary },
    { label: "Borrow Money", icon: "cash-outline" as const, onPress: () => router.push("/borrowed/new"), color: theme.colors.primary },
    { label: "Family Money", icon: "people-outline" as const, onPress: () => router.push("/(tabs)/family"), color: theme.colors.primary },
    { label: "Manage Assets", icon: "home-outline" as const, onPress: () => router.push("/(tabs)/assets"), color: theme.colors.primary },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      testID="dashboard-scroll"
    >
      {/* Clean LendBook Overview Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
        <View>
          <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
            LendBook
          </Text>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 28, letterSpacing: -0.5 }}>
            Overview
          </Text>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
            {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
          </Text>
        </View>
        <Pressable
          onPress={() => setProfileModalVisible(true)}
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
          testID="profile-icon"
        >
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.colors.mintSoft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 14 }}>
              {(settings.lenderName || "FA").slice(0, 2).toUpperCase()}
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Net Worth Hero Card (Navy + Emerald Pill Button) */}
      <Pressable
        onPress={() => router.push("/(tabs)/assets")}
        style={({ pressed }) => [
          {
            marginHorizontal: 20,
            marginBottom: 18,
            borderRadius: 20,
            overflow: "hidden",
            opacity: pressed ? 0.95 : 1,
          }
        ]}
        testID="net-worth-banner"
      >
        <LinearGradient
          colors={["#0B192C", "#132944"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20 }}
        >
          <Text style={{ color: "#CBD5E1", fontFamily: theme.fonts.medium, fontSize: 13 }}>
            Estimated net worth
          </Text>
          <Currency amount={netWorthVal} symbol={settings.currency} color="#FFFFFF" style={{ fontSize: 30, fontFamily: theme.fonts.heading, marginTop: 4 }} />
          <View style={{ alignSelf: "flex-start", marginTop: 14, backgroundColor: theme.colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
              Manage Assets
            </Text>
            <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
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
                <Ionicons name={a.icon} size={22} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>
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
                <Ionicons name={a.icon} size={22} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>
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
