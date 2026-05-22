import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/src/theme";

export function EmptyState({
  title,
  subtitle,
  image,
  testID,
}: {
  title: string;
  subtitle?: string;
  image?: string;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View testID={testID} style={styles.wrap}>
      {image ? (
        <Image source={{ uri: image }} style={styles.img} resizeMode="contain" />
      ) : null}
      <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  img: {
    width: 180,
    height: 180,
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 320,
  },
});
