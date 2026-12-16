import React from "react";
import { View, Text, ViewProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { Currency } from "./Currency";

interface Props extends ViewProps {
  label: string;
  amount: number;
  symbol?: string;
  accent?: string;
  size?: "md" | "lg";
  hint?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  isCount?: boolean;
}

export function KpiCard({ label, amount, symbol, accent, size = "md", hint, icon, isCount, style, ...rest }: Props) {
  const theme = useTheme();
  const iconColor = accent ?? theme.colors.primary;
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderRadius: 16,
          padding: 14,
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        },
        style,
      ]}
    >
      {icon ? (
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: iconColor + "18",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={17} color={iconColor} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.medium,
            fontSize: 11.5,
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
        <View style={{ marginTop: 3 }}>
          {isCount ? (
            <Text style={{ color: accent ?? theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 19 }}>
              {Math.round(amount)}
            </Text>
          ) : (
            <Currency
              amount={amount}
              size={size === "lg" ? "xl" : "lg"}
              color={accent ?? theme.colors.textPrimary}
              symbol={symbol}
            />
          )}
        </View>
        {hint ? (
          <Text style={{ color: theme.colors.textMuted, fontSize: 10.5, marginTop: 2, fontFamily: theme.fonts.body }}>
            {hint}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
