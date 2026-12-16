import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { Account, AccountTransaction } from "@/src/db/models";
import { EmptyState } from "@/src/components/EmptyState";
import { BrandTopBar, GradientBanner, PastelStatCard, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

const TYPE_META: Record<Account["accountType"], { label: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  bank: { label: "Bank Account", icon: "business-outline", color: "#3B82F6" },
  debit: { label: "Debit Card", icon: "card-outline", color: "#10B981" },
  credit: { label: "Credit Card", icon: "card", color: "#F59E0B" },
  cash: { label: "Cash Wallet", icon: "cash-outline", color: "#8B5CF6" },
};

export default function AccountsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { accounts, settings } = useApp();
  const [transactions, setTransactions] = useState<AccountTransaction[]>([]);

  useEffect(() => {
    db.listAccountTransactions().then(setTransactions).catch(() => {});
  }, [accounts]);

  const currency = settings.currency || "₨";
  const totalBalance = accounts.reduce((sum, a) => sum + a.currentBalance, 0);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 100,
        }}
      >
        <BrandTopBar showBack accentColor="#2563EB" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.accounts}
          icon="business"
          title="Accounts & Ledger"
          subtitle="Manage your accounts and view ledger activity"
        />

        {/* Summary Cards */}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
          <PastelStatCard
            icon="wallet-outline"
            iconColor="#7C3AED"
            iconBg="#EDE9FE"
            label="Total Available Balance"
            value={`${currency} ${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          />
          <PastelStatCard
            icon="layers-outline"
            iconColor="#059669"
            iconBg="#D1FAE5"
            label="Accounts"
            value={`${accounts.length} account${accounts.length === 1 ? "" : "s"}`}
          />
        </View>

        {/* Accounts List */}
        {accounts.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No Accounts Registered"
            subtitle="Register your Bank, Credit Card, Debit Card or Cash account with an opening balance."
          />
        ) : (
          <View style={{ gap: 12, marginBottom: 24 }}>
            {accounts.map((acc) => {
              const meta = TYPE_META[acc.accountType] || TYPE_META.bank;
              return (
                <View
                  key={acc.id}
                  style={[styles.accountCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <View style={styles.accountTop}>
                    <View style={[styles.iconBox, { backgroundColor: meta.color + "1A" }]}>
                      <Ionicons name={meta.icon} size={22} color={meta.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.accName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
                        {acc.name}
                      </Text>
                      <Text style={[styles.accSub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                        {meta.label}
                        {acc.bankName ? ` • ${acc.bankName}` : ""}
                        {acc.accountNumberLast4 ? ` •••• ${acc.accountNumberLast4}` : ""}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text
                        style={[
                          styles.accBalance,
                          {
                            color: acc.currentBalance < 0 ? theme.colors.danger : theme.colors.textPrimary,
                            fontFamily: theme.fonts.mono,
                          },
                        ]}
                      >
                        {currency} {acc.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </Text>
                      <Text style={[styles.openingText, { color: theme.colors.textMuted, fontFamily: theme.fonts.body }]}>
                        Open: {currency} {acc.openingBalance.toLocaleString()}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Recent Ledger Entries */}
        {transactions.length > 0 && (
          <View style={{ marginTop: 8 }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.textMuted, fontFamily: theme.fonts.medium }]}>
              Recent Ledger Activity
            </Text>
            <View style={[styles.ledgerCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {transactions.slice(0, 15).map((tx, idx) => {
                const isOut = tx.direction === "outflow";
                return (
                  <View
                    key={tx.id}
                    style={[
                      styles.txRow,
                      idx < Math.min(transactions.length, 15) - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.txDesc, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                        {tx.description || tx.referenceType}
                      </Text>
                      <Text style={[styles.txMeta, { color: theme.colors.textMuted, fontFamily: theme.fonts.body }]}>
                        {new Date(tx.txDate).toLocaleDateString()} • {tx.transactionMode.toUpperCase()} • Bal: {currency}{" "}
                        {tx.balanceAfter.toLocaleString()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmt,
                        { color: isOut ? theme.colors.danger : theme.colors.primary, fontFamily: theme.fonts.mono },
                      ]}
                    >
                      {isOut ? "-" : "+"} {currency} {tx.amount.toLocaleString()}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
        <Pressable
          onPress={() => router.push("/accounts/new")}
          style={{
            marginTop: 14,
            backgroundColor: "#1D4ED8",
            borderRadius: 16,
            paddingVertical: 15,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>
            Register Account
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
  },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 26, marginTop: 6 },
  accountCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  accountTop: { flexDirection: "row", alignItems: "center" },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  accName: { fontSize: 15 },
  accSub: { fontSize: 12, marginTop: 2 },
  accBalance: { fontSize: 16 },
  openingText: { fontSize: 11, marginTop: 2 },
  sectionTitle: { fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  ledgerCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  txRow: { flexDirection: "row", alignItems: "center", padding: 14 },
  txDesc: { fontSize: 14 },
  txMeta: { fontSize: 11, marginTop: 2 },
  txAmt: { fontSize: 14, marginLeft: 10 },
});
