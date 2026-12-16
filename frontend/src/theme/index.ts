import { useColorScheme } from "react-native";

export type ThemeMode = "light" | "dark";

const dark = {
  background: "#0B1120",
  surface: "#141C2F",
  surfaceElevated: "#1E293B",
  primary: "#10B981",
  primaryHover: "#059669",
  accentGold: "#FBBF24",
  textPrimary: "#F8FAFC",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  border: "#1E293B",
  borderStrong: "#334155",
  danger: "#E11D48",
  warning: "#F59E0B",
  status: {
    active: "#10B981",
    due_today: "#F59E0B",
    overdue: "#E11D48",
    partial: "#F59E0B",
    settled: "#64748B",
    blacklisted: "#7F1D1D",
  },
};

const light = {
  background: "#F5F7FB",
  surface: "#FFFFFF",
  surfaceElevated: "#EEF2F9",
  primary: "#067A52",
  primaryHover: "#056343",
  mintSoft: "#E6F6EF",
  navyHero: "#0B192C",
  accentGold: "#D97706",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#64748B",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  danger: "#DC2626",
  warning: "#D97706",
  status: {
    active: "#067A52",
    due_today: "#D97706",
    overdue: "#DC2626",
    partial: "#D97706",
    settled: "#64748B",
    blacklisted: "#7F1D1D",
  },
};

export const palette = { dark, light };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const fonts = {
  heading: "PlusJakartaSans_700Bold",
  headingSemi: "PlusJakartaSans_600SemiBold",
  body: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  mono: "JetBrainsMono_700Bold",
  monoRegular: "JetBrainsMono_400Regular",
};

export type Theme = {
  mode: ThemeMode;
  colors: typeof light;
  spacing: typeof spacing;
  radius: typeof radius;
  fonts: typeof fonts;
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const mode: ThemeMode = scheme === "dark" ? "light" : "light";
  return {
    mode,
    colors: light,
    spacing,
    radius,
    fonts,
  };
}
