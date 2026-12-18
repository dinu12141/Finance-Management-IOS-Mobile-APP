import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark";
export type AppThemeId = "clean-light" | "ocean-light" | "royal-light" | "emerald-dark" | "ocean-dark";

const dark = {
  background: "#0B1120",
  surface: "#141C2F",
  surfaceElevated: "#1E293B",
  primary: "#10B981",
  primaryHover: "#059669",
  mintSoft: "#064E3B",
  navyHero: "#070C17",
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

const oceanDark = {
  ...dark,
  background: "#060D1A",
  surface: "#0D1A30",
  surfaceElevated: "#132340",
  primary: "#0EA5E9",
  primaryHover: "#0284C7",
  border: "#172742",
  borderStrong: "#274069",
  status: {
    ...dark.status,
    active: "#0EA5E9",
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

const oceanLight = {
  ...light,
  primary: "#0284C7",
  primaryHover: "#0369A1",
  mintSoft: "#E0F2FE",
  status: {
    ...light.status,
    active: "#0284C7",
  },
};

const royalLight = {
  ...light,
  primary: "#7C3AED",
  primaryHover: "#6D28D9",
  mintSoft: "#EDE9FE",
  status: {
    ...light.status,
    active: "#7C3AED",
  },
};

export const MOBILE_THEMES: Array<{
  id: AppThemeId;
  label: string;
  mode: ThemeMode;
  swatch: string;
  colors: typeof light;
}> = [
  { id: "clean-light", label: "Emerald Light", mode: "light", swatch: "#067A52", colors: light },
  { id: "ocean-light", label: "Ocean Blue", mode: "light", swatch: "#0284C7", colors: oceanLight },
  { id: "royal-light", label: "Royal Violet", mode: "light", swatch: "#7C3AED", colors: royalLight },
  { id: "emerald-dark", label: "Midnight Emerald", mode: "dark", swatch: "#10B981", colors: dark },
  { id: "ocean-dark", label: "Midnight Ocean", mode: "dark", swatch: "#0EA5E9", colors: oceanDark },
];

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
  id: AppThemeId;
  mode: ThemeMode;
  colors: typeof light;
  spacing: typeof spacing;
  radius: typeof radius;
  fonts: typeof fonts;
};

const THEME_STORAGE_KEY = "lendbook.mobile_theme";
let currentThemeId: AppThemeId = "clean-light";
let hydrated = false;
const listeners = new Set<(id: AppThemeId) => void>();

export async function setAppThemeId(id: AppThemeId) {
  currentThemeId = id;
  hydrated = true;
  listeners.forEach((fn) => fn(id));
  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore
  }
}

export function getAppThemeId(): AppThemeId {
  return currentThemeId;
}

export function useTheme(): Theme {
  const [themeId, setThemeId] = useState<AppThemeId>(currentThemeId);

  useEffect(() => {
    listeners.add(setThemeId);
    if (!hydrated) {
      hydrated = true;
      AsyncStorage.getItem(THEME_STORAGE_KEY)
        .then((saved) => {
          if (saved && MOBILE_THEMES.some((t) => t.id === saved)) {
            currentThemeId = saved as AppThemeId;
            listeners.forEach((fn) => fn(currentThemeId));
          }
        })
        .catch(() => {});
    }
    return () => {
      listeners.delete(setThemeId);
    };
  }, []);

  const entry = MOBILE_THEMES.find((t) => t.id === themeId) || MOBILE_THEMES[0];
  return {
    id: entry.id,
    mode: entry.mode,
    colors: entry.colors,
    spacing,
    radius,
    fonts,
  };
}
