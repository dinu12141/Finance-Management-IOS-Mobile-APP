import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { AccountType } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "debit", label: "Debit Card" },
  { value: "credit", label: "Credit Card" },
  { value: "cash", label: "Cash" },
];

export default function NewAccountScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { refresh, settings } = useApp();

  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("bank");
  const [bankName, setBankName] = useState("");
  const [last4, setLast4] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Required", "Please enter an account name.");
      return;
    }
    const openBal = parseFloat(openingBalance || "0");
    if (Number.isNaN(openBal)) {
      Alert.alert("Invalid Amount", "Opening balance must be a valid number.");
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await db.saveAccount({
        id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: name.trim(),
        accountType,
        bankName: bankName.trim() || undefined,
        accountNumberLast4: last4.trim().slice(-4) || undefined,
        openingBalance: openBal,
        currentBalance: openBal,
        creditLimit: accountType === "credit" && creditLimit ? parseFloat(creditLimit) : undefined,
        currencyCode: settings.currencyCode || "LKR",
        isActive: true,
        notes: notes.trim() || undefined,
        createdAt: now,
      });
      await refresh();
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to register account.");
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
        <BrandTopBar showBack accentColor="#2563EB" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.accounts}
          icon="card-outline"
          title="Register Account"
          subtitle="Add a bank, card or cash account to LendBook and start tracking your money."
        />
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          Account Type *
        </Text>
        <View style={styles.chipRow}>
          {ACCOUNT_TYPES.map((t) => {
            const active = accountType === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setAccountType(t.value)}
                style={[
                  styles.chip,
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
                  }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <FormField
          label="Account Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Commercial Bank Savings / Visa Credit"
        />

        {accountType !== "cash" && (
          <>
            <FormField
              label="Bank / Issuer Name"
              value={bankName}
              onChangeText={setBankName}
              placeholder="e.g. Sampath Bank, HNB, BOC"
            />
            <FormField
              label="Account / Card Last 4 Digits"
              value={last4}
              onChangeText={setLast4}
              placeholder="e.g. 4821"
              keyboardType="numeric"
              maxLength={4}
            />
          </>
        )}

        <FormField
          label="Opening Balance *"
          value={openingBalance}
          onChangeText={setOpeningBalance}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        {accountType === "credit" && (
          <FormField
            label="Credit Limit (Optional)"
            value={creditLimit}
            onChangeText={setCreditLimit}
            placeholder="e.g. 250000"
            keyboardType="decimal-pad"
          />
        )}

        <FormField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional notes"
          multiline
        />

        <View style={{ marginTop: 12 }}>
          <PrimaryButton title={saving ? "Saving..." : "Register Account"} onPress={handleSave} disabled={saving} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, marginBottom: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
});
