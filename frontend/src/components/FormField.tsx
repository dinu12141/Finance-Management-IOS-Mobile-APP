import React from "react";
import { View, Text, TextInput, StyleSheet, TextInputProps } from "react-native";
import { useTheme } from "@/src/theme";

interface Props extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  rightAdornment?: React.ReactNode;
}

export function FormField({ label, hint, error, rightAdornment, style, ...rest }: Props) {
  const theme = useTheme();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text
        style={{
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.medium,
          fontSize: 11,
          letterSpacing: 0.8,
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </Text>
      <View
        style={[
          styles.row,
          {
            backgroundColor: theme.colors.surfaceElevated,
            borderColor: error ? theme.colors.danger : "transparent",
            borderWidth: 1,
            borderRadius: theme.radius.md,
          },
        ]}
      >
        <TextInput
          placeholderTextColor={theme.colors.textMuted}
          style={[
            {
              flex: 1,
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.body,
              fontSize: 15,
              paddingHorizontal: 14,
              paddingVertical: 12,
              minHeight: 48,
            },
            style,
          ]}
          {...rest}
        />
        {rightAdornment ? <View style={{ paddingRight: 12 }}>{rightAdornment}</View> : null}
      </View>
      {hint && !error ? (
        <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 4, fontFamily: theme.fonts.body }}>
          {hint}
        </Text>
      ) : null}
      {error ? (
        <Text style={{ color: theme.colors.danger, fontSize: 12, marginTop: 4, fontFamily: theme.fonts.body }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
