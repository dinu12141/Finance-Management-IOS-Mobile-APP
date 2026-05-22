import React from "react";
import { Pressable, View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { Avatar } from "./Avatar";
import { Currency } from "./Currency";
import { StatusBadge } from "./StatusBadge";

export function CustomerRow({
  name,
  photo,
  subtitle,
  amount,
  status,
  symbol,
  onPress,
  testID,
}: {
  name: string;
  photo?: string;
  subtitle?: string;
  amount?: number;
  status?: string;
  symbol?: string;
  onPress?: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Avatar name={name} photo={photo} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          numberOfLines={1}
          style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 15 }}
        >
          {name}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 2, fontFamily: theme.fonts.body }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {typeof amount === "number" ? (
          <Currency amount={amount} size="sm" color={theme.colors.textPrimary} symbol={symbol} />
        ) : null}
        {status ? <View style={{ marginTop: 4 }}><StatusBadge status={status} /></View> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} style={{ marginLeft: 8 }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
});
