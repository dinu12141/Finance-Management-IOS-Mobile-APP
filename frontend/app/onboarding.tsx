import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { generateSalt, hashPin } from "@/src/services/pin";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";

const ONBOARD_IMG =
  "https://static.prod-images.emergentagent.com/jobs/baff8fc0-9030-46ea-9d34-755fb9757d98/images/18bda6e5c9d1ceafdf9460751e21112305f2632c1ac0132e9472793d22531bd7.png";

export default function Onboarding() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, saveSettings, setUnlocked } = useApp();
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [step, setStep] = useState(0);

  async function finish() {
    if (pin.length < 4) {
      Alert.alert("PIN too short", "Please use at least 4 digits");
      return;
    }
    if (pin !== pin2) {
      Alert.alert("PINs don't match", "Please re-enter the same PIN");
      return;
    }
    const salt = generateSalt();
    const hash = hashPin(pin, salt);
    await saveSettings({
      ...settings,
      lenderName: name.trim() || "Lender",
      pinHash: hash,
      pinSalt: salt,
      onboardingDone: true,
    });
    setUnlocked(true);
    router.replace("/(tabs)");
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 24, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <Image source={{ uri: ONBOARD_IMG }} style={{ width: 200, height: 200 }} contentFit="contain" />
        </View>
        <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
          Welcome to LendBook
        </Text>
        <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
          Your private, offline-first ledger for managing loans, interest, and collections.
        </Text>

        {step === 0 ? (
          <View style={{ marginTop: 32 }}>
            <FormField
              label="Your name (optional)"
              placeholder="e.g. Anil Perera"
              value={name}
              onChangeText={setName}
              testID="onboarding-name"
            />
            <PrimaryButton
              title="Continue"
              icon="arrow-forward"
              onPress={() => setStep(1)}
              testID="onboarding-continue"
            />
            <Text style={[styles.legal, { color: theme.colors.textMuted }]}>
              This app is for personal record management only. You are responsible for complying with local lending laws and interest limits in your country.
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 32 }}>
            <Text style={[styles.step, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
              Set a secure PIN
            </Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
              You&apos;ll use this PIN every time you open the app.
            </Text>
            <FormField
              label="PIN (4-6 digits)"
              placeholder="••••"
              value={pin}
              onChangeText={(v) => setPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              testID="onboarding-pin"
            />
            <FormField
              label="Confirm PIN"
              placeholder="••••"
              value={pin2}
              onChangeText={(v) => setPin2(v.replace(/[^0-9]/g, "").slice(0, 6))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              testID="onboarding-pin2"
            />
            <PrimaryButton title="Finish Setup" icon="lock-closed" onPress={finish} testID="onboarding-finish" />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, textAlign: "center" },
  sub: { fontSize: 14, textAlign: "center", marginTop: 8 },
  step: { fontSize: 18 },
  legal: { fontSize: 11, textAlign: "center", marginTop: 24, lineHeight: 16 },
});

// shim for expo-image contentFit prop on plain Image: ignored
