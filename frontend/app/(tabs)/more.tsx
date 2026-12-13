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
      title: "Financial Modules",
      items: [
        {
          label: "Accounts & Ledger",
          sublabel: "Bank, card and cash accounts",
          icon: "layers-outline" as const,
          route: "/accounts" as const,
        },
        {
          label: "Expenses",
          sublabel: "Track daily and monthly spending",
          icon: "receipt-outline" as const,
          route: "/expenses" as const,
        },
        {
          label: "Family Money",
          sublabel: "Interest-free loans and support",
          icon: "people-outline" as const,
          route: "/(tabs)/family" as const,
        },
        {
          label: "Assets & Net Worth",
          sublabel: "Property, cash and asset values",
          icon: "home-outline" as const,
          route: "/(tabs)/assets" as const,
        },
      ],
    },
    {
      title: "Operations & Tools",
      items: [
        {
          label: "Due Reminders",
          sublabel: "Review loans past their due date",
          icon: "calendar-outline" as const,
          route: "/(tabs)/due" as const,
        },
        {
          label: "Settings & Security",
          sublabel: "PIN, notifications, currency and backups",
          icon: "shield-checkmark-outline" as const,
          route: "/(tabs)/settings" as const,
        },
      ],
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: 110 }}
    >
      <View style={{ marginBottom: 18 }}>
        <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
          LendBook
        </Text>
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 30, marginTop: 2 }}>
          More
        </Text>
      </View>

      {menuGroups.map((group, gi) => (
        <View key={gi} style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.groupTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
            {group.title}
          </Text>
          {group.items.map((item, ii) => (
            <Pressable
              key={ii}
              onPress={() => router.push(item.route as any)}
              style={({ pressed }) => [
                styles.itemRow,
                ii < group.items.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={[styles.iconContainer, { backgroundColor: theme.colors.mintSoft }]}>
                <Ionicons name={item.icon} size={21} color={theme.colors.primary} />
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
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontSize: 17,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 18,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: {
    flex: 1,
    marginLeft: 14,
  },
  label: {
    fontSize: 15.5,
  },
  sublabel: {
    fontSize: 12.5,
    marginTop: 2,
  },
});
