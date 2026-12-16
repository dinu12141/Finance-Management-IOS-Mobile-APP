import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { EmptyState } from "@/src/components/EmptyState";
import { FAB } from "@/src/components/FAB";
import { Currency } from "@/src/components/Currency";
import { KpiCard } from "@/src/components/KpiCard";
import { computeNetWorth } from "@/src/services/netWorthService";
import { AssetType } from "@/src/db/models";
import { BrandTopBar, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

type AssetFilter = "all" | "cash" | "investment" | "property" | "other";

export default function AssetsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { assets, loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments, settings } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<AssetFilter>("all");

  const netWorthDetails = useMemo(() => {
    return computeNetWorth(assets, loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments);
  }, [assets, loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments]);

  const filteredAssets = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return assets.filter((a) => {
      if (a.deleted) return false;
      if (filter === "cash" && a.type !== "cash_in_hand" && a.type !== "bank_balance") return false;
      if (filter === "investment" && a.type !== "investment") return false;
      if (filter === "property" && a.type !== "property") return false; // property type check
      if (filter === "other" && ["cash_in_hand", "bank_balance", "investment", "property"].includes(a.type)) return false;

      if (!ql) return true;
      return a.name.toLowerCase().includes(ql) || a.type.toLowerCase().includes(ql);
    });
  }, [assets, q, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 140 }}>
        {/* Header */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 24 }}>
            Assets & Net Worth
          </Text>
          <Pressable
            onPress={() => router.push({ pathname: "/assets/[id]", params: { id: "new" } })}
            style={({ pressed }) => ({
              backgroundColor: theme.colors.primary + "15",
              padding: 10,
              borderRadius: 12,
              opacity: pressed ? 0.8 : 1,
            })}
            testID="add-asset-btn"
          >
            <Ionicons name="add-circle" size={20} color={theme.colors.primary} />
          </Pressable>
        </View>

        {/* Net Worth Premium Card */}
        <View
          style={[
            styles.netWorthCard,
            {
              borderRadius: 24,
              overflow: "hidden",
              elevation: 4,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.12,
              shadowRadius: 8,
            }
          ]}
          testID="net-worth-card"
        >
          <LinearGradient
            colors={SCREEN_GRADIENTS.assets}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 22 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#94A3B8", fontFamily: theme.fonts.medium, fontSize: 13, letterSpacing: 0.8, textTransform: "uppercase" }}>
                ESTIMATED NET WORTH
              </Text>
              <Ionicons name="ribbon" size={22} color="#FBBF24" />
            </View>
            <Currency
              amount={netWorthDetails.netWorth}
              symbol={settings.currency}
              color="#FBBF24"
              style={{ fontSize: 32, fontFamily: theme.fonts.heading, marginTop: 8, letterSpacing: -0.5 }}
            />
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
              <Ionicons
                name={netWorthDetails.monthlyChange >= 0 ? "trending-up" : "trending-down"}
                size={16}
                color={netWorthDetails.monthlyChange >= 0 ? "#10B981" : "#EF4444"}
              />
              <Text
                style={{
                  color: netWorthDetails.monthlyChange >= 0 ? "#10B981" : "#EF4444",
                  fontFamily: theme.fonts.medium,
                  fontSize: 12,
                  marginLeft: 4,
                }}
              >
                <Currency
                  amount={Math.abs(netWorthDetails.monthlyChange)}
                  symbol={settings.currency}
                  color={netWorthDetails.monthlyChange >= 0 ? "#10B981" : "#EF4444"}
                  size="sm"
                />{" "}
                since last month
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* KPIs Grid */}
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <KpiCard label="Total Assets" amount={netWorthDetails.totalAssets} accent={theme.colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <KpiCard label="Cash & Bank" amount={netWorthDetails.totalCashAndBank} accent="#10B981" />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <KpiCard label="Loans Receivable" amount={netWorthDetails.totalLoanReceivable} accent="#F59E0B" />
          </View>
          <View style={{ flex: 1 }}>
            <KpiCard label="Family Receivable" amount={netWorthDetails.totalFamilyReceivable} accent="#8B5CF6" />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
          <View style={{ flex: 1 }}>
            <KpiCard label="Borrowed Payable" amount={netWorthDetails.totalBorrowedPayable} accent={theme.colors.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <KpiCard label="Interest Payable" amount={netWorthDetails.totalInterestExpensePending} accent="#EF4444" />
          </View>
        </View>

        {/* Assets & Liabilities Breakdown Charts list */}
        <View style={[styles.sectionCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16, marginBottom: 12 }}>
            Balance Sheet Breakdown
          </Text>
          <View style={{ gap: 10 }}>
            <BreakdownRow label="Total Value of Assets" value={netWorthDetails.totalAssets + netWorthDetails.totalLoanReceivable + netWorthDetails.totalFamilyReceivable} color={theme.colors.primary} theme={theme} />
            <BreakdownRow label="Total Liabilities (Borrowed)" value={netWorthDetails.totalBorrowedPayable + netWorthDetails.totalInterestExpensePending} color={theme.colors.danger} theme={theme} />
          </View>
        </View>

        {/* Search */}
        <View style={[styles.search, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginTop: 12 }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            placeholder="Search assets by name or type..."
            placeholderTextColor={theme.colors.textMuted}
            value={q}
            onChangeText={setQ}
            testID="assets-search"
            style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.body, paddingHorizontal: 8, fontSize: 14, height: "100%" }}
          />
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginVertical: 16 }}>
          {([
            { v: "all", l: `All (${assets.filter(a => !a.deleted).length})` },
            { v: "cash", l: "Cash / Bank" },
            { v: "investment", l: "Investments" },
            { v: "property", l: "Property" },
            { v: "other", l: "Other" },
          ] as { v: AssetFilter; l: string }[]).map((opt) => {
            const sel = filter === opt.v;
            return (
              <Pressable
                key={opt.v}
                onPress={() => setFilter(opt.v)}
                testID={`assets-filter-${opt.v}`}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: sel ? theme.colors.primary : theme.colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: sel ? theme.colors.primary : theme.colors.border,
                }}
              >
                <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  {opt.l}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Assets List */}
        {filteredAssets.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title={assets.filter((a) => !a.deleted).length === 0 ? "No assets registered" : "No matches"}
            subtitle={assets.filter((a) => !a.deleted).length === 0 ? "Tap the + button to add your first asset" : "Try a different search or filter"}
            testID="assets-empty"
          />
        ) : (
          filteredAssets.map((asset) => (
            <Pressable
              key={asset.id}
              onPress={() => router.push({ pathname: "/assets/[id]", params: { id: asset.id } })}
              style={({ pressed }) => [
                styles.assetCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
              testID={`asset-item-${asset.id}`}
            >
              <View style={[styles.iconContainer, { backgroundColor: getAssetColor(asset.type) + "15" }]}>
                <Ionicons name={getAssetIcon(asset.type)} size={22} color={getAssetColor(asset.type)} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16 }}>
                  {asset.name}
                </Text>
                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2, textTransform: "capitalize" }}>
                  {asset.type.replace(/_/g, " ")} • {asset.ownershipStatus}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16 }}>
                  <Currency amount={asset.currentValue} />
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11, marginTop: 4 }}>
                  Updated: {new Date(asset.valueUpdatedDate).toLocaleDateString()}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* FAB to directly add asset */}
      <FAB
        icon="add"
        onPress={() => router.push({ pathname: "/assets/[id]", params: { id: "new" } })}
        testID="add-asset-fab"
      />
    </View>
  );
}

function BreakdownRow({ label, value, color, theme }: { label: string; value: number; color: string; theme: any }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: color, marginRight: 8 }} />
        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13 }}>{label}</Text>
      </View>
      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 14 }}>
        <Currency amount={value} />
      </Text>
    </View>
  );
}

function getAssetIcon(type: AssetType): React.ComponentProps<typeof Ionicons>["name"] {
  switch (type) {
    case "cash_in_hand":
      return "cash";
    case "bank_balance":
      return "card";
    case "gold":
      return "ribbon";
    case "vehicle":
      return "car";
    case "property":
      return "home";
    case "business_stock":
      return "briefcase";
    case "electronics":
      return "laptop";
    case "investment":
      return "analytics";
    default:
      return "wallet";
  }
}

function getAssetColor(type: AssetType): string {
  switch (type) {
    case "cash_in_hand":
    case "bank_balance":
      return "#10B981";
    case "gold":
      return "#D97706";
    case "vehicle":
      return "#3B82F6";
    case "property":
      return "#8B5CF6";
    case "investment":
      return "#EC4899";
    default:
      return "#6B7280";
  }
}

const styles = StyleSheet.create({
  netWorthCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  sectionCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  assetCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  iconContainer: {
    padding: 8,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
});
