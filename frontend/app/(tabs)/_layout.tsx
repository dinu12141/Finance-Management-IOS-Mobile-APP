import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "react-native";
import { palette } from "@/src/theme";

const iconDashboard = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "grid" : "grid-outline"} size={props.size} color={props.color} />
);
const iconCustomers = (props: { focused: boolean; color: string; size: number }) => (
  <Ionicons name={props.focused ? "people" : "people-outline"} size={props.size} color={props.color} />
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

export default function TabsLayout() {
  const scheme = useColorScheme();
  const colors = scheme === "light" ? palette.light : palette.dark;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          height: 76,
          paddingTop: 8,
          paddingBottom: 18,
        },
        tabBarLabelStyle: {
          fontFamily: "PlusJakartaSans_500Medium",
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard", tabBarIcon: iconDashboard }} />
      <Tabs.Screen name="customers" options={{ title: "Customers", tabBarIcon: iconCustomers }} />
      <Tabs.Screen name="due" options={{ title: "Due", tabBarIcon: iconDue }} />
      <Tabs.Screen name="reports" options={{ title: "Reports", tabBarIcon: iconReports }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: iconSettings }} />
    </Tabs>
  );
}
