import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "@/src/theme";

const PALETTE = ["#10B981", "#3B82F6", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F43F5E", "#84CC16"];

export function Avatar({ name, photo, size = 44 }: { name: string; photo?: string; size?: number }) {
  const theme = useTheme();
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");
  const colorIdx =
    name
      .split("")
      .reduce((acc, c) => acc + c.charCodeAt(0), 0) % PALETTE.length;
  const bg = PALETTE[colorIdx];

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={[
        styles.av,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg + "33", borderColor: bg + "66" },
      ]}
    >
      <Text style={{ color: bg, fontFamily: theme.fonts.heading, fontSize: size * 0.4 }}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  av: { alignItems: "center", justifyContent: "center", borderWidth: 1 },
});
