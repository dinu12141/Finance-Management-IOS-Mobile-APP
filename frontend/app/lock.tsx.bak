import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { authService } from "@/src/services/auth";

export default function Lock() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { settings, setUnlocked, currentUser } = useApp();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isBioAvailable, setIsBioAvailable] = useState(false);

  useEffect(() => {
    (async () => {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const available = hw && enrolled && settings.biometricEnabled;
      setIsBioAvailable(available);

      if (available) {
        const r = await LocalAuthentication.authenticateAsync({
          promptMessage: "Unlock LendBook",
          fallbackLabel: "Use PIN",
          disableDeviceFallback: false,
        });
        if (r.success) {
          setUnlocked(true);
          router.replace("/(tabs)");
        }
      }
    })();
  }, [settings.biometricEnabled, setUnlocked]);

  async function tryUnlock(p: string) {
    if (!currentUser) return;
    const ok = await authService.verifyPin(currentUser.id, p);
    if (ok) {
      setUnlocked(true);
      setError("");
      setPin("");
      router.replace("/(tabs)");
    } else {
      setError("Incorrect PIN");
      setPin("");
    }
  }

  function press(k: string) {
    if (k === "del") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (k === "bio") {
      if (!isBioAvailable) return;
      LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock LendBook",
        fallbackLabel: "Use PIN",
        disableDeviceFallback: false,
      }).then((r) => {
        if (r.success) {
          setUnlocked(true);
          router.replace("/(tabs)");
        }
      });
      return;
    }
    const next = (pin + k).slice(0, 6);
    setPin(next);
    if (next.length >= 4) {
      tryUnlock(next);
    }
  }

  const keys: string[][] = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["bio", "0", "del"],
  ];

  // Compute key size dynamically based on available width so 3 keys fit comfortably
  const horizontalPadding = 24;
  const gap = 16;
  const keySize = Math.min(76, Math.floor((width - horizontalPadding * 2 - gap * 2) / 3));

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
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 22, marginTop: 14 }}>
          Enter your PIN
        </Text>
        <Text style={{ color: theme.colors.textSecondary, marginTop: 4, fontFamily: theme.fonts.body, fontSize: 13 }}>
          Welcome back{settings.lenderName ? `, ${settings.lenderName}` : ""}
        </Text>
      </View>

      {/* Dots */}
      <View style={styles.dots}>
        {Array.from({ length: 4 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: i < pin.length ? theme.colors.primary : theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          />
        ))}
      </View>

      {error ? (
        <Text style={{ color: theme.colors.danger, textAlign: "center", fontFamily: theme.fonts.medium, marginBottom: 8 }}>
          {error}
        </Text>
      ) : (
        <View style={{ height: 16 }} />
      )}

      {/* Spacer fills remaining space, anchoring keypad to bottom */}
      <View style={{ flex: 1 }} />

      {/* Keypad — fully visible, sized to fit */}
      <View>
        {keys.map((row, ri) => (
          <View key={ri} style={[styles.padRow, { gap, marginBottom: ri === keys.length - 1 ? 0 : 12 }]}>
            {row.map((k) => (
              <Pressable
                key={k}
                testID={`pin-key-${k}`}
                onPress={() => press(k)}
                style={({ pressed }) => [
                  {
                    width: keySize,
                    height: keySize,
                    borderRadius: keySize / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: (k === "bio" && !isBioAvailable) ? 0 : 1,
                    backgroundColor: (k === "bio" && !isBioAvailable) ? "transparent" : theme.colors.surface,
                    borderColor: theme.colors.border,
                    transform: [{ scale: pressed && (k !== "bio" || isBioAvailable) ? 0.94 : 1 }],
                  },
                ]}
              >
                {k === "del" ? (
                  <Ionicons name="backspace-outline" size={22} color={theme.colors.textPrimary} />
                ) : k === "bio" ? (
                  isBioAvailable ? (
                    <Ionicons name="finger-print" size={22} color={theme.colors.primary} />
                  ) : (
                    <View />
                  )
                ) : (
                  <Text style={{ fontSize: 24, color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }}>
                    {k}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", justifyContent: "center", gap: 12, marginVertical: 20 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  padRow: { flexDirection: "row", justifyContent: "center" },
});
