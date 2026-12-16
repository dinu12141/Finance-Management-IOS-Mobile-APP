import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { summarizeBorrowed, computeBorrowedDashboard } from "@/src/services/borrowedInterest";
import { Currency } from "@/src/components/Currency";
import { FAB } from "@/src/components/FAB";
import { EmptyState } from "@/src/components/EmptyState";
import { BrandTopBar, PastelStatCard, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { LinearGradient } from "expo-linear-gradient";

type FilterMode = "all" | "active" | "settled" | "overdue" | "interest_free";

export default function BorrowedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { lenders, borrowed, borrowedPayments, settings, refresh } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");

  const metrics = useMemo(
    () => computeBorrowedDashboard(borrowed, borrowedPayments),
    [borrowed, borrowedPayments],
  );

  const filteredRecords = useMemo(() => {
    let records = borrowed.map((b) => {
      const lender = lenders.find((l) => l.id === b.lenderId);
      const ps = borrowedPayments.filter((p) => p.borrowedId === b.id);
      const summary = summarizeBorrowed(b, ps);
      return { record: b, lender, summary };
    });

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      records = records.filter(
        (r) =>
          r.lender?.name.toLowerCase().includes(q) ||
          r.record.agreementNote?.toLowerCase().includes(q),
      );
    }

    // Filter
    if (filter === "active") records = records.filter((r) => r.record.status === "active");
    else if (filter === "settled") records = records.filter((r) => r.record.status === "settled");
    else if (filter === "overdue") records = records.filter((r) => r.summary.isOverdue);
    else if (filter === "interest_free") records = records.filter((r) => !r.record.interestEnabled);

    return records;
  }, [borrowed, lenders, borrowedPayments, search, filter]);

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  const filters: { key: FilterMode; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "overdue", label: "Overdue" },
    { key: "settled", label: "Settled" },
    { key: "interest_free", label: "No Interest" },
  ];

  function getStatusColor(isOverdue: boolean, status: string) {
    if (status === "settled") return theme.colors.textMuted;
    if (isOverdue) return theme.colors.danger;
    return theme.colors.danger;
  }

  function getStatusLabel(isOverdue: boolean, status: string, interestEnabled: boolean) {
    if (status === "settled") return "Settled";
    if (status === "written_off") return "Written Off";
    if (isOverdue) return "Overdue";
    if (!interestEnabled) return "Interest-Free";
    return "Active";
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {/* Top Bar */}
        <View style={{ paddingHorizontal: 20 }}>
          <BrandTopBar
            accentColor="#E11D48"
            rightContent={
              <>
                <Pressable
                  onPress={() => router.push("/(tabs)/due")}
                  style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="notifications-outline" size={18} color={theme.colors.textPrimary} />
                </Pressable>
                <Pressable
                  onPress={() => router.push({ pathname: "/lender/[id]", params: { id: "new" } })}
                  style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#FFE4E6", alignItems: "center", justifyContent: "center" }}
                  testID="add-lender-btn"
                >
                  <Ionicons name="person-add-outline" size={18} color="#E11D48" />
                </Pressable>
              </>
            }
          />
        </View>

        {/* Coral / Crimson Gradient Hero */}
        <View style={{ paddingHorizontal: 20, marginBottom: 14 }}>
          <LinearGradient
            colors={SCREEN_GRADIENTS.borrowed}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18, overflow: "hidden" }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="cash-outline" size={22} color="#FFFFFF" />
              </View>
              <View>
                <Text style={{ color: "rgba(255,255,255,0.88)", fontFamily: theme.fonts.medium, fontSize: 12.5 }}>
                  Borrowed Money
                </Text>
                <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 24, marginTop: 2 }}>
                  Total {settings.currency || "Rs"} {metrics.totalBorrowed.toLocaleString()}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" }}>
              <View>
                <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: theme.fonts.body, fontSize: 11 }}>Active</Text>
                <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 16, marginTop: 2 }}>{metrics.activeBorrowedCount}</Text>
              </View>
              <View>
                <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: theme.fonts.body, fontSize: 11 }}>Overdue</Text>
                <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 16, marginTop: 2 }}>{metrics.overdueCount}</Text>
              </View>
              <View>
                <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: theme.fonts.body, fontSize: 11 }}>Interest Paid</Text>
                <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 16, marginTop: 2 }}>
                  {settings.currency || "Rs"} {metrics.totalInterestExpense.toLocaleString()}
                </Text>
              </View>
              <View>
                <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: theme.fonts.body, fontSize: 11 }}>Settled</Text>
                <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 16, marginTop: 2 }}>{metrics.settledCount}</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* 2x2 Pastel KPI Grid */}
        <View style={{ paddingHorizontal: 20, gap: 10, marginBottom: 14 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <PastelStatCard icon="pricetag-outline" iconColor="#E11D48" iconBg="#FFE4E6" label="Pending Interest" value={`${settings.currency || "Rs"} ${metrics.pendingInterestPayable.toLocaleString()}`} />
            <PastelStatCard icon="layers-outline" iconColor="#D97706" iconBg="#FEF3C7" label="Pending Capital" value={`${settings.currency || "Rs"} ${metrics.pendingCapitalPayable.toLocaleString()}`} />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <PastelStatCard icon="calendar-outline" iconColor="#7C3AED" iconBg="#EDE9FE" label="Today Repayment" value={`${settings.currency || "Rs"} ${metrics.todaysRepayment.toLocaleString()}`} />
            <PastelStatCard icon="warning-outline" iconColor="#DC2626" iconBg="#FEE2E2" label="Overdue" value={`${metrics.overdueCount}`} valueColor="#DC2626" />
          </View>
        </View>

        {/* Search */}
        <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
          <View style={[styles.searchBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="search" size={18} color={theme.colors.textMuted} />
            <TextInput
              placeholder="Search lender name..."
              placeholderTextColor={theme.colors.textMuted}
              value={search}
              onChangeText={setSearch}
              style={{ flex: 1, marginLeft: 8, color: theme.colors.textPrimary, fontFamily: theme.fonts.body, fontSize: 14 }}
              testID="borrowed-search"
            />
          </View>
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, marginBottom: 16 }}>
          {filters.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: filter === f.key ? theme.colors.danger : theme.colors.surface,
                  borderColor: filter === f.key ? theme.colors.danger : theme.colors.border,
                },
              ]}
              testID={`filter-${f.key}`}
            >
              <Text style={{ color: filter === f.key ? "#fff" : theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                {f.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Borrowed Records */}
        {filteredRecords.length === 0 ? (
          <EmptyState title="No borrowed records" subtitle="Add borrowed money to start tracking liabilities" icon="wallet-outline" />
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 10 }}>
            {filteredRecords.map(({ record, lender, summary }) => (
              <Pressable
                key={record.id}
                onPress={() => router.push({ pathname: "/borrowed/[id]", params: { id: record.id } })}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
                testID={`borrowed-${record.id}`}
              >
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                  <View style={[styles.iconCircle, { backgroundColor: theme.colors.danger + "22" }]}>
                    <Ionicons name="trending-down" size={20} color={theme.colors.danger} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }} numberOfLines={1}>
                      {lender?.name ?? "Unknown"}
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11, marginTop: 2 }}>
                      {record.interestEnabled
                        ? `${record.interestRate}% ${record.interestType}`
                        : "Interest-Free"}{" "}
                      • {new Date(record.startDate).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Currency amount={summary.totalOutstanding} size="md" color={getStatusColor(summary.isOverdue, record.status)} symbol={settings.currency} />
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(summary.isOverdue, record.status) + "22" }]}>
                      <Text style={{ color: getStatusColor(summary.isOverdue, record.status), fontFamily: theme.fonts.medium, fontSize: 10 }}>
                        {getStatusLabel(summary.isOverdue, record.status, record.interestEnabled)}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={[styles.progressContainer, { backgroundColor: theme.colors.border }]}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        backgroundColor: getStatusColor(summary.isOverdue, record.status),
                        width: `${Math.min(100, ((summary.totalCapitalPaid) / record.amount) * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                  <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 10 }}>
                    Paid: {settings.currency}{summary.totalCapitalPaid.toLocaleString()}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 10 }}>
                    of {settings.currency}{record.amount.toLocaleString()}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <FAB icon="add" onPress={() => router.push("/borrowed/new")} testID="fab-add-borrowed" />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, borderRadius: 24, borderWidth: 1 },
  searchBox: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  card: { padding: 16, borderRadius: 18, borderWidth: 1 },
  iconCircle: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4 },
  progressContainer: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressBar: { height: 4, borderRadius: 2 },
});
