import React from "react";
import { Pressable, View, Text, StyleSheet, ViewStyle } from "react-native";
import { useTheme } from "@/src/theme";
import { Ionicons } from "@expo/vector-icons";

export function PrimaryButton({
  title,
  onPress,
  icon,
  variant = "primary",
  disabled,
  style,
  testID,
}: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
}) {
  const theme = useTheme();
  const bg =
    variant === "primary"
      ? theme.colors.primary
      : variant === "danger"
      ? theme.colors.danger
      : variant === "secondary"
      ? theme.colors.surfaceElevated
      : "transparent";
  const fg =
    variant === "primary" || variant === "danger"
      ? "#FFFFFF"
      : theme.colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          borderWidth: variant === "ghost" ? 1 : 0,
          borderColor: theme.colors.border,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={{ color: fg, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    minHeight: 50,
  },
});
