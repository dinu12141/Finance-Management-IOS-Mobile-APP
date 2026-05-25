import React, { useState } from "react";
import { Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { authService } from "@/src/services/auth";
import { generateSalt, hashPin } from "@/src/services/pin";
import { storage } from "@/src/utils/storage";

export default function SetPin() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, saveSettings, currentUser, setUnlocked, refresh } = useApp();
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (pin.length < 4) {
      Alert.alert("PIN too short", "Please use at least 4 digits");
      return;
    }
    if (pin !== pin2) {
      Alert.alert("PINs don't match", "Please re-enter the same PIN");
      return;
    }
    if (!currentUser) {
      Alert.alert("Error", "No logged-in user profile found.");
      return;
    }

    setSaving(true);
    try {
      const salt = generateSalt();
      const hash = hashPin(pin, salt);

      // Save securely in Keychain
      await storage.secureSet(`auth.user.${currentUser.id}.pin`, hash);
      await storage.secureSet(`auth.user.${currentUser.id}.salt`, salt);

      // Save in settings
      await saveSettings({
        ...settings,
        pinHash: hash,
        pinSalt: salt,
      });

      // Start secure session
      await authService.startSession(currentUser.id);

      setUnlocked(true);
      await refresh();
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to save PIN.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 40, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
          Set a Secure PIN
        </Text>
        <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body, marginBottom: 24 }]}>
          Please set a 4-6 digit PIN to protect your account on this device.
        </Text>

        <FormField
          label="PIN (4-6 digits) *"
          placeholder="••••"
          value={pin}
          onChangeText={(v) => setPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          testID="set-pin-input"
        />
        <FormField
          label="Confirm PIN *"
          placeholder="••••"
          value={pin2}
          onChangeText={(v) => setPin2(v.replace(/[^0-9]/g, "").slice(0, 6))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          testID="set-pin-confirm"
        />

        <PrimaryButton
          title={saving ? "Saving PIN..." : "Set PIN"}
          icon="lock-closed"
          onPress={handleSave}
          disabled={saving}
          testID="set-pin-submit"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, textAlign: "center" },
  sub: { fontSize: 13, textAlign: "center", marginTop: 8 },
});
