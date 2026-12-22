import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform, Pressable, Modal, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { authService, UserProfile } from "@/src/services/auth";
import { db } from "@/src/db/store";
import { getSupabaseClient } from "@/src/lib/supabase";
import { pullFromSupabase, syncLocalToSupabase } from "@/src/services/cloudSync";
import { notifyUser } from "@/src/services/whatsappService";
import { LinearGradient } from "expo-linear-gradient";
import { SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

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
  const [usePassword, setUsePassword] = useState(true);
  const [loading, setLoading] = useState(false);
  const [recoverVisible, setRecoverVisible] = useState(false);
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverNewPass, setRecoverNewPass] = useState("");
  const [recoverNewPin, setRecoverNewPin] = useState("");
  const [deviceBackupModal, setDeviceBackupModal] = useState(false);
  const [deviceScan, setDeviceScan] = useState<{ keys: number; customers: number; loans: number; payments: number; json: string }>({
    keys: 0,
    customers: 0,
    loans: 0,
    payments: 0,
    json: "{}",
  });

  function scanDeviceLocalStorage() {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.localStorage) {
      return;
    }
    const rawMap: Record<string, any> = {};
    let customers = 0;
    let loans = 0;
    let payments = 0;

    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (k.includes("lend.") || k.includes("lendbook") || k.includes("auth.")) {
        const val = window.localStorage.getItem(k);
        if (!val) continue;
        try {
          const parsed = JSON.parse(val);
          rawMap[k] = parsed;
          if (k.includes("customers") && Array.isArray(parsed)) customers += parsed.length;
          if (k.includes("loans") && Array.isArray(parsed)) loans += parsed.length;
          if (k.includes("payments") && Array.isArray(parsed)) payments += parsed.length;
        } catch {
          rawMap[k] = val;
        }
      }
    }

    const payload = {
      app: "LendBook",
      recoveredAt: new Date().toISOString(),
      source: "iPhone-PWA-LocalStorage",
      counts: { customers, loans, payments },
      storage: rawMap,
    };

    setDeviceScan({
      keys: Object.keys(rawMap).length,
      customers,
      loans,
      payments,
      json: JSON.stringify(payload, null, 2),
    });
    setDeviceBackupModal(true);
  }

  const { selectUserId } = useLocalSearchParams<{ selectUserId?: string }>();

  useEffect(() => {
    (async () => {
      const list = await authService.listUsers();
      setUsers(list);
      if (list.length > 0) {
        const target = list.find((u) => u.id === selectUserId) || list[0];
        setSelectedUser(target);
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
        pullFromSupabase().then((r) => { if (r.ok) refresh(); }).catch(() => {});
        router.replace("/(tabs)");
      } else {
        // Authenticating via Cloud Email & Password (single unified Supabase account)
        const targetEmail = (email || selectedUser?.email || "").trim();
        if (!targetEmail) {
          notifyUser("Required", "Please enter your Cloud Email.");
          setLoading(false);
          return;
        }
        if (!password) {
          notifyUser("Required", "Please enter your password.");
          setLoading(false);
          return;
        }

        const supa = getSupabaseClient();
        if (supa) {
          const { data: supaAuth, error: supaErr } = await supa.auth.signInWithPassword({
            email: targetEmail,
            password,
          });
          if (supaErr || !supaAuth.user) {
            throw new Error(supaErr?.message || "Invalid LendBook System credentials.");
          }
          const supaUser = supaAuth.user;

          let localUser = users.find((u) => u.email.toLowerCase() === targetEmail.toLowerCase()) || null;
          if (!localUser) {
            localUser = await authService.registerUser(
              (supaUser?.user_metadata?.full_name as string) || "LendBook Admin",
              targetEmail,
              password,
              "1234"
            );
          } else {
            await authService.resetCredentials(localUser.id, password);
            await authService.startSession(localUser.id);
          }
          // Keep only the active single Cloud account locally (remove stale test profiles)
          await authService.saveUsers([localUser]);
          setUsers([localUser]);
          setSelectedUser(localUser);

          db.setOwnerId(localUser.id);
          setCurrentUser(localUser);
          setUnlocked(true);
          await syncLocalToSupabase().catch(() => {});
          await pullFromSupabase().catch(() => {});
          await refresh();
          router.replace("/(tabs)");
        } else {
          await login(targetEmail, password);
          router.replace("/(tabs)");
        }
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
        <LinearGradient
          colors={SCREEN_GRADIENTS.login}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 22, padding: 20, marginBottom: 20, overflow: "hidden" }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <Image
              source={require("@/assets/images/icon.png")}
              style={{ width: 34, height: 34, borderRadius: 10 }}
            />
            <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 19 }}>
              LendBook
            </Text>
          </View>
          <Text style={{ color: "#FFFFFF", fontFamily: theme.fonts.heading, fontSize: 25, lineHeight: 30 }}>
            Welcome to{"\n"}LendBook,
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.88)", fontFamily: theme.fonts.body, fontSize: 13.5, marginTop: 6 }}>
            Sign in with your LendBook System account.
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
            {[
              { icon: "layers-outline" as const, label: "Lend", bg: "#EDE9FE", fg: "#5B21B6" },
              { icon: "cash-outline" as const, label: "Borrow", bg: "#CCFBF1", fg: "#0F766E" },
              { icon: "shield-checkmark-outline" as const, label: "Track", bg: "#E0F2FE", fg: "#0369A1" },
            ].map((pill) => (
              <View key={pill.label} style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: pill.bg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                <Ionicons name={pill.icon} size={13} color={pill.fg} />
                <Text style={{ color: pill.fg, fontFamily: theme.fonts.headingSemi, fontSize: 11.5 }}>{pill.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Login Form (Single Cloud Account) */}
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
            // Unified System Cloud email & password login
            <View style={{ gap: 14 }}>
              <FormField
                label="System Email"
                placeholder="e.g. admin@lendbook.lk"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                testID="login-email"
              />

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
                title={loading ? "Signing in..." : "Sign In"}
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

          <Pressable
            onPress={() => {
              setRecoverEmail(selectedUser?.email || email || "");
              setRecoverVisible(true);
            }}
            style={{ marginTop: 14, alignItems: "center" }}
          >
            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
              Forgot Password or PIN?
            </Text>
          </Pressable>

          {Platform.OS === "web" && (
            <Pressable
              onPress={scanDeviceLocalStorage}
              style={{
                marginTop: 14,
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.colors.borderStrong,
                backgroundColor: theme.colors.surfaceElevated,
                alignItems: "center",
              }}
            >
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12.5 }}>
                Recover Old Device Data (No Login Needed)
              </Text>
            </Pressable>
          )}
        </View>

        <Modal visible={recoverVisible} transparent animationType="fade" onRequestClose={() => setRecoverVisible(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.65)", justifyContent: "center", padding: 20 }}>
            <View style={{ backgroundColor: theme.colors.surface, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.colors.border }}>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18, marginBottom: 6 }}>
                Recover Password / PIN
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12.5, marginBottom: 14 }}>
                Reset your local vault password & PIN, or send a Supabase cloud reset email.
              </Text>
              <FormField label="Registered Email / Phone" value={recoverEmail} onChangeText={setRecoverEmail} autoCapitalize="none" />
              <FormField label="New Password (for local reset)" value={recoverNewPass} onChangeText={setRecoverNewPass} secureTextEntry placeholder="Min 4 characters" />
              <FormField label="New PIN (4-6 digits, optional)" value={recoverNewPin} onChangeText={(v) => setRecoverNewPin(v.replace(/[^0-9]/g, "").slice(0, 6))} keyboardType="number-pad" secureTextEntry />
              <PrimaryButton
                title="Reset Local Password & PIN"
                onPress={async () => {
                  const match = users.find((u) => u.email.toLowerCase() === recoverEmail.trim().toLowerCase());
                  if (!match) {
                    Alert.alert("Not Found", "No local profile matches that email/phone.");
                    return;
                  }
                  if (recoverNewPass.length < 4) {
                    Alert.alert("Invalid", "Enter a new password (at least 4 characters).");
                    return;
                  }
                  await authService.resetCredentials(match.id, recoverNewPass, recoverNewPin);
                  setRecoverVisible(false);
                  setRecoverNewPass("");
                  setRecoverNewPin("");
                  Alert.alert("Success", "Password & PIN updated! You can now sign in.");
                }}
              />
              <View style={{ height: 10 }} />
              <PrimaryButton
                title="Send Cloud Reset Email"
                variant="secondary"
                onPress={async () => {
                  const client = getSupabaseClient();
                  if (!client || !recoverEmail.trim()) {
                    Alert.alert("Required", "Enter your cloud email address.");
                    return;
                  }
                  const { error } = await client.auth.resetPasswordForEmail(recoverEmail.trim());
                  Alert.alert(error ? "Error" : "Email Sent", error ? error.message : `Reset link sent to ${recoverEmail.trim()}`);
                }}
              />
              <View style={{ height: 10 }} />
              <PrimaryButton title="Cancel" variant="ghost" onPress={() => setRecoverVisible(false)} />
            </View>
          </View>
        </Modal>

        <Modal visible={deviceBackupModal} transparent animationType="fade" onRequestClose={() => setDeviceBackupModal(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.7)", justifyContent: "center", padding: 20 }}>
            <View style={{ backgroundColor: theme.colors.surface, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.colors.border }}>
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18, marginBottom: 6 }}>
                Device Local Data Recovery
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, marginBottom: 14 }}>
                {deviceScan.keys > 0
                  ? `Found ${deviceScan.keys} saved keys on this iPhone (${deviceScan.customers} customers, ${deviceScan.loans} loans, ${deviceScan.payments} payments).`
                  : "No local LendBook records were found in this browser/Home Screen app storage."}
              </Text>
              {deviceScan.keys > 0 && (
                <>
                  <PrimaryButton
                    title="Download Backup (.json)"
                    icon="download-outline"
                    onPress={() => {
                      if (typeof window === "undefined" || typeof document === "undefined") return;
                      const blob = new Blob([deviceScan.json], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `lendbook-iphone-recovery-${new Date().toISOString().slice(0, 10)}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      setTimeout(() => URL.revokeObjectURL(url), 4000);
                    }}
                  />
                  <View style={{ height: 10 }} />
                  <PrimaryButton
                    title="Share / Save to Files (iPhone)"
                    icon="share-outline"
                    variant="secondary"
                    onPress={async () => {
                      try {
                        if (typeof navigator !== "undefined" && (navigator as any).share) {
                          const file = new File([deviceScan.json], `lendbook-iphone-recovery.json`, { type: "application/json" });
                          if ((navigator as any).canShare?.({ files: [file] })) {
                            await (navigator as any).share({ title: "LendBook iPhone Backup", files: [file] });
                            return;
                          }
                          await (navigator as any).share({ title: "LendBook iPhone Backup", text: deviceScan.json });
                          return;
                        }
                        if (typeof navigator !== "undefined" && navigator.clipboard) {
                          await navigator.clipboard.writeText(deviceScan.json);
                          notifyUser("Copied", "Backup JSON copied to clipboard!");
                        }
                      } catch {
                        // user cancelled share
                      }
                    }}
                  />
                  <View style={{ height: 10 }} />
                </>
              )}
              <PrimaryButton title="Close" variant="ghost" onPress={() => setDeviceBackupModal(false)} />
            </View>
          </View>
        </Modal>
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
