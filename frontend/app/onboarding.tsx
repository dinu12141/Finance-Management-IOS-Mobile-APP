import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert, Pressable } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { authService } from "@/src/services/auth";
import { hashPin } from "@/src/services/pin";
import { Ionicons } from "@expo/vector-icons";

const ONBOARD_IMG =
  "https://static.prod-images.emergentagent.com/jobs/baff8fc0-9030-46ea-9d34-755fb9757d98/images/18bda6e5c9d1ceafdf9460751e21112305f2632c1ac0132e9472793d22531bd7.png";

export default function Onboarding() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { saveSettings, setUnlocked, setCurrentUser, refresh } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  async function handleStep0() {
    if (!name.trim()) {
      Alert.alert("Required", "Please enter your full name.");
      return;
    }
    if (!email.trim()) {
      Alert.alert("Required", "Please enter your Email or Phone.");
      return;
    }
    setStep(1);
  }

  async function handleStep1() {
    if (password.length < 6) {
      Alert.alert("Password too short", "Password must be at least 6 characters.");
      return;
    }
    setStep(2);
  }

  async function finish() {
    if (pin.length < 4) {
      Alert.alert("PIN too short", "Please use at least 4 digits");
      return;
    }
    if (pin !== pin2) {
      Alert.alert("PINs don't match", "Please re-enter the same PIN");
      return;
    }

    setSaving(true);
    try {
      // 1. Register the user (as first user, will receive "owner-primary-admin" ID)
      const user = await authService.registerUser(name, email, password, pin);
      
      // 2. Calculate hashed PIN for settings
      const hashedPin = hashPin(pin, user.pinSalt);

      // 3. Set current user context
      setCurrentUser(user);
      
      // 4. Save initial user settings
      const initialSettings = {
        ownerId: user.id,
        pinHash: hashedPin, // hashed PIN
        pinSalt: user.pinSalt,
        biometricEnabled: false,
        autoLockSeconds: 120,
        currency: "₨",
        currencyCode: "LKR",
        defaultInterestRate: 10,
        defaultInterestType: "monthly" as const,
        notificationsEnabled: true,
        lenderName: user.name,
        onboardingDone: true,
        seeded: true,
      };
      await saveSettings(initialSettings);
      
      // 4. Set unlock status and go home
      setUnlocked(true);
      await refresh();
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Registration Error", err.message || "Failed to create account.");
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
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 24, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <Image source={{ uri: ONBOARD_IMG }} style={{ width: 160, height: 160 }} contentFit="contain" />
        </View>
        <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
          Welcome to LendBook
        </Text>
        <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
          Your private, local-first finance vault for managing loans, payables, and family money.
        </Text>

        {step === 0 && (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.step, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, marginBottom: 12 }]}>
              Create Local Account
            </Text>
            <FormField
              label="Full Name *"
              placeholder="e.g. Anil Perera"
              value={name}
              onChangeText={setName}
              testID="onboarding-name"
            />
            <FormField
              label="Email or Phone Number *"
              placeholder="e.g. anil@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              testID="onboarding-email"
            />
            <PrimaryButton
              title="Continue"
              icon="arrow-forward"
              onPress={handleStep0}
              testID="onboarding-continue"
            />
            <Pressable
              onPress={() => router.push("/login")}
              style={({ pressed }) => [{ marginTop: 16, alignItems: "center", opacity: pressed ? 0.8 : 1 }]}
              testID="go-to-login"
            >
              <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 14 }}>
                Already have an account? Log In
              </Text>
            </Pressable>
            <Text style={[styles.legal, { color: theme.colors.textMuted }]}>
              This app is for personal record management only. You are responsible for complying with local lending laws and interest limits in your country.
            </Text>
          </View>
        )}

        {step === 1 && (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.step, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, marginBottom: 4 }]}>
              Set Account Password
            </Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary, marginBottom: 16, textAlign: "left" }]}>
              This password will secure your financial files from other accounts on this device.
            </Text>
            <FormField
              label="Password *"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              testID="onboarding-password"
              rightAdornment={
                <Pressable onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={theme.colors.textSecondary}
                  />
                </Pressable>
              }
            />
            <PrimaryButton
              title="Continue"
              icon="arrow-forward"
              onPress={handleStep1}
              testID="onboarding-continue-password"
            />
          </View>
        )}

        {step === 2 && (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.step, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
              Set a Secure PIN
            </Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary, marginBottom: 16, textAlign: "left" }]}>
              You&apos;ll use this PIN for fast unlocks instead of typing your password.
            </Text>
            <FormField
              label="PIN (4-6 digits) *"
              placeholder="••••"
              value={pin}
              onChangeText={(v) => setPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              testID="onboarding-pin"
            />
            <FormField
              label="Confirm PIN *"
              placeholder="••••"
              value={pin2}
              onChangeText={(v) => setPin2(v.replace(/[^0-9]/g, "").slice(0, 6))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              testID="onboarding-pin2"
            />
            <PrimaryButton title={saving ? "Creating account..." : "Finish Setup"} icon="lock-closed" onPress={finish} disabled={saving} testID="onboarding-finish" />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, textAlign: "center" },
  sub: { fontSize: 13, textAlign: "center", marginTop: 8 },
  step: { fontSize: 18 },
  legal: { fontSize: 11, textAlign: "center", marginTop: 24, lineHeight: 16 },
});
