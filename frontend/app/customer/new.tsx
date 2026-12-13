import React, { useState } from "react";
import { View, ScrollView, KeyboardAvoidingView, Platform, Alert, Pressable, Text, StyleSheet } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { Customer, CustomerStatus } from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export default function NewCustomer() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { customers, refresh } = useApp();
  const existing = id ? customers.find((c) => c.id === id) : null;

  const [name, setName] = useState(existing?.name ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(existing?.whatsappNumber ?? existing?.phone ?? "");
  const [nic, setNic] = useState(existing?.nic ?? "");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [emergency, setEmergency] = useState(existing?.emergencyContact ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [status, setStatus] = useState<CustomerStatus>(existing?.status ?? "active");
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo);
  const [idFrontPhoto, setIdFrontPhoto] = useState<string | undefined>(existing?.idFrontPhoto);
  const [idBackPhoto, setIdBackPhoto] = useState<string | undefined>(existing?.idBackPhoto);

  async function pickImage(setter: (uri: string) => void) {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && Platform.OS !== "web") {
      Alert.alert("Permission required", "We need access to your photos.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      base64: true,
      quality: 0.5,
    });
    if (!r.canceled && r.assets[0]) {
      setter(r.assets[0].base64 ? `data:image/jpeg;base64,${r.assets[0].base64}` : r.assets[0].uri);
    }
  }

  async function pickPhoto() {
    await pickImage(setPhoto);
  }

  async function save() {
    if (!name.trim()) {
      Alert.alert("Name required", "Please enter customer's name");
      return;
    }
    const nextCode = existing?.customerCode ?? `CUS-${String(customers.length + 1).padStart(4, "0")}`;
    const obj: Customer = {
      id: existing?.id ?? `cust-${uid()}`,
      customerCode: nextCode,
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim(),
      whatsappNumber: whatsappNumber.trim() || phone.trim() || undefined,
      nic: nic.trim() || undefined,
      address: address.trim() || undefined,
      photo,
      idFrontPhoto,
      idBackPhoto,
      emergencyContact: emergency.trim() || undefined,
      notes: notes.trim() || undefined,
      status,
      riskLevel: existing?.riskLevel ?? "low",
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await db.saveCustomer(obj);
    await refresh();
    if (existing) router.back();
    else router.replace(`/customer/${obj.id}`);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader title={existing ? "Edit customer" : "New customer"} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        {/* Photo */}
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <Pressable
            onPress={pickPhoto}
            testID="pick-photo"
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
              borderWidth: 1,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: 96, height: 96 }} contentFit="cover" />
            ) : (
              <Ionicons name="camera-outline" size={28} color={theme.colors.textMuted} />
            )}
          </Pressable>
          <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 8, fontFamily: theme.fonts.body }}>
            {photo ? "Tap to change photo" : "Add photo (optional)"}
          </Text>
        </View>

        <FormField label="Full name *" value={name} onChangeText={setName} testID="cust-name" />
        <FormField label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="customer@email.com" testID="cust-email" />
        <FormField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="cust-phone" />
        <FormField label="WhatsApp number" value={whatsappNumber} onChangeText={setWhatsappNumber} keyboardType="phone-pad" placeholder="e.g. +94771234567" testID="cust-whatsapp" />
        <FormField label="NIC / ID number" value={nic} onChangeText={setNic} testID="cust-nic" />
        <FormField label="Address" value={address} onChangeText={setAddress} testID="cust-address" />
        <FormField label="Emergency contact" value={emergency} onChangeText={setEmergency} testID="cust-emergency" />

        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          ID / NIC Photos (Optional)
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
          <Pressable
            onPress={() => pickImage(setIdFrontPhoto)}
            style={{
              flex: 1,
              height: 84,
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {idFrontPhoto ? (
              <Image source={{ uri: idFrontPhoto }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>+ ID Front</Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => pickImage(setIdBackPhoto)}
            style={{
              flex: 1,
              height: 84,
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {idBackPhoto ? (
              <Image source={{ uri: idBackPhoto }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>+ ID Back</Text>
            )}
          </Pressable>
        </View>

        <FormField label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} testID="cust-notes" />

        <Text style={styles.label}>Status</Text>
        <SegmentedControl<CustomerStatus>
          value={status}
          onChange={setStatus}
          testID="cust-status"
          options={[
            { value: "active", label: "Active" },
            { value: "completed", label: "Completed" },
            { value: "blacklisted", label: "Blacklisted" },
          ]}
        />

        <PrimaryButton title={existing ? "Save changes" : "Add customer"} icon="checkmark" onPress={save} testID="save-customer" />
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
});
