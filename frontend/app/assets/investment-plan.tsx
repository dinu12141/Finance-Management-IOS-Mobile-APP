import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { InvestmentFrequency, InvestmentPlan, InvestmentScheduleItem } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";

const FREQUENCIES: { value: InvestmentFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom" },
];

export default function AssetInvestmentPlanScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { assetId } = useLocalSearchParams<{ assetId: string }>();
  const { assets, accounts, settings, refresh } = useApp();

  const asset = assets.find((a) => a.id === assetId);
  const currency = settings.currency || "₨";

  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [schedules, setSchedules] = useState<InvestmentScheduleItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || "");

  // New plan builder
  const [planName, setPlanName] = useState(asset ? `${asset.name} Plan` : "Investment Plan");
  const [frequency, setFrequency] = useState<InvestmentFrequency>("monthly");
  const [customDays, setCustomDays] = useState("30");
  const [firstInstallment, setFirstInstallment] = useState("");
  const [subsequentInstallment, setSubsequentInstallment] = useState("");
  const [totalCount, setTotalCount] = useState("12");
  const [previewItems, setPreviewItems] = useState<{ no: number; dueDate: string; amount: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!assetId) return;
    const [p, s] = await Promise.all([
      db.listInvestmentPlans(assetId),
      db.listInvestmentSchedules(),
    ]);
    setPlans(p);
    setSchedules(s);
  };

  useEffect(() => {
    loadData();
  }, [assetId]);

  const generatePreview = () => {
    const count = Math.max(1, Math.min(120, parseInt(totalCount, 10) || 1));
    const firstAmt = parseFloat(firstInstallment) || 0;
    const nextAmt = parseFloat(subsequentInstallment || firstInstallment) || 0;
    if (firstAmt <= 0) {
      Alert.alert("Amount Required", "Enter the Month 1 / Initial installment amount.");
      return;
    }

    const start = new Date();
    const list: { no: number; dueDate: string; amount: string }[] = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(start);
      if (frequency === "daily") d.setDate(d.getDate() + i);
      else if (frequency === "weekly") d.setDate(d.getDate() + i * 7);
      else if (frequency === "monthly") d.setMonth(d.getMonth() + i);
      else if (frequency === "quarterly") d.setMonth(d.getMonth() + i * 3);
      else if (frequency === "yearly") d.setFullYear(d.getFullYear() + i);
      else d.setDate(d.getDate() + i * (parseInt(customDays, 10) || 30));

      list.push({
        no: i + 1,
        dueDate: d.toISOString().slice(0, 10),
        amount: String(i === 0 ? firstAmt : nextAmt),
      });
    }
    setPreviewItems(list);
  };

  const handleSavePlan = async () => {
    if (!assetId) return;
    if (previewItems.length === 0) {
      Alert.alert("Generate Schedule", "Tap 'Generate Schedule Preview' first.");
      return;
    }
    setSaving(true);
    try {
      const planId = `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const totalTarget = previewItems.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
      await db.saveInvestmentPlanWithSchedule(
        {
          id: planId,
          assetId,
          planName: planName.trim() || "Investment Plan",
          frequency,
          customIntervalDays: frequency === "custom" ? parseInt(customDays, 10) || 30 : undefined,
          totalTargetAmount: totalTarget,
          startDate: new Date().toISOString().slice(0, 10),
          createdAt: new Date().toISOString(),
        },
        previewItems.map((it) => ({
          id: `sch_${planId}_${it.no}`,
          planId,
          installmentNo: it.no,
          dueDate: it.dueDate,
          amount: parseFloat(it.amount) || 0,
          status: "pending",
          createdAt: new Date().toISOString(),
        })),
      );
      setPreviewItems([]);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handlePayInstallment = async (itemId: string) => {
    await db.payInvestmentInstallment(itemId, selectedAccountId || undefined);
    await refresh();
    await loadData();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader title="Investment Plan" subtitle={asset?.name || "Variable Schedule"} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}>
        {/* Existing Plans */}
        {plans.map((p) => {
          const items = schedules.filter((s) => s.planId === p.id);
          return (
            <View
              key={p.id}
              style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginBottom: 18 }]}
            >
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 16 }}>
                {p.planName}
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                Frequency: {p.frequency.toUpperCase()} • Target: {currency} {(p.totalTargetAmount || 0).toLocaleString()}
              </Text>
              <View style={{ marginTop: 12, gap: 8 }}>
                {items.map((it) => {
                  const paid = it.status === "paid";
                  return (
                    <View
                      key={it.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        padding: 10,
                        borderRadius: 10,
                        backgroundColor: theme.colors.background,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                          #{it.installmentNo} • {it.dueDate}
                        </Text>
                        <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.mono, fontSize: 12 }}>
                          {currency} {it.amount.toLocaleString()}
                        </Text>
                      </View>
                      {paid ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} />
                          <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 12 }}>Paid</Text>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => handlePayInstallment(it.id)}
                          style={{ backgroundColor: theme.colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                        >
                          <Text style={{ color: "#fff", fontFamily: theme.fonts.headingSemi, fontSize: 12 }}>Pay Now</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}

        {/* Create New Variable / Step-Down Plan */}
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 16, marginBottom: 10 }}>
          Create New Investment Schedule
        </Text>
        <FormField label="Plan Name" value={planName} onChangeText={setPlanName} />

        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
          Payment Frequency
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {FREQUENCIES.map((f) => {
            const active = frequency === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFrequency(f.value)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 10,
                  borderWidth: 1,
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                }}
              >
                <Text style={{ color: active ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {frequency === "custom" && (
          <FormField label="Custom Interval (Days)" value={customDays} onChangeText={setCustomDays} keyboardType="numeric" />
        )}

        <FormField
          label={`Month 1 / Initial Payment (${currency}) *`}
          value={firstInstallment}
          onChangeText={setFirstInstallment}
          keyboardType="decimal-pad"
          placeholder="e.g. 500000 (big initial payment)"
        />
        <FormField
          label={`Month 2+ Regular Payment (${currency})`}
          value={subsequentInstallment}
          onChangeText={setSubsequentInstallment}
          keyboardType="decimal-pad"
          placeholder="e.g. 50000 (smaller ongoing payment)"
        />
        <FormField label="Total Installments" value={totalCount} onChangeText={setTotalCount} keyboardType="numeric" />

        <PrimaryButton title="Generate Schedule Preview" variant="secondary" onPress={generatePreview} />

        {previewItems.length > 0 && (
          <View style={{ marginTop: 16, gap: 8 }}>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
              Edit individual amounts below if needed:
            </Text>
            {previewItems.map((it, idx) => (
              <View
                key={it.no}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: theme.colors.surface,
                  padding: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                  #{it.no} ({it.dueDate})
                </Text>
                <TextInput
                  value={it.amount}
                  onChangeText={(val) => {
                    const next = [...previewItems];
                    next[idx].amount = val;
                    setPreviewItems(next);
                  }}
                  keyboardType="decimal-pad"
                  style={{
                    width: 110,
                    textAlign: "right",
                    color: theme.colors.textPrimary,
                    fontFamily: theme.fonts.mono,
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.borderStrong,
                    paddingVertical: 4,
                  }}
                />
              </View>
            ))}
            <View style={{ marginTop: 8 }}>
              <PrimaryButton title={saving ? "Saving..." : "Save Investment Plan"} onPress={handleSavePlan} disabled={saving} />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
});
