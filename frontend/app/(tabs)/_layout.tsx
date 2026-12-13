import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";

const iconDashboard = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "grid" : "grid-outline"} size={props.size} color={props.color} />
);
const iconCustomers = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "people" : "people-outline"} size={props.size} color={props.color} />
);
const iconBorrowed = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "trending-down" : "trending-down-outline"} size={props.size} color={props.color} />
);
const iconFamily = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "heart" : "heart-outline"} size={props.size} color={props.color} />
);
const iconAssets = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "wallet" : "wallet-outline"} size={props.size} color={props.color} />
);
const iconDue = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "time" : "time-outline"} size={props.size} color={props.color} />
);
const iconReports = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "bar-chart" : "bar-chart-outline"} size={props.size} color={props.color} />
);
const iconSettings = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "settings" : "settings-outline"} size={props.size} color={props.color} />
);
const iconMore = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "ellipsis-horizontal" : "ellipsis-horizontal-outline"} size={props.size} color={props.color} />
);

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarActiveBackgroundColor: colors.mintSoft,
        tabBarItemStyle: {
          borderRadius: 12,
          marginHorizontal: 4,
          marginVertical: 4,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 6,
          paddingBottom: 10,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: "PlusJakartaSans_500Medium",
          fontSize: 10,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard", tabBarIcon: iconDashboard }} />
      <Tabs.Screen name="customers" options={{ title: "Customers", tabBarIcon: iconCustomers }} />
      <Tabs.Screen name="borrowed" options={{ title: "Borrowed", tabBarIcon: iconBorrowed }} />
      <Tabs.Screen name="reports" options={{ title: "Reports", tabBarIcon: iconReports }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: iconMore }} />
      
      {/* Hidden sub-tabs but registered for routing */}
      <Tabs.Screen name="family" options={{ href: null }} />
      <Tabs.Screen name="assets" options={{ href: null }} />
      <Tabs.Screen name="due" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}
