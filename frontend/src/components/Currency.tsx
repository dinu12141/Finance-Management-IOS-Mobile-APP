import React from "react";
import { Text, TextProps, StyleSheet } from "react-native";
import { useTheme } from "@/src/theme";
import { formatCurrency } from "@/src/services/interest";

interface Props extends TextProps {
  amount: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  color?: string;
  symbol?: string;
}

const SIZE_MAP = {
  xs: 12,
  sm: 14,
  md: 18,
  lg: 24,
  xl: 36,
};

export function Currency({ amount, size = "md", color, symbol, style, ...rest }: Props) {
  const theme = useTheme();
  const fontSize = SIZE_MAP[size];
  const sym = symbol ?? "\u20A8";
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: theme.fonts.mono,
          fontSize,
          color: color ?? theme.colors.textPrimary,
          letterSpacing: -0.5,
        },
        style,
      ]}
    >
      {formatCurrency(amount, sym)}
    </Text>
  );
}

const styles = StyleSheet.create({});
