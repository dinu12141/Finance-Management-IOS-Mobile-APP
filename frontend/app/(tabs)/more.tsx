import React from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

export default function MoreScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const menuGroups = [
    {
      title: "Financial Modules",
      items: [
        {
          label: "Accounts & Ledger",
          sublabel: "Track accounts, record transactions and keep a clear ledger",
          icon: "book" as const,
          iconBg: "#2563EB",
          iconColor: "#FFFFFF",
          route: "/accounts" as const,
        },
        {
          label: "Expenses",
          sublabel: "Log and manage daily, personal and shared expenses",
          icon: "receipt" as const,
          iconBg: "#FEF3C7",
          iconColor: "#D97706",
          route: "/expenses" as const,
        },
        {
          label: "Family Money",
          sublabel: "Coordinate household money, contributions and shared expenses",
          icon: "people" as const,
          iconBg: "#FFE4E6",
          iconColor: "#E11D48",
          route: "/(tabs)/family" as const,
        },
        {
          label: "Assets & Net Worth",
          sublabel: "Manage your assets and track your overall wealth",
          icon: "home" as const,
          iconBg: "#EDE9FE",
          iconColor: "#7C3AED",
          route: "/(tabs)/assets" as const,
        },
      ],
    },
    {
      title: "Operations & Tools",
      items: [
        {
          label: "Due Reminders",
          sublabel: "Set and track payment, collection and important reminders",
          icon: "calendar" as const,
          iconBg: "#CCFBF1",
          iconColor: "#0D9488",
          route: "/(tabs)/due" as const,
        },
        {
          label: "Settings & Security",
          sublabel: "Customize your app, manage preferences and keep your data secure",
          icon: "shield-checkmark" as const,
          iconBg: "#E0E7FF",
          iconColor: "#4F46E5",
          route: "/(tabs)/settings" as const,
        },
      ],
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 110 }}
    >
      <BrandTopBar
        accentColor="#7C3AED"
        rightContent={
          <Pressable
            onPress={() => router.push("/(tabs)/due")}
            style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="notifications-outline" size={18} color={theme.colors.textPrimary} />
          </Pressable>
        }
      />

      <GradientBanner
        colors={SCREEN_GRADIENTS.more}
        icon="grid"
        title="More"
        subtitle="Manage your money, tools and app settings"
      />

      {menuGroups.map((group, gi) => (
        <View key={gi} style={{ marginBottom: 18 }}>
          <Text style={[styles.groupTitle, { color: "#3730A3", fontFamily: theme.fonts.heading }]}>
            {group.title}
          </Text>
          <View style={{ gap: 10 }}>
            {group.items.map((item, ii) => (
              <Pressable
                key={ii}
                onPress={() => router.push(item.route as any)}
                style={({ pressed }) => [
                  styles.itemRow,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={[styles.iconContainer, { backgroundColor: item.iconBg }]}>
                  <Ionicons name={item.icon} size={21} color={item.iconColor} />
                </View>
                <View style={styles.textContainer}>
                  <Text style={[styles.label, { color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.sublabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                    {item.sublabel}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontSize: 17,
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: { flex: 1 },
  label: { fontSize: 15.5 },
  sublabel: { fontSize: 12, marginTop: 2, lineHeight: 16 },
});
