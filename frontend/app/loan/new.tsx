import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert, Pressable } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { optimizePickedImage } from "@/src/utils/imageOptimizer";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { InterestType, Loan, RepaymentMethod } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { CustomerSelector } from "@/src/components/CustomerSelector";
import { buildLoanNumbers } from "@/src/services/agreementDispatch";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export default function NewLoan() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ customerId?: string; loanId?: string }>();
  const { loans, customers, accounts, refresh, settings } = useApp();

  const existingLoan = params.loanId ? loans.find((l) => l.id === params.loanId) : undefined;

  const [customerId, setCustomerId] = useState<string | undefined>(existingLoan ? existingLoan.customerId : params.customerId);
  const [disbursementAccountId, setDisbursementAccountId] = useState<string>(existingLoan?.disbursementAccountId ?? (accounts[0]?.id ?? ""));
  const [principal, setPrincipal] = useState(existingLoan ? String(existingLoan.principal) : "");
  const [rate, setRate] = useState(existingLoan ? String(existingLoan.interestRate) : String(settings.defaultInterestRate ?? 10));
  const [interestType, setInterestType] = useState<InterestType>(existingLoan ? existingLoan.interestType : (settings.defaultInterestType ?? "monthly"));
  const [customDays, setCustomDays] = useState(existingLoan ? String(existingLoan.customDays ?? 15) : String(settings.defaultCustomDays ?? 15));
  const [repay, setRepay] = useState<RepaymentMethod>(existingLoan ? existingLoan.repaymentMethod : "interest_only");
  const [duration, setDuration] = useState(existingLoan ? String(existingLoan.durationDays ?? "") : "90");
  const [graceDays, setGraceDays] = useState(existingLoan ? String(existingLoan.graceDays ?? "") : "3");
  const [penaltyRate, setPenaltyRate] = useState(existingLoan ? String(existingLoan.penaltyRate ?? "") : "2");
  const [agreementNote, setAgreementNote] = useState(existingLoan ? (existingLoan.agreementNote ?? "") : "");
  const [agreementPhoto, setAgreementPhoto] = useState<string | undefined>(existingLoan ? existingLoan.agreementPhoto : undefined);
  const [startDate, setStartDate] = useState(existingLoan ? existingLoan.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10));


  async function pickAgreementPhoto() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== "web") {
        Alert.alert("Permission denied", "Allow photo access to attach an agreement image.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
        base64: false,
      });
      if (!res.canceled && res.assets?.[0]) {
        setAgreementPhoto(await optimizePickedImage(res.assets[0].uri));
      }
    } catch {
      // No-op on web if picker not available
    }
  }

  async function save() {
    if (!customerId) {
      Alert.alert("Select customer", "Please choose a customer for this loan.");
      return;
    }
    const p = parseFloat(principal);
    if (!p || p <= 0) {
      Alert.alert("Invalid amount", "Enter a valid loan amount");
      return;
    }
    const start = new Date(startDate);
    if (isNaN(+start)) {
      Alert.alert("Invalid date", "Please enter YYYY-MM-DD");
      return;
    }
    const dur = parseInt(duration, 10) || 90;
    const due = new Date(start);
    due.setDate(due.getDate() + dur);
    const refs = buildLoanNumbers(loans.length);
    const loan: Loan = {
      id: existingLoan ? existingLoan.id : `loan-${uid()}`,
      customerId,
      disbursementAccountId: disbursementAccountId || undefined,
      loanNo: existingLoan?.loanNo ?? refs.loanNo,
      agreementNo: existingLoan?.agreementNo ?? refs.agreementNo,
      invoiceNo: existingLoan?.invoiceNo ?? refs.invoiceNo,
      agreementStatus: existingLoan?.agreementStatus ?? "draft",
      principal: p,
      startDate: start.toISOString(),
      interestRate: parseFloat(rate) || 0,
      interestType,
      customDays: interestType === "custom" ? parseInt(customDays, 10) || 15 : undefined,
      repaymentMethod: repay,
      durationDays: dur,
      dueDate: due.toISOString(),
      graceDays: parseInt(graceDays, 10) || 0,
      penaltyRate: parseFloat(penaltyRate) || 0,
      agreementNote: agreementNote.trim() || undefined,
      agreementPhoto,
      status: existingLoan ? existingLoan.status : "active",
      createdAt: existingLoan ? existingLoan.createdAt : new Date().toISOString(),
    };
    await db.saveLoan(loan);
    if (!existingLoan && disbursementAccountId) {
      await db.creditAccountInflow({
        accountId: disbursementAccountId,
        amount: -p,
        referenceType: "loan_disbursement",
        referenceId: loan.id,
        description: `Loan disbursed: ${loan.loanNo}`,
      });
    }
    await refresh();
    router.replace(`/loan/${loan.id}`);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <BrandTopBar showBack accentColor="#0D9488" subtitle="Loans & Customer Finance" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.newLoan}
          icon="document-text-outline"
          title={existingLoan ? "Edit Loan" : "New Loan"}
          subtitle="Create a loan, set interest and repayment details."
        />
        <CustomerSelector
          customers={customers}
          selectedId={customerId}
          onSelect={setCustomerId}
        />

        {!existingLoan && accounts.length > 0 && (
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.label}>Disbursement Account (Deducts Principal)</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {accounts.map((acc) => {
                const sel = disbursementAccountId === acc.id;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setDisbursementAccountId(sel ? "" : acc.id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      borderWidth: 1,
                      backgroundColor: sel ? theme.colors.primary : theme.colors.surface,
                      borderColor: sel ? theme.colors.primary : theme.colors.border,
                    }}
                  >
                    <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                      {acc.name} ({settings.currency} {acc.currentBalance.toLocaleString()})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <FormField label="Loan amount" value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" placeholder="0.00" testID="loan-principal" />
        <FormField label="Start date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} testID="loan-start" />
        <FormField label="Interest rate (%)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" hint={`Per ${interestType === "custom" ? `${customDays || 0} days` : interestType.replace(/ly$/, " period")}`} testID="loan-rate" />

        <Text style={styles.label}>Interest cycle</Text>
        <SegmentedControl<InterestType>
          value={interestType}
          onChange={setInterestType}
          testID="loan-cycle"
          options={[
            { value: "daily", label: "Daily" },
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
            { value: "custom", label: "Custom" },
          ]}
        />
        {interestType === "custom" ? (
          <FormField label="Cycle days" value={customDays} onChangeText={setCustomDays} keyboardType="number-pad" testID="loan-customdays" />
        ) : null}

        <Text style={styles.label}>Repayment method</Text>
        <SegmentedControl<RepaymentMethod>
          value={repay}
          onChange={setRepay}
          testID="loan-repay"
          options={[
            { value: "interest_only", label: "Interest only" },
            { value: "interest_plus_capital", label: "Interest + Capital" },
            { value: "full_settlement", label: "Full settlement" },
          ]}
        />

        <FormField label="Duration (days)" value={duration} onChangeText={setDuration} keyboardType="number-pad" testID="loan-duration" />
        <FormField label="Grace days" value={graceDays} onChangeText={setGraceDays} keyboardType="number-pad" testID="loan-grace" />
        <FormField label="Penalty rate (% per cycle)" value={penaltyRate} onChangeText={setPenaltyRate} keyboardType="decimal-pad" testID="loan-penalty" />
        <FormField label="Agreement note" value={agreementNote} onChangeText={setAgreementNote} multiline numberOfLines={3} testID="loan-agreement" />

        <Text style={styles.label}>Agreement photo (optional)</Text>
        <Pressable
          onPress={pickAgreementPhoto}
          testID="loan-pick-agreement"
          style={({ pressed }) => [
            styles.agreementBox,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
        >
          {agreementPhoto ? (
            <Image source={{ uri: agreementPhoto }} style={{ width: "100%", height: 160, borderRadius: 12 }} contentFit="cover" />
          ) : (
            <View style={{ alignItems: "center", paddingVertical: 24 }}>
              <Ionicons name="document-attach-outline" size={28} color={theme.colors.textMuted} />
              <Text style={{ color: theme.colors.textMuted, marginTop: 8, fontFamily: theme.fonts.body, fontSize: 13 }}>
                Tap to attach agreement / promissory note photo
              </Text>
            </View>
          )}
        </Pressable>

        <PrimaryButton title={existingLoan ? "Save changes" : "Create loan"} icon="checkmark" onPress={save} testID="save-loan" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: {
    color: "#94A3B8",
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 8,
    fontFamily: "PlusJakartaSans_500Medium",
  },
  agreementBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 8,
    marginBottom: 16,
  },
});
