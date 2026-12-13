import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { authService, UserProfile } from "@/src/services/auth";
import { db } from "@/src/db/store";

export default function Login() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { login, refresh, setCurrentUser, setUnlocked } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const { selectUserId } = useLocalSearchParams<{ selectUserId?: string }>();

  useEffect(() => {
    (async () => {
      const list = await authService.listUsers();
      setUsers(list);
      if (list.length > 0) {
        const target = list.find((u) => u.id === selectUserId) || list[0];
        setSelectedUser(target);
        setEmail(target.email);
        if (selectUserId) {
          setUsePassword(true); // Force password login on manual account switch
        }
      }
    })();
  }, [selectUserId]);

  async function handleLogin() {
    setLoading(true);
    try {
      if (selectedUser && !usePassword) {
        // Authenticating via PIN
        if (pin.length < 4) {
          Alert.alert("Required", "Please enter your 4-6 digit PIN.");
          setLoading(false);
          return;
        }
        const ok = await authService.verifyPin(selectedUser.id, pin);
        if (!ok) {
          Alert.alert("Authentication Failed", "Incorrect PIN.");
          setLoading(false);
          return;
        }
        // Start secure session
        await authService.startSession(selectedUser.id);
        db.setOwnerId(selectedUser.id);
        setCurrentUser(selectedUser);
        setUnlocked(true);
        await refresh();
        router.replace("/(tabs)");
      } else {
        // Authenticating via Password
        const targetEmail = selectedUser ? selectedUser.email : email;
        if (!targetEmail.trim()) {
          Alert.alert("Required", "Please enter your Email or Phone.");
          setLoading(false);
          return;
        }
        if (!password) {
          Alert.alert("Required", "Please enter your password.");
          setLoading(false);
          return;
        }
        await login(targetEmail, password);
        router.replace("/(tabs)");
      }
    } catch (err: any) {
      Alert.alert("Login Failed", err.message || "Invalid credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 40, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ marginBottom: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <View style={{ width: 32, height: 32, borderRadius: 8, borderWidth: 1.5, borderColor: theme.colors.primary, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="document-text-outline" size={18} color={theme.colors.primary} />
            </View>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 20 }}>
              LendBook
            </Text>
          </View>
          <View style={{ backgroundColor: "#0B192C", borderRadius: 18, padding: 20 }}>
            <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 22 }}>
              Welcome to LendBook
            </Text>
            <Text style={{ color: "#CBD5E1", fontFamily: theme.fonts.body, fontSize: 13, marginTop: 6, lineHeight: 19 }}>
              Your local-first finance vault for loans, payables, and family money.
            </Text>
          </View>
        </View>

        {/* Profiles section if users exist */}
        {users.length > 0 && (
          <View style={{ marginBottom: 24 }}>
            <Text style={[styles.sectionLabel, { color: theme.colors.textMuted, fontFamily: theme.fonts.medium }]}>
              Select Profile
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              {users.map((u) => {
                const isSelected = selectedUser?.id === u.id;
                return (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      setSelectedUser(u);
                      setEmail(u.email);
                      setPin("");
                      setPassword("");
                      setUsePassword(false);
                    }}
                    style={[
                      styles.profileCard,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.avatar, { backgroundColor: theme.colors.primary + (isSelected ? "22" : "11") }]}>
                      <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 16 }}>
                        {u.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13, marginTop: 8 }} numberOfLines={1}>
                      {u.name}
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 10 }} numberOfLines={1}>
                      {u.email}
                    </Text>
                  </Pressable>
                );
              })}
              
              {/* Register New Account Card */}
              <Pressable
                onPress={() => router.push("/onboarding")}
                style={[styles.profileCard, { backgroundColor: "transparent", borderStyle: "dashed", borderColor: theme.colors.border }]}
              >
                <View style={[styles.avatar, { backgroundColor: theme.colors.surface, borderStyle: "dashed", borderWidth: 1, borderColor: theme.colors.border }]}>
                  <Ionicons name="add" size={20} color={theme.colors.textSecondary} />
                </View>
                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginTop: 8 }}>
                  Add Account
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        )}

        {/* Login Form */}
        <View style={{ gap: 14 }}>
          {selectedUser && !usePassword ? (
            // Secure quick login via PIN for stored local profiles
            <View style={{ gap: 14 }}>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 15, marginBottom: 4 }}>
                Enter PIN to unlock {selectedUser.name}
              </Text>
              <FormField
                label="PIN (4-6 digits)"
                placeholder="••••"
                value={pin}
                onChangeText={(v) => setPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                testID="login-pin"
              />
              <PrimaryButton
                title={loading ? "Unlocking..." : "Unlock Dashboard"}
                icon="lock-open"
                onPress={handleLogin}
                disabled={loading}
                testID="login-submit-pin"
              />
              <Pressable onPress={() => setUsePassword(true)} style={{ marginTop: 8, alignItems: "center" }}>
                <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                  Use password instead
                </Text>
              </Pressable>
            </View>
          ) : (
            // Full email & password login (fallback or new profile)
            <View style={{ gap: 14 }}>
              {(!selectedUser || users.length === 0) && (
                <FormField
                  label="Email or Phone Number"
                  placeholder="e.g. anil@example.com"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  testID="login-email"
                />
              )}

              <FormField
                label="Password"
                placeholder="Enter password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                testID="login-password"
                rightAdornment={
                  <Pressable onPress={() => setShowPassword(!showPassword)}>
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  </Pressable>
                }
              />

              <PrimaryButton
                title={loading ? "Authenticating..." : "Unlock Dashboard"}
                icon="lock-open"
                onPress={handleLogin}
                disabled={loading}
                testID="login-submit"
              />

              {selectedUser && (
                <Pressable onPress={() => setUsePassword(false)} style={{ marginTop: 8, alignItems: "center" }}>
                  <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                    Use PIN unlock instead
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {users.length === 0 && (
          <Pressable onPress={() => router.push("/onboarding")} style={{ marginTop: 20, alignItems: "center" }}>
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 14 }}>
              Register new account
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, textAlign: "center" },
  sub: { fontSize: 13, textAlign: "center", marginTop: 4 },
  sectionLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
  profileCard: {
    width: 110,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
