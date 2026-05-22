import React from "react";
import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useApp } from "@/src/state/AppState";
import { useTheme } from "@/src/theme";

export default function Index() {
  const { ready, settings, unlocked } = useApp();
  const theme = useTheme();

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  if (!settings.onboardingDone) return <Redirect href="/onboarding" />;
  if (settings.pinHash && !unlocked) return <Redirect href="/lock" />;
  return <Redirect href="/(tabs)" />;
}
