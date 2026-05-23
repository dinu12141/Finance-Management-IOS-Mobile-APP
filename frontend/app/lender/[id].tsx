import React, { useState } from "react";
import { View, Text, ScrollView, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { Lender } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LenderForm() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lenders, refresh } = useApp();
  const existing = id && id !== "new" ? lenders.find((l) => l.id === id) : null;

  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [nic, setNic] = useState(existing?.nic ?? "");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [relationship, setRelationship] = useState<Lender["relationshipType"]>(existing?.relationshipType ?? "friend");
  const [risk, setRisk] = useState<Lender["riskLevel"]>(existing?.riskLevel ?? "low");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert("Required", "Please enter the lender name.");
      return;
    }
    setSaving(true);
    const lender: Lender = {
      id: existing?.id ?? Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
      name: name.trim(),
      phone: phone.trim(),
      nic: nic.trim() || undefined,
      address: address.trim() || undefined,
      notes: notes.trim() || undefined,
      relationshipType: relationship,
      riskLevel: risk,
      status: existing?.status ?? "active",
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await db.saveLender(lender);
    await refresh();
    setSaving(false);
    router.back();
  }

  const relationshipOptions: { label: string; value: Lender["relationshipType"] }[] = [
    { label: "Friend", value: "friend" },
    { label: "Bank", value: "bank" },
    { label: "Family", value: "family" },
    { label: "Other", value: "other" },
  ];

  const riskOptions: { label: string; value: Lender["riskLevel"] }[] = [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title={existing ? "Edit Lender" : "Add Lender"} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
        <FormField label="Full Name *" value={name} onChangeText={setName} placeholder="Enter lender name" testID="lender-name" />
        <FormField label="Phone Number" value={phone} onChangeText={setPhone} placeholder="+94 XX XXX XXXX" keyboardType="phone-pad" testID="lender-phone" />
        <FormField label="NIC / ID Number" value={nic} onChangeText={setNic} placeholder="e.g. 912345678V" testID="lender-nic" />
        <FormField label="Address" value={address} onChangeText={setAddress} placeholder="Enter address" testID="lender-address" />

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
            Relationship Type
          </Text>
          <SegmentedControl<Lender["relationshipType"]>
            options={relationshipOptions}
            value={relationship}
            onChange={setRelationship}
            testID="lender-relationship"
          />
        </View>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
            Priority / Risk Level
          </Text>
          <SegmentedControl<Lender["riskLevel"]>
            options={riskOptions}
            value={risk}
            onChange={setRisk}
            testID="lender-risk"
          />
        </View>

        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Any notes about this person" multiline testID="lender-notes" />

        <PrimaryButton title={existing ? "Update Lender" : "Save Lender"} onPress={handleSave} disabled={saving} testID="save-lender" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
