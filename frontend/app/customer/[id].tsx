import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Pressable } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { Avatar } from "@/src/components/Avatar";
import { Currency } from "@/src/components/Currency";
import { StatusBadge } from "@/src/components/StatusBadge";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { summarizeLoan } from "@/src/services/interest";

export default function CustomerDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customers, loans, payments, settings, refresh } = useApp();

  const customer = customers.find((c) => c.id === id);
  const cLoans = useMemo(() => loans.filter((l) => l.customerId === id), [loans, id]);
  const cPayments = useMemo(() => payments.filter((p) => p.customerId === id), [payments, id]);

  const totals = useMemo(() => {
    let totalBorrowed = 0;
    let totalPaid = 0;
    let pendingInterest = 0;
    let pendingCapital = 0;
    for (const l of cLoans) {
      const ps = payments.filter((p) => p.loanId === l.id);
      const s = summarizeLoan(l, ps);
      totalBorrowed += l.principal;
      totalPaid += s.totalPaid;
      if (l.status === "active") {
        pendingInterest += s.pendingInterest;
        pendingCapital += s.pendingCapital;
      }
    }
    return { totalBorrowed, totalPaid, pendingInterest, pendingCapital };
  }, [cLoans, payments]);

  if (!customer) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <ScreenHeader title="Not found" onBack={() => router.back()} />
      </View>
    );
  }

  async function softDelete() {
    Alert.alert("Delete customer?", "This will hide the customer and their history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await db.softDeleteCustomer(customer!.id);
          await refresh();
          router.back();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader
        title={customer.name}
        subtitle={customer.phone}
        onBack={() => router.back()}
        right={
          <Pressable onPress={softDelete} testID="delete-customer" hitSlop={10}>
            <Ionicons name="trash-outline" size={22} color={theme.colors.danger} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {/* Profile header */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Avatar name={customer.name} photo={customer.photo} size={64} />
            <View style={{ marginLeft: 14, flex: 1 }}>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18 }}>
                {customer.name}
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, marginTop: 2 }}>
                {customer.phone}
              </Text>
              {customer.nic ? (
                <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                  NIC: {customer.nic}
                </Text>
              ) : null}
            </View>
            <StatusBadge status={customer.status} />
          </View>
          {customer.address ? (
            <InfoLine icon="location-outline" text={customer.address} theme={theme} />
          ) : null}
          {customer.emergencyContact ? (
            <InfoLine icon="call-outline" text={customer.emergencyContact} theme={theme} />
          ) : null}
          {customer.notes ? (
            <InfoLine icon="document-text-outline" text={customer.notes} theme={theme} />
          ) : null}
        </View>

        {/* Totals */}
        <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
          <KpiBlock label="Total Borrowed" amount={totals.totalBorrowed} symbol={settings.currency} theme={theme} />
          <KpiBlock label="Total Paid" amount={totals.totalPaid} symbol={settings.currency} theme={theme} />
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          <KpiBlock label="Pending Interest" amount={totals.pendingInterest} symbol={settings.currency} accent={theme.colors.warning} theme={theme} />
          <KpiBlock label="Pending Capital" amount={totals.pendingCapital} symbol={settings.currency} theme={theme} />
        </View>

        {/* Loans */}
        <Text style={[styles.sec, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>Loans</Text>
        {cLoans.length === 0 ? (
          <Text style={{ color: theme.colors.textMuted, fontStyle: "italic", fontFamily: theme.fonts.body, marginBottom: 12 }}>
            No loans yet
          </Text>
        ) : (
          cLoans.map((l) => {
            const ps = payments.filter((p) => p.loanId === l.id);
            const s = summarizeLoan(l, ps);
            return (
              <Pressable
                key={l.id}
                onPress={() => router.push(`/loan/${l.id}`)}
                testID={`loan-row-${l.id}`}
                style={({ pressed }) => [
                  styles.loanRow,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    transform: [{ scale: pressed ? 0.99 : 1 }],
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Currency amount={l.principal} size="md" symbol={settings.currency} color={theme.colors.textPrimary} />
                  <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 4, fontFamily: theme.fonts.body }}>
                    {l.interestRate}% {l.interestType} · started {new Date(l.startDate).toLocaleDateString()}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Currency amount={s.totalOutstanding} size="sm" symbol={settings.currency} color={theme.colors.warning} />
                  <View style={{ marginTop: 4 }}>
                    <StatusBadge status={l.status === "settled" ? "settled" : s.isOverdue ? "overdue" : "active"} />
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
        <PrimaryButton
          title="Add Loan"
          icon="add"
          onPress={() => router.push(`/loan/new?customerId=${customer.id}`)}
          variant="secondary"
          style={{ marginTop: 8 }}
          testID="add-loan-for-customer"
        />

        {/* Payment history */}
        <Text style={[styles.sec, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>Payment history</Text>
        {cPayments.length === 0 ? (
          <Text style={{ color: theme.colors.textMuted, fontStyle: "italic", fontFamily: theme.fonts.body }}>
            No payments yet
          </Text>
        ) : (
          cPayments
            .sort((a, b) => (a.date < b.date ? 1 : -1))
            .map((p) => (
              <View
                key={p.id}
                style={[
                  styles.payRow,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }}>
                    {p.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 2, fontFamily: theme.fonts.body }}>
                    {new Date(p.date).toLocaleDateString()}
                  </Text>
                </View>
                <Currency amount={p.amount} size="sm" color={theme.colors.primary} symbol={settings.currency} />
              </View>
            ))
        )}
      </ScrollView>
    </View>
  );
}

function InfoLine({ icon, text, theme }: { icon: any; text: string; theme: ReturnType<typeof useTheme> }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 12 }}>
      <Ionicons name={icon} size={16} color={theme.colors.textMuted} style={{ marginTop: 2 }} />
      <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, marginLeft: 8, flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

function KpiBlock({ label, amount, symbol, accent, theme }: { label: string; amount: number; symbol?: string; accent?: string; theme: ReturnType<typeof useTheme> }) {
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
  card: { padding: 16, borderRadius: 20, borderWidth: 1 },
  sec: { fontSize: 16, marginTop: 24, marginBottom: 10 },
  loanRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  payRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  kpi: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 1 },
});
