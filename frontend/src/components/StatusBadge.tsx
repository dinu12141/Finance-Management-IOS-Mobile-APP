import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "@/src/theme";

type Status = "active" | "due_today" | "overdue" | "partial" | "settled" | "blacklisted" | string;

const LABELS: Record<string, string> = {
  active: "Active",
  due_today: "Due Today",
  overdue: "Overdue",
  partial: "Partial",
  settled: "Settled",
  blacklisted: "Blacklisted",
  completed: "Completed",
  written_off: "Written Off",
};

export function StatusBadge({ status, testID }: { status: Status; testID?: string }) {
  const theme = useTheme();
  const color =
    theme.colors.status[status as keyof typeof theme.colors.status] ??
    theme.colors.textMuted;
  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: color + "26",
          borderColor: color + "55",
        },
      ]}
    >
      <Text style={[styles.text, { color, fontFamily: theme.fonts.medium }]}>
        {LABELS[status] ?? status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
