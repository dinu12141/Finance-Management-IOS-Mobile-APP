import React from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";

export default function MoreScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const menuGroups = [
    {
      title: "Advanced Financial Modules",
      items: [
        {
          label: "Family Money",
          sublabel: "Non-interest loans and family support",
          icon: "heart-outline" as const,
          color: "#EC4899", // Pink
          route: "/(tabs)/family" as const,
        },
        {
          label: "Assets & Net Worth",
          sublabel: "Real estate, bank, cash, and global worth",
          icon: "wallet-outline" as const,
          color: "#3B82F6", // Blue
          route: "/(tabs)/assets" as const,
        },
      ],
    },
    {
      title: "Operations & Tools",
      items: [
        {
          label: "Due Reminders",
          sublabel: "Loans past their scheduled due date",
          icon: "time-outline" as const,
          color: theme.colors.warning,
          route: "/(tabs)/due" as const,
        },
        {
          label: "Settings & Security",
          sublabel: "PIN, notifications, currency, and backups",
          icon: "settings-outline" as const,
          color: "#6B7280", // Gray
          route: "/(tabs)/settings" as const,
        },
      ],
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 100 }}
    >
      {/* Premium Page Header */}
      <View style={{ marginBottom: 24 }}>
        <Text style={[styles.headerTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
          More Options
        </Text>
        <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
          Manage advanced modules and settings
        </Text>
      </View>

      {/* Menu Groups */}
      {menuGroups.map((group, gi) => (
        <View key={gi} style={styles.groupContainer}>
          <Text style={[styles.groupTitle, { color: theme.colors.textMuted, fontFamily: theme.fonts.medium }]}>
            {group.title}
          </Text>
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            {group.items.map((item, ii) => (
              <Pressable
                key={ii}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [
                  styles.itemRow,
                  ii < group.items.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <View style={[styles.iconContainer, { backgroundColor: item.color + "1A" }]}>
                  <Ionicons name={item.icon} size={22} color={item.color} />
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
  headerTitle: {
    fontSize: 28,
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  groupContainer: {
    marginBottom: 24,
  },
  groupTitle: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    paddingLeft: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: {
    flex: 1,
    marginLeft: 14,
  },
  label: {
    fontSize: 15,
  },
  sublabel: {
    fontSize: 12,
    marginTop: 2,
  },
});
