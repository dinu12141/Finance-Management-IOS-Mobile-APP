import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { Asset, AssetType, AssetValueHistory } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { Currency } from "@/src/components/Currency";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AssetDetail() {
  const { id } = useLocalSearchParams();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { assets, refresh, settings } = useApp();

  // --- 1. STATE FOR NEW ASSET FORM ---
  const [name, setName] = useState("");
  const [type, setType] = useState<AssetType>("cash_in_hand");
  const [currentValue, setCurrentValue] = useState("");
  const [purchaseValue, setPurchaseValue] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [ownershipStatus, setOwnershipStatus] = useState<"owned" | "financed" | "leased" | "other">("owned");
  const [deedNo, setDeedNo] = useState("");
  const [landSize, setLandSize] = useState("");
  const [rentalIncome, setRentalIncome] = useState("");
  const [customPropLabel, setCustomPropLabel] = useState("");
  const [customPropValue, setCustomPropValue] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // --- 2. STATE FOR UPDATING ASSET VALUE ---
  const [showUpdateValForm, setShowUpdateValForm] = useState(false);
  const [newVal, setNewVal] = useState("");
  const [valNote, setValNote] = useState("");
  const [valSaving, setValSaving] = useState(false);

  // --- FIND ACTIVE ASSET ---
  const currentAsset = useMemo(() => {
    return assets.find((a) => a.id === id);
  }, [assets, id]);

  const handleCreateAsset = async () => {
    if (!name.trim()) {
      Alert.alert("Name Required", "Please enter asset name.");
      return;
    }
    const currentValNum = parseFloat(currentValue);
    const purchaseValNum = parseFloat(purchaseValue);
    if (isNaN(currentValNum) || currentValNum < 0) {
      Alert.alert("Invalid Value", "Please enter a valid current value.");
      return;
    }

    setSaving(true);
    const customFields: Record<string, string> = {};
    if (deedNo.trim()) customFields["Deed / Reg No"] = deedNo.trim();
    if (landSize.trim()) customFields["Size / Weight / Specs"] = landSize.trim();
    if (rentalIncome.trim()) customFields["Monthly Income"] = rentalIncome.trim();
    if (customPropLabel.trim() && customPropValue.trim()) {
      customFields[customPropLabel.trim()] = customPropValue.trim();
    }

    const assetId = "ast_" + Math.random().toString(36).slice(2, 10);
    const newAsset: Asset = {
      id: assetId,
      name: name.trim(),
      type,
      currentValue: currentValNum,
      purchaseValue: isNaN(purchaseValNum) ? currentValNum : purchaseValNum,
      purchaseDate: purchaseDate.trim() || new Date().toISOString(),
      location: location.trim() || undefined,
      ownershipStatus,
      customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      notes: notes.trim() || undefined,
      valueUpdatedDate: new Date().toISOString(),
      valueHistory: [
        {
          id: "ah_" + Math.random().toString(36).slice(2, 10),
          value: currentValNum,
          date: new Date().toISOString(),
          note: "Initial registration value",
        },
      ],
      createdAt: new Date().toISOString(),
    };

    await db.saveAsset(newAsset);
    await refresh();
    setSaving(false);
    router.back();
  };

  const handleUpdateValue = async () => {
    const valNum = parseFloat(newVal);
    if (isNaN(valNum) || valNum < 0) {
      Alert.alert("Invalid Value", "Please enter a valid value.");
      return;
    }
    if (!currentAsset) return;

    setValSaving(true);
    const historyItem: AssetValueHistory = {
      id: "ah_" + Math.random().toString(36).slice(2, 10),
      value: valNum,
      date: new Date().toISOString(),
      note: valNote.trim() || undefined,
    };

    const updatedAsset: Asset = {
      ...currentAsset,
      currentValue: valNum,
      valueUpdatedDate: new Date().toISOString(),
      appreciationDepreciationNote: valNote.trim() || undefined,
      valueHistory: [historyItem, ...currentAsset.valueHistory],
    };

    await db.saveAsset(updatedAsset);
    await refresh();
    setValSaving(false);
    setShowUpdateValForm(false);
    setNewVal("");
    setValNote("");
  };

  const handleDeleteAsset = async () => {
    Alert.alert("Delete Asset", "Are you sure you want to delete this asset from your net worth?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (currentAsset) {
            await db.softDeleteAsset(currentAsset.id);
            await refresh();
            router.back();
          }
        },
      },
    ]);
  };

  // --- RENDER 1: CREATE FORM ---
  if (id === "new") {
    const typeOptions: { label: string; value: AssetType }[] = [
      { label: "Cash", value: "cash_in_hand" },
      { label: "Bank", value: "bank_balance" },
      { label: "Gold", value: "gold" },
      { label: "Vehicle", value: "vehicle" },
      { label: "Property", value: "property" },
      { label: "Investment", value: "investment" },
      { label: "Other", value: "other" },
    ];

    const ownershipOptions: { label: string; value: "owned" | "financed" | "leased" | "other" }[] = [
      { label: "Owned", value: "owned" },
      { label: "Financed", value: "financed" },
      { label: "Leased", value: "leased" },
      { label: "Other", value: "other" },
    ];

    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScreenHeader title="Add New Asset" />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
          <FormField label="Asset Name *" value={name} onChangeText={setName} placeholder="e.g. Personal Savings, Toyota Vitz" testID="ast-name" />

          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
              Asset Type
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
              {typeOptions.map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => setType(opt.value)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: 1.5,
                    borderColor: type === opt.value ? theme.colors.primary : theme.colors.border,
                    backgroundColor: type === opt.value ? theme.colors.primary + "15" : theme.colors.surface,
                  }}
                >
                  <Text style={{ color: type === opt.value ? theme.colors.primary : theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <FormField label={`Current Value (${settings.currency}) *`} value={currentValue} onChangeText={setCurrentValue} placeholder="e.g. 500000" keyboardType="numeric" testID="ast-curval" />
          <FormField label={`Purchase Value (${settings.currency})`} value={purchaseValue} onChangeText={setPurchaseValue} placeholder="e.g. 480000 (Optional)" keyboardType="numeric" testID="ast-purval" />
          <FormField label="Purchase Date" value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" testID="ast-purdate" />
          <FormField label="Location" value={location} onChangeText={setLocation} placeholder="e.g. Commercial Bank, Safe Box" testID="ast-location" />

          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
              Ownership Status
            </Text>
            <SegmentedControl<"owned" | "financed" | "leased" | "other">
              options={ownershipOptions}
              value={ownershipStatus}
              onChange={setOwnershipStatus}
              testID="ast-ownership"
            />
          </View>

          <FormField label="Deed / Reg / Reference No (Optional)" value={deedNo} onChangeText={setDeedNo} placeholder="e.g. Deed 4521 / WP CAB-1234" />
          <FormField label="Land Size / Weight / Specs (Optional)" value={landSize} onChangeText={setLandSize} placeholder="e.g. 15 Perches / 24g 22K" />
          <FormField label="Monthly Return / Rental Income (Optional)" value={rentalIncome} onChangeText={setRentalIncome} placeholder="e.g. 45000" keyboardType="decimal-pad" />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <FormField label="Custom Field Name" value={customPropLabel} onChangeText={setCustomPropLabel} placeholder="e.g. District" />
            </View>
            <View style={{ flex: 1 }}>
              <FormField label="Custom Field Value" value={customPropValue} onChangeText={setCustomPropValue} placeholder="e.g. Colombo" />
            </View>
          </View>

          <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Additional info" multiline testID="ast-notes" />

          <PrimaryButton title="Save Asset" onPress={handleCreateAsset} disabled={saving} testID="save-asset-btn" />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // --- RENDER 2: DETAILS VIEW ---
  if (!currentAsset) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
        <Text style={{ color: theme.colors.textPrimary }}>Asset not found.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader title="Asset Details" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
        {/* Asset Primary Info */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 20 }}>
              {currentAsset.name}
            </Text>
            <Pressable onPress={handleDeleteAsset} style={{ padding: 4 }}>
              <Ionicons name="trash" size={20} color={theme.colors.danger} />
            </Pressable>
          </View>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, textTransform: "capitalize", marginTop: 4 }}>
            Type: {currentAsset.type.replace(/_/g, " ")} • Ownership: {currentAsset.ownershipStatus}
          </Text>

          <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border, marginTop: 12, paddingTop: 12 }}>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12 }}>CURRENT ESTIMATED VALUE</Text>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.heading, fontSize: 28, marginTop: 4 }}>
              <Currency amount={currentAsset.currentValue} />
            </Text>
          </View>
        </View>

        {/* Detailed Fields */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginTop: 12 }]}>
          <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12, marginBottom: 8, textTransform: "uppercase" }}>Asset Information</Text>
          <InfoRow label="Purchase Value" value={<Currency amount={currentAsset.purchaseValue} />} theme={theme} />
          <InfoRow label="Purchase Date" value={new Date(currentAsset.purchaseDate).toLocaleDateString()} theme={theme} />
          {currentAsset.location ? <InfoRow label="Location" value={currentAsset.location} theme={theme} /> : null}
          {currentAsset.customFields && Object.entries(currentAsset.customFields).map(([k, v]) => (
            <InfoRow key={k} label={k} value={v} theme={theme} />
          ))}
          {currentAsset.notes ? <InfoRow label="Notes" value={currentAsset.notes} theme={theme} /> : null}
        </View>

        <PrimaryButton
          title="Investment Plan & Variable Schedule"
          icon="calendar"
          variant="secondary"
          onPress={() => router.push(`/assets/investment-plan?assetId=${currentAsset.id}` as any)}
          style={{ marginTop: 14 }}
        />

        {/* Update Value Form Toggle */}
        {!showUpdateValForm ? (
          <PrimaryButton
            title="Update Current Value"
            icon="trending-up"
            onPress={() => setShowUpdateValForm(true)}
            style={{ marginTop: 20 }}
            testID="update-asset-val-btn"
          />
        ) : (
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginTop: 16 }]}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16, marginBottom: 12 }}>
              Update Value
            </Text>
            <FormField label={`New Value (${settings.currency})`} value={newVal} onChangeText={setNewVal} placeholder="Enter value" keyboardType="numeric" testID="ast-newval" />
            <FormField label="Update Note (e.g. Appreciation / Depreciation)" value={valNote} onChangeText={setValNote} placeholder="Market change, gold price increase, etc." testID="ast-valnote" />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="Cancel" onPress={() => setShowUpdateValForm(false)} variant="ghost" testID="ast-valcancel" />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="Update" onPress={handleUpdateValue} disabled={valSaving} testID="ast-valconfirm" />
              </View>
            </View>
          </View>
        )}

        {/* Value History List */}
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18, marginTop: 24, marginBottom: 12 }}>
          Value History
        </Text>

        {currentAsset.valueHistory.length === 0 ? (
          <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontStyle: "italic" }}>
            No history recorded.
          </Text>
        ) : (
          currentAsset.valueHistory.map((h) => (
            <View key={h.id} style={[styles.historyRow, { borderBottomColor: theme.colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 15 }}>
                  <Currency amount={h.value} />
                </Text>
                {h.note ? (
                  <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                    {h.note}
                  </Text>
                ) : null}
              </View>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 12 }}>
                {new Date(h.date).toLocaleDateString()}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value, theme }: { label: string; value: React.ReactNode; theme: any }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border }}>
      <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.body, fontSize: 14 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
