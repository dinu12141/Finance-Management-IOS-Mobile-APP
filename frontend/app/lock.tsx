import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions, Alert } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { authService } from "@/src/services/auth";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { storage } from "@/src/utils/storage";
import { generateSalt, hashPin, verifyPin } from "@/src/services/pin";

type LockMode = "pin" | "forgot-password" | "reset-pin" | "reset-pin-confirm";

export default function Lock() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { settings, saveSettings, setUnlocked, currentUser, refresh, switchAccount } = useApp();
  
  const [mode, setMode] = useState<LockMode>("pin");
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isBioAvailable, setIsBioAvailable] = useState(false);
  const [biometricName, setBiometricName] = useState("Biometrics");
  const [biometricIcon, setBiometricIcon] = useState<any>("finger-print");
  const [hasBioFailed, setHasBioFailed] = useState(false);
  
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  const canUseBiometrics = isBioAvailable && !(settings.requirePinAfterBioFailure && hasBioFailed);

  // Initialize and run biometrics + check failed attempts
  useEffect(() => {
    (async () => {
      if (!currentUser) return;

      // Check failed attempts and cooldown
      const attempts = await storage.getItem<number>(`auth.user.${currentUser.id}.failed_pin_attempts`, 0);
      setFailedAttempts(attempts || 0);

      const cooldownUntil = await storage.getItem<number>(`auth.user.${currentUser.id}.pin_cooldown_until`, 0);
      if (cooldownUntil && cooldownUntil > Date.now()) {
        const remaining = Math.ceil((cooldownUntil - Date.now()) / 1000);
        setCooldownRemaining(remaining);
        setError(`Too many failed attempts. Try again in ${remaining}s.`);
      }

      // Check biometrics
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const available = hw && enrolled && settings.biometricEnabled;
      setIsBioAvailable(available);

      // Determine biometric type
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        setBiometricName("Face ID");
        setBiometricIcon("scan-outline");
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        setBiometricName("Touch ID");
        setBiometricIcon("finger-print");
      } else {
        setBiometricName("Biometrics");
        setBiometricIcon("lock-open-outline");
      }
    })();
  }, [settings.biometricEnabled, currentUser]);

  const runBiometrics = useCallback(async () => {
    if (!currentUser || !isBioAvailable) return;

    const cooldownUntil = await storage.getItem<number>(`auth.user.${currentUser.id}.pin_cooldown_until`, 0);
    if (cooldownUntil && cooldownUntil > Date.now()) {
      return;
    }

    try {
      const r = await LocalAuthentication.authenticateAsync({
        promptMessage: `Unlock LendBook with ${biometricName}`,
        fallbackLabel: "Use PIN",
        disableDeviceFallback: settings.devicePasscodeFallback === false,
      });

      if (r.success) {
        await storage.removeItem(`auth.user.${currentUser.id}.failed_pin_attempts`);
        await storage.removeItem(`auth.user.${currentUser.id}.pin_cooldown_until`);
        setUnlocked(true);
        await refresh();
        router.replace("/(tabs)");
      } else {
        setHasBioFailed(true);
      }
    } catch (err) {
      console.warn("Biometrics error:", err);
      setHasBioFailed(true);
    }
  }, [currentUser, isBioAvailable, biometricName, settings.devicePasscodeFallback, setUnlocked, refresh]);

  // Auto trigger biometrics
  useEffect(() => {
    if (!currentUser) return;
    if (isBioAvailable && !hasBioFailed && mode === "pin") {
      const runAuto = async () => {
        if (!currentUser) return;
        const cooldownUntil = await storage.getItem<number>(`auth.user.${currentUser.id}.pin_cooldown_until`, 0);
        if (!cooldownUntil || cooldownUntil <= Date.now()) {
          runBiometrics();
        }
      };
      runAuto();
    }
  }, [isBioAvailable, hasBioFailed, mode, currentUser, runBiometrics]);

  // Handle countdown for cooldown
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = setInterval(() => {
      setCooldownRemaining((r) => {
        if (r <= 1) {
          clearInterval(timer);
          setError("");
          return 0;
        }
        setError(`Too many failed attempts. Try again in ${r - 1}s.`);
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  async function tryUnlock(p: string) {
    if (!currentUser) return;

    // Check cooldown
    const cooldownUntil = await storage.getItem<number>(`auth.user.${currentUser.id}.pin_cooldown_until`, 0);
    if (cooldownUntil && cooldownUntil > Date.now()) {
      const remaining = Math.ceil((cooldownUntil - Date.now()) / 1000);
      setError(`Too many failed attempts. Try again in ${remaining}s.`);
      setPin("");
      return;
    }

    const ok = await authService.verifyPin(currentUser.id, p);
    if (ok) {
      // Clear failed attempts on success
      await storage.removeItem(`auth.user.${currentUser.id}.failed_pin_attempts`);
      await storage.removeItem(`auth.user.${currentUser.id}.pin_cooldown_until`);
      setFailedAttempts(0);
      setError("");
      setPin("");
      await refresh();
      setUnlocked(true);
      router.replace("/(tabs)");
    } else {
      const nextAttempts = failedAttempts + 1;
      await storage.setItem(`auth.user.${currentUser.id}.failed_pin_attempts`, nextAttempts);
      setFailedAttempts(nextAttempts);

      if (nextAttempts >= 5) {
        const cooldownTime = Date.now() + 30 * 1000; // 30 seconds cooldown
        await storage.setItem(`auth.user.${currentUser.id}.pin_cooldown_until`, cooldownTime);
        setCooldownRemaining(30);
        setError("Too many failed attempts. Locked for 30s.");
      } else {
        setError(`Incorrect PIN. ${5 - nextAttempts} attempts remaining.`);
      }
      setPin("");
    }
  }

  async function verifyPasswordAndReset() {
    if (!currentUser) return;
    if (!password) {
      Alert.alert("Required", "Please enter your password");
      return;
    }

    try {
      const salt = await storage.secureGet(`auth.user.${currentUser.id}.salt`, "");
      const storedPasswordHash = await storage.secureGet(`auth.user.${currentUser.id}.password`, "");

      if (!salt || !storedPasswordHash || !verifyPin(password, salt, storedPasswordHash)) {
        Alert.alert("Failed", "Incorrect password");
        return;
      }

      // Password is correct, move to reset PIN
      setPassword("");
      setMode("reset-pin");
      setError("");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to verify password");
    }
  }

  async function saveNewPin(newPinVal: string) {
    if (!currentUser) return;

    try {
      const salt = generateSalt();
      const hash = hashPin(newPinVal, salt);

      // Save securely in Keychain
      await storage.secureSet(`auth.user.${currentUser.id}.pin`, hash);
      await storage.secureSet(`auth.user.${currentUser.id}.salt`, salt);

      // Save in settings
      await saveSettings({
        ...settings,
        pinHash: hash,
        pinSalt: salt,
      });

      // Clear any failed attempts
      await storage.removeItem(`auth.user.${currentUser.id}.failed_pin_attempts`);
      await storage.removeItem(`auth.user.${currentUser.id}.pin_cooldown_until`);

      Alert.alert("Success", "PIN has been reset successfully.");
      setUnlocked(true);
      await refresh();
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to reset PIN");
    }
  }

  async function handleSwitchAccount() {
    await switchAccount();
    router.replace("/login");
  }

  function press(k: string) {
    if (cooldownRemaining > 0 && mode === "pin") return;

    if (mode === "pin") {
      if (k === "del") {
        setPin((p) => p.slice(0, -1));
        return;
      }
      if (k === "bio") {
        if (!canUseBiometrics) return;
        runBiometrics();
        return;
      }
      const next = (pin + k).slice(0, 6);
      setPin(next);
      if (next.length >= 4) {
        tryUnlock(next);
      }
    } else if (mode === "reset-pin") {
      if (k === "del") {
        setNewPin((p) => p.slice(0, -1));
        return;
      }
      if (k === "bio") return; // Not active in reset PIN mode
      const next = (newPin + k).slice(0, 6);
      setNewPin(next);
      if (next.length >= 4) {
        // Automatically proceed to confirm mode
        setMode("reset-pin-confirm");
      }
    } else if (mode === "reset-pin-confirm") {
      if (k === "del") {
        setConfirmPin((p) => p.slice(0, -1));
        return;
      }
      if (k === "bio") return;
      const next = (confirmPin + k).slice(0, 6);
      setConfirmPin(next);
      if (next.length >= 4) {
        if (newPin !== next) {
          Alert.alert("Mismatch", "PINs do not match. Please start again.");
          setNewPin("");
          setConfirmPin("");
          setMode("reset-pin");
        } else {
          saveNewPin(newPin);
        }
      }
    }
  }

  const keys: string[][] = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["bio", "0", "del"],
  ];

  // Compute key size dynamically based on available width
  const horizontalPadding = 24;
  const gap = 16;
  const keySize = Math.min(76, Math.floor((width - horizontalPadding * 2 - gap * 2) / 3));

  // Renders the Forgot Password (Verify via Password) Mode
  if (mode === "forgot-password") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 40,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: horizontalPadding,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: 24 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.danger + "22",
              borderColor: theme.colors.danger + "55",
              borderWidth: 1,
            }}
          >
            <Ionicons name="key-outline" size={28} color={theme.colors.danger} />
          </View>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 22, marginTop: 14 }}>
            Verify Password
          </Text>
          <Text style={{ color: theme.colors.textSecondary, marginTop: 4, fontFamily: theme.fonts.body, fontSize: 13, textAlign: "center" }}>
            Enter your account password to authorize resetting your PIN.
          </Text>
        </View>

        <View style={{ gap: 14 }}>
          <FormField
            label="Password"
            placeholder="Enter your account password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            testID="forgot-pin-password"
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
            title="Verify & Reset PIN"
            icon="checkmark-circle-outline"
            onPress={verifyPasswordAndReset}
            testID="verify-password-btn"
          />
          <PrimaryButton
            title="Cancel"
            icon="close-outline"
            onPress={() => {
              setPassword("");
              setMode("pin");
            }}
            variant="secondary"
            testID="cancel-password-btn"
          />
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 16,
        paddingHorizontal: horizontalPadding,
      }}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={{ alignItems: "center", marginTop: 8 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.primary + "22",
            borderColor: theme.colors.primary + "55",
            borderWidth: 1,
          }}
        >
          <Ionicons name="lock-closed" size={28} color={theme.colors.primary} />
        </View>
        
        {mode === "pin" && (
          <>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.heading, fontSize: 28, letterSpacing: 0.5, marginTop: 8 }}>
              LendBook
            </Text>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 20, marginTop: 8 }}>
              Enter your PIN
            </Text>
            <Text style={{ color: theme.colors.textSecondary, marginTop: 4, fontFamily: theme.fonts.body, fontSize: 13, textAlign: "center" }}>
              Welcome back, {currentUser?.name || settings.lenderName || "Lender"}
            </Text>
            {currentUser?.email ? (
              <Text style={{ color: theme.colors.textMuted, marginTop: 2, fontFamily: theme.fonts.body, fontSize: 12, textAlign: "center" }}>
                ({currentUser.email})
              </Text>
            ) : null}
          </>
        )}

        {mode === "reset-pin" && (
          <>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 22, marginTop: 14 }}>
              Set New PIN
            </Text>
            <Text style={{ color: theme.colors.textSecondary, marginTop: 4, fontFamily: theme.fonts.body, fontSize: 13 }}>
              Enter a new 4-6 digit PIN
            </Text>
          </>
        )}

        {mode === "reset-pin-confirm" && (
          <>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 22, marginTop: 14 }}>
              Confirm New PIN
            </Text>
            <Text style={{ color: theme.colors.textSecondary, marginTop: 4, fontFamily: theme.fonts.body, fontSize: 13 }}>
              Re-enter the new PIN to confirm
            </Text>
          </>
        )}
      </View>

      {/* Dots Display */}
      <View style={styles.dots}>
        {Array.from({ length: 4 }).map((_, i) => {
          let dotFilled = false;
          if (mode === "pin") {
            dotFilled = i < pin.length;
          } else if (mode === "reset-pin") {
            dotFilled = i < newPin.length;
          } else if (mode === "reset-pin-confirm") {
            dotFilled = i < confirmPin.length;
          }

          return (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: dotFilled ? theme.colors.primary : theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                },
              ]}
            />
          );
        })}
      </View>

      {error ? (
        <Text style={{ color: theme.colors.danger, textAlign: "center", fontFamily: theme.fonts.medium, marginBottom: 8 }}>
          {error}
        </Text>
      ) : (
        <View style={{ height: 16 }} />
      )}

      {canUseBiometrics && mode === "pin" && (
        <Pressable
          onPress={runBiometrics}
          testID="manual-biometric-unlock"
          style={({ pressed }) => [
            {
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.primary + "15",
              borderColor: theme.colors.primary + "44",
              borderWidth: 1,
              paddingVertical: 12,
              paddingHorizontal: 20,
              borderRadius: 16,
              alignSelf: "center",
              marginBottom: 16,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons name={biometricIcon} size={20} color={theme.colors.primary} style={{ marginRight: 8 }} />
          <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 15 }}>
            Unlock with {biometricName}
          </Text>
        </Pressable>
      )}

      {/* Spacer fills remaining space, anchoring keypad to bottom */}
      <View style={{ flex: 1 }} />

      {/* Keypad */}
      <View>
        {keys.map((row, ri) => (
          <View key={ri} style={[styles.padRow, { gap, marginBottom: ri === keys.length - 1 ? 0 : 12 }]}>
            {row.map((k) => {
              const isBioKey = k === "bio";
              const shouldDisableBio = isBioKey && (!canUseBiometrics || mode !== "pin");

              return (
                <Pressable
                  key={k}
                  testID={`pin-key-${k}`}
                  onPress={() => press(k)}
                  disabled={shouldDisableBio}
                  style={({ pressed }) => [
                    {
                      width: keySize,
                      height: keySize,
                      borderRadius: keySize / 2,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: shouldDisableBio ? 0 : 1,
                      backgroundColor: shouldDisableBio ? "transparent" : theme.colors.surface,
                      borderColor: theme.colors.border,
                      opacity: shouldDisableBio ? 0 : pressed ? 0.94 : 1,
                      transform: [{ scale: pressed && !shouldDisableBio ? 0.94 : 1 }],
                    },
                  ]}
                >
                  {k === "del" ? (
                    <Ionicons name="backspace-outline" size={22} color={theme.colors.textPrimary} />
                  ) : k === "bio" ? (
                    canUseBiometrics && mode === "pin" ? (
                      <Ionicons name={biometricIcon} size={22} color={theme.colors.primary} />
                    ) : (
                      <View />
                    )
                  ) : (
                    <Text style={{ fontSize: 24, color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }}>
                      {k}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Forgot PIN and Switch Account Options */}
      {mode === "pin" && (
        <View style={styles.actionButtons}>
          <Pressable onPress={() => setMode("forgot-password")} style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 14 }}>
              Forgot PIN?
            </Text>
          </Pressable>
          <Pressable onPress={handleSwitchAccount} style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 14 }}>
              Switch Account
            </Text>
          </Pressable>
        </View>
      )}

      {(mode === "reset-pin" || mode === "reset-pin-confirm") && (
        <View style={styles.cancelReset}>
          <Pressable
            onPress={() => {
              setNewPin("");
              setConfirmPin("");
              setMode("pin");
            }}
            style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={{ color: theme.colors.danger, fontFamily: theme.fonts.medium, fontSize: 14 }}>
              Cancel Reset
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", justifyContent: "center", gap: 12, marginVertical: 20 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  padRow: { flexDirection: "row", justifyContent: "center" },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 24,
    paddingHorizontal: 16,
  },
  cancelReset: {
    alignItems: "center",
    width: "100%",
    marginTop: 24,
  },
});
