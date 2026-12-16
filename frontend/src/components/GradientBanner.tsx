import React from "react";
import { View, Text, Pressable, StyleSheet, ViewStyle, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";

export const SCREEN_GRADIENTS = {
  login: ["#4F46E5", "#7C3AED", "#0D9488"] as const,
  dashboard: ["#047857", "#0D9488", "#06B6D4"] as const,
  customers: ["#1D4ED8", "#2563EB", "#06B6D4"] as const,
  newCustomer: ["#2563EB", "#7C3AED", "#EC4899"] as const,
  borrowed: ["#B91C1C", "#E11D48", "#FB7185"] as const,
  newBorrowed: ["#F97316", "#EC4899", "#8B5CF6"] as const,
  reports: ["#4338CA", "#7C3AED", "#9333EA"] as const,
  more: ["#4F46E5", "#9333EA", "#EC4899"] as const,
  accounts: ["#1D4ED8", "#2563EB", "#3B82F6"] as const,
  expenses: ["#F59E0B", "#EC4899", "#A855F7"] as const,
  assets: ["#6D28D9", "#7C3AED", "#9333EA"] as const,
  family: ["#9D174D", "#DB2777", "#C026D3"] as const,
  due: ["#0F766E", "#0D9488", "#14B8A6"] as const,
  settings: ["#4F46E5", "#7C3AED", "#DB2777"] as const,
  newLoan: ["#0D9488", "#06B6D4", "#6366F1"] as const,
};

type BrandTopBarProps = {
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightContent?: React.ReactNode;
  accentColor?: string;
};

export function BrandTopBar({ subtitle, showBack, onBack, rightContent, accentColor = "#4F46E5" }: BrandTopBarProps) {
  const theme = useTheme();
  return (
    <View style={styles.topBar}>
      <View style={styles.brandLeft}>
        {showBack && (
          <Pressable
            onPress={onBack || (() => router.back())}
            style={[styles.iconCircle, { backgroundColor: "#EEF2FF", marginRight: 10 }]}
          >
            <Ionicons name="arrow-back" size={18} color={theme.colors.textPrimary} />
          </Pressable>
        )}
        <Image
          source={require("@/assets/images/icon.png")}
          style={{ width: 32, height: 32, borderRadius: 10, marginRight: 9 }}
        />
        <View>
          <Text style={[styles.brandName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
            LendBook
          </Text>
          {subtitle ? (
            <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 11, marginTop: -2 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.brandRight}>{rightContent}</View>
    </View>
  );
}

type GradientBannerProps = {
  colors: readonly [string, string, ...string[]];
  icon?: keyof typeof Ionicons.glyphMap;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  style?: ViewStyle;
};

export function GradientBanner({ colors, icon, eyebrow, title, subtitle, children, style }: GradientBannerProps) {
  const theme = useTheme();
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.banner, style]}
    >
      <View style={styles.arcOne} />
      <View style={styles.arcTwo} />
      <View style={styles.bannerHeader}>
        {icon && (
          <View style={styles.bannerIconBox}>
            <Ionicons name={icon} size={22} color="#FFFFFF" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <Text style={[styles.eyebrow, { fontFamily: theme.fonts.headingSemi }]}>{eyebrow}</Text>
          ) : null}
          <Text style={[styles.bannerTitle, { fontFamily: theme.fonts.heading }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.bannerSub, { fontFamily: theme.fonts.body }]}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {children}
    </LinearGradient>
  );
}

type PastelStatCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
};

export function PastelStatCard({ icon, iconColor, iconBg, label, value, valueColor, onPress }: PastelStatCardProps) {
  const theme = useTheme();
  const content = (
    <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 11.5 }} numberOfLines={1}>
          {label}
        </Text>
        <Text
          style={{
            color: valueColor || theme.colors.textPrimary,
            fontFamily: theme.fonts.heading,
            fontSize: 16,
            marginTop: 2,
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
    </View>
  );
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={{ flex: 1 }}>
        {content}
      </Pressable>
    );
  }
  return <View style={{ flex: 1 }}>{content}</View>;
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  brandLeft: { flexDirection: "row", alignItems: "center" },
  brandRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  logoMark: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  brandName: { fontSize: 19, letterSpacing: -0.3 },
  banner: {
    borderRadius: 22,
    padding: 18,
    overflow: "hidden",
    position: "relative",
    marginBottom: 16,
    shadowColor: "#1E1B4B",
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  arcOne: {
    position: "absolute",
    right: -30,
    top: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.18)",
  },
  arcTwo: {
    position: "absolute",
    right: 20,
    bottom: -55,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  bannerHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  bannerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  bannerTitle: { color: "#FFFFFF", fontSize: 22, letterSpacing: -0.3 },
  bannerSub: { color: "rgba(255,255,255,0.88)", fontSize: 12.5, marginTop: 2 },
  statCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
