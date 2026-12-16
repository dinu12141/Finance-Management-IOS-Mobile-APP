import React, { useState } from "react";
import { View, Text, ScrollView, Alert, KeyboardAvoidingView, Platform, Switch, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { BorrowedMoney, BorrowedInterestType, BorrowedRepaymentMethod } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { LenderSelector } from "@/src/components/LenderSelector";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

export default function AddBorrowed() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ borrowedId?: string }>();
  const { lenders, borrowed, accounts, refresh, settings } = useApp();

  const existingRecord = params.borrowedId ? borrowed.find((b) => b.id === params.borrowedId) : undefined;

  const [lenderId, setLenderId] = useState(existingRecord ? existingRecord.lenderId : (lenders[0]?.id ?? ""));
  const [receivingAccountId, setReceivingAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [amount, setAmount] = useState(existingRecord ? String(existingRecord.amount) : "");
  const [interestEnabled, setInterestEnabled] = useState(existingRecord ? existingRecord.interestEnabled : true);
  const [interestRate, setInterestRate] = useState(existingRecord ? String(existingRecord.interestRate) : "5");
  const [interestType, setInterestType] = useState<BorrowedInterestType>(existingRecord ? existingRecord.interestType : "monthly");
  const [customDays, setCustomDays] = useState(existingRecord ? String(existingRecord.customDays ?? 15) : "15");
  const [repaymentMethod, setRepaymentMethod] = useState<BorrowedRepaymentMethod>(existingRecord ? existingRecord.repaymentMethod : "interest_only");
  const [agreementNote, setAgreementNote] = useState(existingRecord ? (existingRecord.agreementNote ?? "") : "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!lenderId) {
      Alert.alert("Required", "Please add a lender first.");
      return;
    }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert("Required", "Please enter a valid amount.");
      return;
    }

    setSaving(true);
    const record: BorrowedMoney = {
      id: existingRecord ? existingRecord.id : Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
      lenderId,
      amount: amt,
      startDate: existingRecord ? existingRecord.startDate : new Date().toISOString(),
      interestEnabled,
      interestRate: interestEnabled ? parseFloat(interestRate) || 0 : 0,
      interestType: interestEnabled ? interestType : "no_interest",
      customDays: interestType === "custom" ? parseInt(customDays) || 15 : undefined,
      repaymentMethod,
      dueDate: existingRecord ? existingRecord.dueDate : undefined,
      reminderDate: existingRecord ? existingRecord.reminderDate : undefined,
      agreementNote: agreementNote.trim() || undefined,
      status: existingRecord ? existingRecord.status : "active",
      createdAt: existingRecord ? existingRecord.createdAt : new Date().toISOString(),
    };
    await db.saveBorrowed(record);
    if (!existingRecord && receivingAccountId) {
      await db.creditAccountInflow({
        accountId: receivingAccountId,
        amount: amt,
        referenceType: "borrowed_inflow",
        referenceId: record.id,
        description: `Borrowed capital from lender`,
      });
    }
    await refresh();
    setSaving(false);
    router.back();
  }

  const interestTypeOptions: { label: string; value: Exclude<BorrowedInterestType, "no_interest"> }[] = [
    { label: "Daily", value: "daily" },
    { label: "Weekly", value: "weekly" },
    { label: "Monthly", value: "monthly" },
    { label: "Custom", value: "custom" },
  ];

  const repaymentOptions: { label: string; value: BorrowedRepaymentMethod }[] = [
    { label: "Interest Only", value: "interest_only" },
    { label: "Capital", value: "capital_repayment" },
    { label: "Int.+Cap.", value: "interest_plus_capital" },
    { label: "Full", value: "full_settlement" },
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100 }}>
        <BrandTopBar showBack accentColor="#F97316" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.newBorrowed}
          icon="cash-outline"
          title={existingRecord ? "Edit Borrowed Money" : "Add Borrowed Money"}
          subtitle="Record money you've borrowed from a lender"
        />

        {/* Lender Card */}
        <View style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 12 }}>
          <LenderSelector
            lenders={lenders}
            selectedId={lenderId}
            onSelect={(id) => setLenderId(id ?? "")}
          />
        </View>

        {/* Amount & Deposit Card */}
        <View style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 12 }}>
          <FormField label={`Borrowed Amount (${settings.currency}) *`} value={amount} onChangeText={setAmount} placeholder="e.g. 100000" keyboardType="numeric" testID="borrowed-amount" />

          {!existingRecord && accounts.length > 0 && (
            <View style={{ marginTop: 4 }}>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
                Deposit Into Account (Optional)
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {accounts.map((acc) => {
                  const sel = receivingAccountId === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setReceivingAccountId(sel ? "" : acc.id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 10,
                        borderWidth: 1,
                        backgroundColor: sel ? "#7C3AED" : theme.colors.surface,
                        borderColor: sel ? "#7C3AED" : theme.colors.border,
                      }}
                    >
                      <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* Interest Toggle */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16, backgroundColor: theme.colors.surface, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border }}>
          <View>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 14 }}>Interest Enabled</Text>
            <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11, marginTop: 2 }}>
              {interestEnabled ? "Interest will be calculated" : "No interest charged"}
            </Text>
          </View>
          <Switch
            value={interestEnabled}
            onValueChange={setInterestEnabled}
            trackColor={{ false: theme.colors.border, true: theme.colors.primary + "66" }}
            thumbColor={interestEnabled ? theme.colors.primary : theme.colors.textMuted}
            testID="interest-toggle"
          />
        </View>

        {interestEnabled && (
          <>
            <FormField label="Interest Rate (%)" value={interestRate} onChangeText={setInterestRate} placeholder="e.g. 5" keyboardType="numeric" testID="borrowed-rate" />

            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
                Interest Cycle
              </Text>
              <SegmentedControl<Exclude<BorrowedInterestType, "no_interest">>
                options={interestTypeOptions}
                value={interestType === "no_interest" ? "monthly" : interestType}
                onChange={setInterestType}
                testID="borrowed-interest-type"
              />
            </View>

            {interestType === "custom" && (
              <FormField label="Custom Days" value={customDays} onChangeText={setCustomDays} placeholder="e.g. 15" keyboardType="numeric" testID="borrowed-custom-days" />
            )}
          </>
        )}

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
            Repayment Method
          </Text>
          <SegmentedControl<BorrowedRepaymentMethod>
            options={repaymentOptions}
            value={repaymentMethod}
            onChange={setRepaymentMethod}
            testID="borrowed-repayment"
          />
        </View>

        <FormField label="Agreement / Notes" value={agreementNote} onChangeText={setAgreementNote} placeholder="Describe the agreement" multiline testID="borrowed-note" />

        <Pressable onPress={handleSave} disabled={saving} testID="save-borrowed" style={{ borderRadius: 16, overflow: "hidden", marginTop: 4 }}>
          <LinearGradient
            colors={SCREEN_GRADIENTS.newBorrowed}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            <Ionicons name="save-outline" size={18} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>
              {existingRecord ? "Save Changes" : "Save Borrowed Record"}
            </Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
