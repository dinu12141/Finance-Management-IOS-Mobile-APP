import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, Alert, StyleSheet } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { BorrowedPayment, BorrowedPaymentType } from "@/src/db/models";
import { summarizeBorrowed } from "@/src/services/borrowedInterest";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { Currency } from "@/src/components/Currency";
import { KpiCard } from "@/src/components/KpiCard";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function BorrowedDetail() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { borrowed, borrowedPayments, lenders, settings, refresh } = useApp();
  const record = borrowed.find((b) => b.id === id);
  const lender = record ? lenders.find((l) => l.id === record.lenderId) : null;

  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payType, setPayType] = useState<BorrowedPaymentType>("interest");
  const [payNote, setPayNote] = useState("");
  const [saving, setSaving] = useState(false);

  const payments = useMemo(
    () => borrowedPayments.filter((p) => p.borrowedId === id).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [borrowedPayments, id],
  );

  const summary = useMemo(
    () => (record ? summarizeBorrowed(record, payments) : null),
    [record, payments],
  );

  if (!record || !summary) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: "center", alignItems: "center" }}>
        <ScreenHeader title="Not Found" />
        <Text style={{ color: theme.colors.textMuted }}>Record not found</Text>
      </View>
    );
  }

  async function handlePay() {
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) {
      Alert.alert("Invalid", "Please enter a valid amount");
      return;
    }
    setSaving(true);
    const payment: BorrowedPayment = {
      id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
      borrowedId: record!.id,
      lenderId: record!.lenderId,
      amount: amt,
      type: payType,
      date: new Date().toISOString(),
      note: payNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await db.saveBorrowedPayment(payment);

    // Check if settled
    if (payType === "full_settlement") {
      await db.saveBorrowed({ ...record!, status: "settled" });
    }

    await refresh();
    setSaving(false);
    setShowPayForm(false);
    setPayAmount("");
    setPayNote("");
  }

  async function handleSettle() {
    Alert.alert("Settle", "Mark this borrowed record as fully settled?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Settle",
        style: "destructive",
        onPress: async () => {
          await db.saveBorrowed({ ...record!, status: "settled" });
          await refresh();
        },
      },
    ]);
  }

  async function deleteRecord() {
    Alert.alert("Delete borrowed money record?", "This will hide the record and its payments.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await db.softDeleteBorrowed(record!.id);
          await refresh();
          router.back();
        },
      },
    ]);
  }

  const payTypeOptions: { label: string; value: BorrowedPaymentType }[] = [
    { label: "Interest", value: "interest" },
    { label: "Capital", value: "capital" },
    { label: "Penalty", value: "penalty" },
    { label: "Full", value: "full_settlement" },
  ];

  function payTypeIcon(t: string) {
    switch (t) {
      case "interest": return "trending-up";
      case "capital": return "arrow-down-circle";
      case "penalty": return "alert-circle";
      case "full_settlement": return "checkmark-circle";
      default: return "cash";
    }
  }

  function payTypeColor(t: string) {
    switch (t) {
      case "interest": return theme.colors.warning;
      case "capital": return theme.colors.primary;
      case "penalty": return theme.colors.danger;
      case "full_settlement": return theme.colors.textMuted;
      default: return theme.colors.textSecondary;
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader
        title={lender?.name ?? "Borrowed Detail"}
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            {record.status !== "settled" ? (
              <Pressable onPress={handleSettle} hitSlop={10} testID="settle-btn">
                <Ionicons name="checkmark-done" size={24} color={theme.colors.primary} />
              </Pressable>
            ) : undefined}
            <Pressable onPress={() => router.push({ pathname: "/borrowed/new", params: { borrowedId: record.id } })} hitSlop={10} testID="edit-borrowed">
              <Ionicons name="create-outline" size={22} color={theme.colors.primary} />
            </Pressable>
            <Pressable onPress={deleteRecord} hitSlop={10} testID="delete-borrowed">
              <Ionicons name="trash-outline" size={22} color={theme.colors.danger} />
            </Pressable>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
        {/* Hero */}
        <View style={[styles.hero, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.medium, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8 }}>
            Total Outstanding
          </Text>
          <View style={{ marginTop: 6 }}>
            <Currency amount={summary.totalOutstanding} size="xl" color={summary.isOverdue ? theme.colors.danger : theme.colors.textPrimary} symbol={settings.currency} />
          </View>
          {summary.isOverdue && (
            <View style={[styles.overdueBadge, { backgroundColor: theme.colors.danger + "22" }]}>
              <Ionicons name="warning" size={14} color={theme.colors.danger} />
              <Text style={{ color: theme.colors.danger, fontFamily: theme.fonts.medium, fontSize: 12, marginLeft: 6 }}>
                OVERDUE — Due {record.dueDate ? new Date(record.dueDate).toLocaleDateString() : ""}
              </Text>
            </View>
          )}
          {record.status === "settled" && (
            <View style={[styles.overdueBadge, { backgroundColor: theme.colors.primary + "22", marginTop: 8 }]}>
              <Ionicons name="checkmark-circle" size={14} color={theme.colors.primary} />
              <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 12, marginLeft: 6 }}>
                SETTLED
              </Text>
            </View>
          )}
        </View>

        {/* KPI Grid */}
        <View style={{ gap: 12, marginTop: 16 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <KpiCard label="Borrowed" amount={record.amount} symbol={settings.currency} testID="bdet-principal" />
            <KpiCard label="Capital Paid" amount={summary.totalCapitalPaid} symbol={settings.currency} accent={theme.colors.primary} testID="bdet-cap-paid" />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <KpiCard label="Interest Payable" amount={summary.totalInterestPayable} symbol={settings.currency} accent={theme.colors.warning} testID="bdet-int-payable" />
            <KpiCard label="Interest Paid" amount={summary.totalInterestPaid} symbol={settings.currency} accent={theme.colors.accentGold} testID="bdet-int-paid" />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <KpiCard label="Pending Capital" amount={summary.pendingCapital} symbol={settings.currency} testID="bdet-pending-cap" />
            <KpiCard label="Pending Interest" amount={summary.pendingInterest} symbol={settings.currency} accent={theme.colors.danger} testID="bdet-pending-int" />
          </View>
        </View>

        {/* Details */}
        <View style={[styles.detailCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginTop: 16 }]}>
          <DetailRow label="Interest" value={record.interestEnabled ? `${record.interestRate}% ${record.interestType}` : "No Interest"} theme={theme} />
          <DetailRow label="Repayment" value={record.repaymentMethod.replace(/_/g, " ")} theme={theme} />
          <DetailRow label="Start Date" value={new Date(record.startDate).toLocaleDateString()} theme={theme} />
          {record.dueDate && <DetailRow label="Due Date" value={new Date(record.dueDate).toLocaleDateString()} theme={theme} />}
          {record.agreementNote && <DetailRow label="Agreement" value={record.agreementNote} theme={theme} />}
          <DetailRow label="Cycles Elapsed" value={String(summary.cyclesElapsed)} theme={theme} />
        </View>

        {/* Make Payment */}
        {record.status !== "settled" && (
          <View style={{ marginTop: 20 }}>
            {!showPayForm ? (
              <PrimaryButton title="Make a Payment" onPress={() => setShowPayForm(true)} testID="show-pay-form" />
            ) : (
              <View style={[styles.detailCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16, marginBottom: 12 }}>
                  Record Payment
                </Text>
                <View style={{ marginBottom: 12 }}>
                  <SegmentedControl<BorrowedPaymentType> options={payTypeOptions} value={payType} onChange={setPayType} testID="pay-type" />
                </View>
                <FormField label={`Amount (${settings.currency})`} value={payAmount} onChangeText={setPayAmount} placeholder="Enter amount" keyboardType="numeric" testID="pay-amount" />
                <FormField label="Note" value={payNote} onChangeText={setPayNote} placeholder="Optional note" testID="pay-note" />
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton title="Cancel" onPress={() => setShowPayForm(false)} variant="ghost" testID="cancel-pay" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton title="Pay" onPress={handlePay} disabled={saving} testID="confirm-pay" />
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Payment History */}
        <View style={{ marginTop: 24 }}>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18, marginBottom: 12 }}>
            Payment History
          </Text>
          {payments.length === 0 ? (
            <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 13 }}>No payments recorded yet.</Text>
          ) : (
            payments.map((p) => (
              <View
                key={p.id}
                style={[styles.paymentRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              >
                <View style={[styles.payIcon, { backgroundColor: payTypeColor(p.type) + "22" }]}>
                  <Ionicons name={payTypeIcon(p.type) as any} size={18} color={payTypeColor(p.type)} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 14, textTransform: "capitalize" }}>
                    {p.type.replace(/_/g, " ")}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11, marginTop: 2 }}>
                    {new Date(p.date).toLocaleDateString()}
                    {p.note ? ` • ${p.note}` : ""}
                  </Text>
                </View>
                <Currency amount={p.amount} size="md" color={theme.colors.textPrimary} symbol={settings.currency} />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function DetailRow({ label, value, theme }: { label: string; value: string; theme: any }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: theme.colors.border }}>
      <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13, textAlign: "right", flex: 1, marginLeft: 16 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, borderRadius: 24, borderWidth: 1 },
  overdueBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, marginTop: 12, alignSelf: "flex-start" },
  detailCard: { padding: 16, borderRadius: 18, borderWidth: 1 },
  paymentRow: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 8 },
  payIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
