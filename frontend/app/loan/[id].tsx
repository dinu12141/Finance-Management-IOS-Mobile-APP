import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Pressable } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { Currency } from "@/src/components/Currency";
import { StatusBadge } from "@/src/components/StatusBadge";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { summarizeLoan } from "@/src/services/interest";

export default function LoanDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, customers, payments, settings, refresh } = useApp();

  const loan = loans.find((l) => l.id === id);
  const cust = loan ? customers.find((c) => c.id === loan.customerId) : null;
  const ps = useMemo(() => payments.filter((p) => p.loanId === id), [payments, id]);
  const summary = loan ? summarizeLoan(loan, ps) : null;

  if (!loan || !summary) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <ScreenHeader title="Loan not found" onBack={() => router.back()} />
      </View>
    );
  }

  async function markSettled() {
    Alert.alert("Mark as settled?", "This will close the loan. Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Settle",
        onPress: async () => {
          await db.saveLoan({ ...loan!, status: "settled" });
          await refresh();
          router.back();
        },
      },
    ]);
  }

  async function softDeleteLoan() {
    Alert.alert("Delete loan?", "This will hide the loan and its payments.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await db.softDeleteLoan(loan!.id);
          await refresh();
          router.back();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader
        title={cust?.name ?? "Loan"}
        subtitle={`${loan.interestRate}% ${loan.interestType} · started ${new Date(loan.startDate).toLocaleDateString()}`}
        onBack={() => router.back()}
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Pressable onPress={() => router.push({ pathname: "/loan/new", params: { loanId: loan.id } })} hitSlop={10} testID="edit-loan">
              <Ionicons name="create-outline" size={22} color={theme.colors.primary} />
            </Pressable>
            <Pressable onPress={softDeleteLoan} hitSlop={10} testID="delete-loan">
              <Ionicons name="trash-outline" size={22} color={theme.colors.danger} />
            </Pressable>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", fontFamily: theme.fonts.medium }}>
            Total Outstanding
          </Text>
          <View style={{ marginTop: 8 }}>
            <Currency amount={summary.totalOutstanding} size="xl" color={theme.colors.warning} symbol={settings.currency} />
          </View>
          <View style={{ marginTop: 10 }}>
            <StatusBadge status={loan.status === "settled" ? "settled" : summary.isOverdue ? "overdue" : "active"} />
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
          <Block label="Principal" amount={loan.principal} symbol={settings.currency} theme={theme} />
          <Block label="Expected Interest" amount={summary.expectedInterest} symbol={settings.currency} accent={theme.colors.accentGold} theme={theme} />
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          <Block label="Paid Interest" amount={summary.paidInterest} symbol={settings.currency} accent={theme.colors.primary} theme={theme} />
          <Block label="Pending Interest" amount={summary.pendingInterest} symbol={settings.currency} accent={theme.colors.warning} theme={theme} />
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          <Block label="Paid Capital" amount={summary.paidCapital} symbol={settings.currency} accent={theme.colors.primary} theme={theme} />
          <Block label="Pending Capital" amount={summary.pendingCapital} symbol={settings.currency} theme={theme} />
        </View>
        {summary.penalty > 0 ? (
          <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
            <Block label="Penalty Accrued" amount={summary.penalty} symbol={settings.currency} accent={theme.colors.danger} theme={theme} />
            <Block label="Penalty Pending" amount={summary.pendingPenalty} symbol={settings.currency} accent={theme.colors.danger} theme={theme} />
          </View>
        ) : null}

        <View style={{ marginTop: 16, gap: 12 }}>
          <PrimaryButton
            title="Collect Payment"
            icon="wallet"
            onPress={() => router.push(`/payment/new?loanId=${loan.id}`)}
            testID="collect-payment"
          />
          {loan.status === "active" ? (
            <PrimaryButton title="Mark as settled" icon="checkmark-circle" variant="secondary" onPress={markSettled} testID="mark-settled" />
          ) : null}
        </View>

        <Text style={[styles.sec, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
          Payment history ({ps.length})
        </Text>
        {ps.length === 0 ? (
          <Text style={{ color: theme.colors.textMuted, fontStyle: "italic", fontFamily: theme.fonts.body }}>
            No payments recorded yet
          </Text>
        ) : (
          ps.map((p) => (
            <View key={p.id} style={[styles.payRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }}>
                  {p.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 2, fontFamily: theme.fonts.body }}>
                  {new Date(p.date).toLocaleDateString()}
                  {p.note ? ` · ${p.note}` : ""}
                </Text>
              </View>
              <Currency amount={p.amount} size="sm" color={theme.colors.primary} symbol={settings.currency} />
            </View>
          ))
        )}

        {loan.agreementPhoto || loan.agreementNote ? (
          <>
            <Text style={[styles.sec, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
              Agreement
            </Text>
            {loan.agreementNote ? (
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, marginBottom: 12, lineHeight: 20 }}>
                {loan.agreementNote}
              </Text>
            ) : null}
            {loan.agreementPhoto ? (
              <Image
                source={{ uri: loan.agreementPhoto }}
                style={{ width: "100%", height: 240, borderRadius: 16, backgroundColor: theme.colors.surfaceElevated }}
                contentFit="cover"
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Block({ label, amount, symbol, accent, theme }: { label: string; amount: number; symbol?: string; accent?: string; theme: ReturnType<typeof useTheme> }) {
  return (
    <View style={[styles.kpi, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={{ color: theme.colors.textSecondary, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", fontFamily: theme.fonts.medium }}>
        {label}
      </Text>
      <View style={{ marginTop: 6 }}>
        <Currency amount={amount} size="md" symbol={symbol} color={accent ?? theme.colors.textPrimary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, borderRadius: 24, borderWidth: 1 },
  kpi: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 1 },
  sec: { fontSize: 16, marginTop: 24, marginBottom: 10 },
  payRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
});
