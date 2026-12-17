import React, { useState } from "react";
import { View, ScrollView, KeyboardAvoidingView, Platform, Alert, Pressable, Text, StyleSheet } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { optimizePickedImage } from "@/src/utils/imageOptimizer";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { Customer, CustomerStatus } from "@/src/db/models";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export default function NewCustomer() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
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
      const raw = r.assets[0].base64 ? `data:image/jpeg;base64,${r.assets[0].base64}` : r.assets[0].uri;
      setter(await optimizePickedImage(raw));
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
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <BrandTopBar showBack accentColor="#2563EB" />
        <GradientBanner
          colors={SCREEN_GRADIENTS.newCustomer}
          icon="people"
          eyebrow="CUSTOMERS"
          title={existing ? "Edit Customer" : "New Customer"}
          subtitle="Add a new customer to LendBook"
        />

        {/* Card 1: Customer Details */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: "#EDE9FE" }]}>
              <Ionicons name="person-outline" size={18} color="#7C3AED" />
            </View>
            <View>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>Customer Details</Text>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11.5 }}>Basic information about the customer</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 12 }}>
            <Pressable
              onPress={pickPhoto}
              testID="pick-photo"
              style={{
                width: 86,
                height: 92,
                borderRadius: 16,
                backgroundColor: "#F5F3FF",
                borderColor: "#C4B5FD",
                borderWidth: 1.2,
                borderStyle: "dashed",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {photo ? (
                <Image source={{ uri: photo }} style={{ width: 86, height: 92 }} contentFit="cover" />
              ) : (
                <View style={{ alignItems: "center" }}>
                  <Ionicons name="camera-outline" size={22} color="#7C3AED" />
                  <Text style={{ color: "#1E1B4B", fontFamily: theme.fonts.headingSemi, fontSize: 11, marginTop: 4 }}>Add Photo</Text>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 10 }}>Optional</Text>
                </View>
              )}
            </Pressable>
            <View style={{ flex: 1 }}>
              <FormField label="Full Name *" value={name} onChangeText={setName} placeholder="Enter full name" testID="cust-name" />
            </View>
          </View>
          <FormField label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Enter email address" testID="cust-email" />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <FormField label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone" testID="cust-phone" />
            </View>
            <View style={{ flex: 1 }}>
              <FormField label="WhatsApp Number" value={whatsappNumber} onChangeText={setWhatsappNumber} keyboardType="phone-pad" placeholder="WhatsApp" testID="cust-whatsapp" />
            </View>
          </View>
        </View>

        {/* Card 2: Identification & Address */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: "#E0F2FE" }]}>
              <Ionicons name="card-outline" size={18} color="#0284C7" />
            </View>
            <View>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>Identification & Address</Text>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11.5 }}>ID and residential details</Text>
            </View>
          </View>
          <FormField label="NIC / ID Number" value={nic} onChangeText={setNic} placeholder="Enter NIC / ID number" testID="cust-nic" />
          <FormField label="Address" value={address} onChangeText={setAddress} placeholder="Enter full address" testID="cust-address" />
        </View>

        {/* Card 3: Emergency Contact & Status */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: "#FFE4E6" }]}>
              <Ionicons name="call-outline" size={18} color="#E11D48" />
            </View>
            <View>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>Emergency Contact & Status</Text>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11.5 }}>Contact person and account status</Text>
            </View>
          </View>
          <FormField label="Emergency Contact" value={emergency} onChangeText={setEmergency} placeholder="Contact name & phone" testID="cust-emergency" />
          <FormField label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={2} testID="cust-notes" />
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
        </View>

        {/* Card 4: ID / NIC Photos */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIcon, { backgroundColor: "#DCFCE7" }]}>
              <Ionicons name="images-outline" size={18} color="#16A34A" />
            </View>
            <View>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>ID / NIC Photos</Text>
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11.5 }}>Upload clear photos of ID / NIC (optional)</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => pickImage(setIdFrontPhoto)}
              style={{
                flex: 1,
                height: 84,
                borderRadius: 14,
                borderWidth: 1.2,
                borderStyle: "dashed",
                borderColor: "#A5B4FC",
                backgroundColor: "#F5F7FF",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {idFrontPhoto ? (
                <Image source={{ uri: idFrontPhoto }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              ) : (
                <View style={{ alignItems: "center" }}>
                  <Ionicons name="cloud-upload-outline" size={20} color="#2563EB" />
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11.5, marginTop: 4 }}>Upload ID Front</Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={() => pickImage(setIdBackPhoto)}
              style={{
                flex: 1,
                height: 84,
                borderRadius: 14,
                borderWidth: 1.2,
                borderStyle: "dashed",
                borderColor: "#A5B4FC",
                backgroundColor: "#F5F7FF",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {idBackPhoto ? (
                <Image source={{ uri: idBackPhoto }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              ) : (
                <View style={{ alignItems: "center" }}>
                  <Ionicons name="cloud-upload-outline" size={20} color="#2563EB" />
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 11.5, marginTop: 4 }}>Upload ID Back</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={save}
          testID="save-customer"
          style={{
            backgroundColor: "#1D4ED8",
            borderRadius: 16,
            paddingVertical: 15,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginTop: 4,
          }}
        >
          <Ionicons name="save-outline" size={18} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>
            {existing ? "Save Changes" : "Save Customer"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: "#64748B",
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 8,
    fontFamily: "PlusJakartaSans_500Medium",
  },
});
