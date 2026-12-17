import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Pressable, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { optimizePickedImage } from "@/src/utils/imageOptimizer";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { ExpensePaymentMethod, TransactionType } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";

const PAYMENT_TYPES: { key: string; label: string; txType: TransactionType; method: ExpensePaymentMethod }[] = [
  { key: "debit_card", label: "Debit Card", txType: "debit", method: "card" },
  { key: "credit_card", label: "Credit Card", txType: "credit", method: "card" },
  { key: "cash", label: "Cash", txType: "debit", method: "cash" },
  { key: "bank_transfer", label: "Bank Transfer", txType: "debit", method: "bank_transfer" },
  { key: "online", label: "Online Pay", txType: "debit", method: "bank_transfer" },
];

const CATEGORIES = ["General", "Office", "Transport", "Salary", "Utilities", "Bank Fee", "Marketing"];

export default function NewExpenseScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { accounts, settings, refresh } = useApp();

  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState("General");
  const [paymentTypeKey, setPaymentTypeKey] = useState("debit_card");
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>("card");
  const [transactionType, setTransactionType] = useState<TransactionType>("debit");
  const filteredAccounts = accounts.filter((a) => (transactionType === "credit" ? a.accountType === "credit" : a.accountType !== "credit"));
  const [accountId, setAccountId] = useState<string>(filteredAccounts[0]?.id || accounts[0]?.id || "");
  const [bankSlipPhoto, setBankSlipPhoto] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const currency = settings.currency || "₨";

  const pickBankSlip = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      const raw = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      setBankSlipPhoto(await optimizePickedImage(raw));
    }
  };

  const handleSave = async () => {
    const numAmt = parseFloat(amount);
    if (!numAmt || numAmt <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid expense price/amount.");
      return;
    }
    if (!reason.trim()) {
      Alert.alert("Required", "Please enter the reason for this expense.");
      return;
    }
    if (!accountId) {
      Alert.alert("Account Required", "Please register and select an account first.");
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await db.recordExpenseWithLedger({
        id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        accountId,
        amount: numAmt,
        reason: reason.trim(),
        category,
        paymentMethod,
        transactionType,
        bankSlipPhoto,
        expenseDate: now,
        notes: notes.trim() || undefined,
        createdAt: now,
      });
      await refresh();
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to save expense.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 40,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <BrandTopBar showBack accentColor="#F59E0B" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.expenses}
          icon="wallet-outline"
          title="Add Expense"
          subtitle="Deducts automatically from account."
        />
        {/* Payment Type (Debit Card / Credit Card / Cash / Bank / Online) */}
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          Payment Type *
        </Text>
        <View style={styles.chipRow}>
          {PAYMENT_TYPES.map((pt) => {
            const active = paymentTypeKey === pt.key;
            const color = pt.txType === "credit" ? "#F59E0B" : theme.colors.primary;
            return (
              <Pressable
                key={pt.key}
                onPress={() => {
                  setPaymentTypeKey(pt.key);
                  setTransactionType(pt.txType);
                  setPaymentMethod(pt.method);
                  const nextAcc = accounts.find((a) => (pt.txType === "credit" ? a.accountType === "credit" : a.accountType !== "credit"));
                  setAccountId(nextAcc?.id || "");
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? color : theme.colors.surface,
                    borderColor: active ? color : theme.colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? "#FFFFFF" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                  {pt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <FormField
          label={`Price / Amount (${currency}) *`}
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <FormField
          label="Reason *"
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. Office internet bill, Fuel, Printing"
        />

        {/* Account Selector (Filtered by Credit vs Debit/Bank/Cash) */}
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          {transactionType === "credit" ? "Credit Card Account *" : "Debit / Bank / Cash Account *"}
        </Text>
        {filteredAccounts.length === 0 ? (
          <Pressable
            onPress={() => router.push("/accounts/new")}
            style={[styles.emptyAccBtn, { borderColor: theme.colors.primary, backgroundColor: theme.colors.surface }]}
          >
            <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
            <Text style={{ color: theme.colors.primary, marginLeft: 8, fontFamily: theme.fonts.headingSemi }}>
              {transactionType === "credit" ? "No Credit Card — Tap to Register" : "No Accounts Yet — Tap to Register"}
            </Text>
          </Pressable>
        ) : (
          <View style={{ gap: 8, marginBottom: 16 }}>
            {filteredAccounts.map((acc) => {
              const selected = accountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(acc.id)}
                  style={[
                    styles.accOption,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: selected ? theme.colors.primary : theme.colors.border,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 14 }}>
                      {acc.name}
                    </Text>
                    <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12 }}>
                      {acc.accountType.toUpperCase()} • Bal: {currency} {acc.currentBalance.toLocaleString()}
                    </Text>
                  </View>
                  {selected && <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Optional Bank Slip */}
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          Bank Slip / Receipt (Optional)
        </Text>
        <Pressable
          onPress={pickBankSlip}
          style={[styles.uploadBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
        >
          {bankSlipPhoto ? (
            <Image source={{ uri: bankSlipPhoto }} style={styles.slipPreview} />
          ) : (
            <View style={{ alignItems: "center" }}>
              <Ionicons name="cloud-upload-outline" size={28} color={theme.colors.textMuted} />
              <Text style={{ color: theme.colors.textSecondary, marginTop: 6, fontFamily: theme.fonts.body }}>
                Tap to attach Bank Slip or Receipt
              </Text>
            </View>
          )}
        </Pressable>

        <FormField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional extra details"
          multiline
        />

        <View style={{ marginTop: 12 }}>
          <PrimaryButton title={saving ? "Saving..." : "Save Expense"} onPress={handleSave} disabled={saving} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, marginBottom: 8 },
  toggleRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  toggleBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1 },
  accOption: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12 },
  emptyAccBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    marginBottom: 16,
  },
  uploadBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  slipPreview: { width: "100%", height: 160, borderRadius: 10, resizeMode: "cover" },
});
