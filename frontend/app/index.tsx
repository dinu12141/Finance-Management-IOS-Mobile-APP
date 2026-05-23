import React, { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useApp } from "@/src/state/AppState";
import { useTheme } from "@/src/theme";
import { authService } from "@/src/services/auth";

export default function Index() {
  const { ready, currentUser, unlocked } = useApp();
  const theme = useTheme();
  const [usersCount, setUsersCount] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const users = await authService.listUsers();
      setUsersCount(users.length);
    })();
  }, [currentUser]);

  if (!ready || usersCount === null) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  if (usersCount === 0) return <Redirect href="/onboarding" />;
  if (!currentUser) return <Redirect href="/login" />;
  if (!unlocked) return <Redirect href="/lock" />;
  return <Redirect href="/(tabs)" />;
}
