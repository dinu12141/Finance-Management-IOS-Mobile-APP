import React from "react";
import { View, Text, StyleSheet, ViewProps } from "react-native";
import { useTheme } from "@/src/theme";
import { Currency } from "./Currency";

interface Props extends ViewProps {
  label: string;
  amount: number;
  symbol?: string;
  accent?: string;
  size?: "md" | "lg";
  hint?: string;
}

export function KpiCard({ label, amount, symbol, accent, size = "md", hint, style, ...rest }: Props) {
  const theme = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.xl,
          padding: theme.spacing.md,
          flex: 1,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.medium,
          fontSize: 11,
          letterSpacing: 0.8,
          textTransform: "uppercase",
        }}
      >
        {label}
      </Text>
      <View style={{ height: 8 }} />
      <Currency
        amount={amount}
        size={size === "lg" ? "xl" : "lg"}
        color={accent ?? theme.colors.textPrimary}
        symbol={symbol}
      />
      {hint ? (
        <Text style={{ color: theme.colors.textMuted, fontSize: 11, marginTop: 4, fontFamily: theme.fonts.body }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({});
