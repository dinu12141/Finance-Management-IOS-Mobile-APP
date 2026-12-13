import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { EmptyState } from "@/src/components/EmptyState";
import { FAB } from "@/src/components/FAB";

export default function ExpensesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { expenses, accounts, settings, refresh } = useApp();
  const [filter, setFilter] = useState<"all" | "debit" | "credit">("all");

  const currency = settings.currency || "₨";

  const accountMap = useMemo(() => {
    const m: Record<string, string> = {};
    accounts.forEach((a) => {
      m[a.id] = a.name;
    });
    return m;
  }, [accounts]);

  const filtered = useMemo(
    () => expenses.filter((e) => filter === "all" || e.transactionType === filter),
    [expenses, filter],
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStr = todayStr.slice(0, 7);

  const todayTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.expenseDate.slice(0, 10) === todayStr)
        .reduce((s, e) => s + e.amount, 0),
    [expenses, todayStr],
  );

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.expenseDate.slice(0, 7) === monthStr)
        .reduce((s, e) => s + e.amount, 0),
    [expenses, monthStr],
  );

  const handleDelete = (id: string, reason: string) => {
    Alert.alert("Delete Expense", `Delete "${reason}"? This will refund the amount to the linked account.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await db.softDeleteExpense(id);
          await refresh();
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader title="Expenses" subtitle="Track Credit & Debit spending" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insets.bottom + 100,
        }}
      >
        {/* Daily & Monthly Summary */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.kpiLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              Today Expenses
            </Text>
            <Text style={[styles.kpiVal, { color: theme.colors.danger, fontFamily: theme.fonts.mono }]}>
              {currency} {todayTotal.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.kpiLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
              This Month
            </Text>
            <Text style={[styles.kpiVal, { color: theme.colors.textPrimary, fontFamily: theme.fonts.mono }]}>
              {currency} {monthTotal.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {(["all", "debit", "credit"] as const).map((f) => {
            const active = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                    borderColor: active ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? "#FFFFFF" : theme.colors.textPrimary,
                    fontFamily: theme.fonts.medium,
                    fontSize: 13,
                    textTransform: "capitalize",
                  }}
                >
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No Expenses Recorded"
            subtitle="Add an expense with Credit or Debit and link it to an account."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((exp) => {
              const isCredit = exp.transactionType === "credit";
              return (
                <Pressable
                  key={exp.id}
                  onLongPress={() => handleDelete(exp.id, exp.reason)}
                  style={[styles.expCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <View style={styles.expTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.expReason, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
                        {exp.reason}
                      </Text>
                      <Text style={[styles.expMeta, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                        {accountMap[exp.accountId] || "Account"} • {exp.paymentMethod.replace("_", " ")} •{" "}
                        {new Date(exp.expenseDate).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={[styles.expAmt, { color: theme.colors.danger, fontFamily: theme.fonts.mono }]}>
                        - {currency} {exp.amount.toLocaleString()}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: (isCredit ? "#F59E0B" : "#10B981") + "22" },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            color: isCredit ? "#F59E0B" : "#10B981",
                            fontFamily: theme.fonts.headingSemi,
                            textTransform: "uppercase",
                          }}
                        >
                          {exp.transactionType}
                        </Text>
                      </View>
                    </View>
                  </View>
                  {exp.bankSlipPhoto && (
                    <View style={styles.slipTag}>
                      <Ionicons name="document-attach-outline" size={14} color={theme.colors.primary} />
                      <Text style={{ fontSize: 11, color: theme.colors.primary, marginLeft: 4, fontFamily: theme.fonts.medium }}>
                        Bank Slip Attached
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <FAB onPress={() => router.push("/expenses/new")} icon="add" />
    </View>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  kpiCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14 },
  kpiLabel: { fontSize: 12 },
  kpiVal: { fontSize: 18, marginTop: 4 },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  expCard: { borderRadius: 16, borderWidth: 1, padding: 14 },
  expTop: { flexDirection: "row", alignItems: "center" },
  expReason: { fontSize: 15 },
  expMeta: { fontSize: 12, marginTop: 3 },
  expAmt: { fontSize: 15 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginTop: 4 },
  slipTag: { flexDirection: "row", alignItems: "center", marginTop: 8 },
});
