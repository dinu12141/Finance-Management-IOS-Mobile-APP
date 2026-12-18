import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Switch, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as LocalAuthentication from "expo-local-authentication";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";

import { router } from "expo-router";
import { MOBILE_THEMES, setAppThemeId, useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { generateSalt, hashPin, verifyPin } from "@/src/services/pin";
import { rescheduleAll, ensurePermission, cancelAll } from "@/src/services/notifications";
import { authService, UserProfile } from "@/src/services/auth";
import { pullFromSupabase, syncLocalToSupabase } from "@/src/services/cloudSync";
import { createMobileCloudBackup } from "@/src/services/cloudBackup";
import { notifyUser } from "@/src/services/whatsappService";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

export default function Settings() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, saveSettings, setUnlocked, refresh, loans, customers, payments, logout, switchAccount, currentUser } = useApp();
  const [currency, setCurrency] = useState(settings.currency);
  const [currencyCode, setCurrencyCode] = useState(settings.currencyCode);
  const [defaultRate, setDefaultRate] = useState(String(settings.defaultInterestRate));
  const [name, setName] = useState(settings.lenderName);
  const [autoLockSeconds, setAutoLockSeconds] = useState(String(settings.autoLockSeconds ?? 120));
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [otherUsers, setOtherUsers] = useState<UserProfile[]>([]);
  const [cloudEmail, setCloudEmail] = useState("admin@lendbook.lk");
  const [cloudPass, setCloudPass] = useState("");
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudBackingUp, setCloudBackingUp] = useState(false);

  useEffect(() => {
    (async () => {
      const all = await authService.listUsers();
      setOtherUsers(all.filter((u) => u.id !== currentUser?.id));
    })();
  }, [currentUser]);

  useEffect(() => {
    if (settings) {
      setCurrency(settings.currency);
      setCurrencyCode(settings.currencyCode);
      setDefaultRate(String(settings.defaultInterestRate));
      setName(settings.lenderName);
      setAutoLockSeconds(String(settings.autoLockSeconds ?? 120));
    }
  }, [settings]);

  async function saveBasic() {
    await saveSettings({
      ...settings,
      currency,
      currencyCode,
      defaultInterestRate: Number(defaultRate) || 0,
      lenderName: name,
    });
    Alert.alert("Saved", "Settings updated");
  }

  async function updateAutoLock(v: string) {
    const clean = v.replace(/[^0-9]/g, "");
    setAutoLockSeconds(clean);
    const secs = Number(clean) || 120;
    await saveSettings({
      ...settings,
      autoLockSeconds: secs,
    });
  }

  async function changePin() {
    // If PIN is already set, validate the current PIN first
    if (settings.pinHash && settings.pinSalt) {
      if (!currentPin) {
        Alert.alert("Required", "Please enter your current PIN");
        return;
      }
      if (!verifyPin(currentPin, settings.pinSalt, settings.pinHash)) {
        Alert.alert("Wrong PIN", "Current PIN is incorrect");
        return;
      }
    }

    // Validate new PIN
    if (newPin.length < 4) {
      Alert.alert("PIN too short", "Use at least 4 digits");
      return;
    }

    const salt = generateSalt();
    const hash = hashPin(newPin, salt);
    const hasExisting = !!settings.pinHash;
    await saveSettings({ ...settings, pinHash: hash, pinSalt: salt });
    setCurrentPin("");
    setNewPin("");
    Alert.alert("Done", hasExisting ? "PIN updated" : "PIN set successfully");
  }

  async function toggleBiometric(val: boolean) {
    if (val) {
      if (Platform.OS === "web") {
        Alert.alert("Not available", "Biometric authentication is not supported in the web browser.");
        return;
      }
      try {
        const hw = await LocalAuthentication.hasHardwareAsync();
        if (!hw) {
          Alert.alert("Not supported", "This device does not support Face ID or Touch ID.");
          return;
        }

        const enrolled = await LocalAuthentication.isEnrolledAsync();
        if (!enrolled) {
          Alert.alert(
            "Note",
            "Face ID / Touch ID is supported but not enrolled on this device. Please register biometrics in your iPhone settings."
          );
        }

        await saveSettings({ ...settings, biometricEnabled: true });
      } catch (err) {
        Alert.alert("Error", "Could not set up biometric authentication: " + String(err));
      }
    } else {
      await saveSettings({ ...settings, biometricEnabled: false });
    }
  }

  async function toggleDevicePasscodeFallback(val: boolean) {
    await saveSettings({ ...settings, devicePasscodeFallback: val });
  }

  async function toggleRequirePinAfterBioFailure(val: boolean) {
    await saveSettings({ ...settings, requirePinAfterBioFailure: val });
  }

  async function exportBackup() {
    try {
      const json = await db.exportAll();
      const filename = `lendbook-backup-${new Date().toISOString().slice(0, 10)}.json`;

      if (Platform.OS === "web") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }

      const path = FileSystem.documentDirectory + filename;
      await FileSystem.writeAsStringAsync(path, json, { encoding: "utf8" });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(path, {
          mimeType: "application/json",
          dialogTitle: "Save LendBook Backup",
          UTI: "public.json",
        });
      } else {
        Alert.alert("Backup Saved", `Saved locally to: ${path}`);
      }
    } catch (e) {
      Alert.alert("Export failed", String(e));
    }
  }

  async function importBackup() {
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (r.canceled || !r.assets?.[0]) return;
      const uri = r.assets[0].uri;
      
      let text = "";
      if (Platform.OS === "web") {
        const response = await fetch(uri);
        text = await response.text();
      } else {
        text = await FileSystem.readAsStringAsync(uri, { encoding: "utf8" });
      }
      
      // Validate backup file contents
      let isValid = false;
      try {
        const parsed = JSON.parse(text);
        if (parsed && (parsed.customers || parsed.loans || parsed.payments)) {
          isValid = true;
        }
      } catch {
        isValid = false;
      }

      if (!isValid) {
        Alert.alert("Invalid file", "The selected file is not a valid LendBook JSON backup.");
        return;
      }

      if (Platform.OS === "web") {
        const ok = window.confirm("Restore backup?\n\nThis will replace ALL current customers, loans, payments, and settings with the contents of the backup file. Current data will be overwritten.");
        if (ok) {
          const success = await db.importAll(text);
          if (success) {
            await refresh();
            window.alert("Backup restored successfully. The app will reload now.");
            router.replace("/(tabs)");
          } else {
            window.alert("Import Failed: Failed to restore backup data.");
          }
        }
        return;
      }

      Alert.alert(
        "Restore backup?",
        "This will replace ALL current customers, loans, payments, and settings with the contents of the backup file. Current data will be overwritten.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore & Restart",
            style: "destructive",
            onPress: async () => {
              const ok = await db.importAll(text);
              if (ok) {
                await refresh();
                Alert.alert("Restored", "Backup restored successfully. The app will reload now.", [
                  {
                    text: "OK",
                    onPress: () => {
                      router.replace("/(tabs)");
                    }
                  }
                ]);
              } else {
                Alert.alert("Import Failed", "Failed to restore backup data.");
              }
            },
          },
        ]
      );
    } catch (e) {
      Alert.alert("Import failed", String(e));
    }
  }

  async function toggleNotifications(val: boolean) {
    const next = { ...settings, notificationsEnabled: val };
    if (val) {
      const ok = await ensurePermission();
      if (!ok) {
        Alert.alert("Permission denied", "Enable notifications in system settings to receive due reminders.");
        return;
      }
    } else {
      await cancelAll();
    }
    await saveSettings(next);
    if (val) {
      const count = await rescheduleAll(loans, customers, payments, next);
      Alert.alert("Reminders set", `${count} due reminder${count === 1 ? "" : "s"} scheduled.`);
    }
  }

  async function rescheduleNow() {
    const ok = await ensurePermission();
    if (!ok) {
      Alert.alert("Permission needed", "Allow notifications first.");
      return;
    }
    const count = await rescheduleAll(loans, customers, payments, settings);
    Alert.alert("Reminders", `${count} reminder${count === 1 ? "" : "s"} scheduled.`);
  }

  function confirmClear() {
    const title = "Clear all loan data?";
    const message = "This will permanently delete all customers, loans, and payments. Your PIN, profile, and security settings will not be affected.";

    if (Platform.OS === "web") {
      const ok = window.confirm(`${title}\n\n${message}`);
      if (ok) {
        (async () => {
          await db.clearAll();
          await refresh();
          window.alert("Cleared: All customers, loans, and payments have been deleted.");
        })();
      }
      return;
    }

    Alert.alert(
      title,
      message,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Data",
          style: "destructive",
          onPress: async () => {
            await db.clearAll();
            await refresh();
            Alert.alert("Cleared", "All customers, loans, and payments have been deleted.");
          },
        },
      ]
    );
  }

  async function handleLogout() {
    if (Platform.OS === "web") {
      await logout();
      router.replace("/login");
      return;
    }
    Alert.alert(
      "Confirm Sign Out",
      "Are you sure you want to sign out? Your session will be cleared, but your financial data will be kept safely on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/login");
          },
        },
      ]
    );
  }

  function lockNow() {
    setUnlocked(false);
    router.replace("/lock");
  }

  function rowSwitch(label: string, value: boolean, onChange: (v: boolean) => void, testID?: string) {
    return (
      <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 15 }}>{label}</Text>
        <Switch
          value={value}
          onValueChange={onChange}
          testID={testID}
          trackColor={{ false: theme.colors.borderStrong, true: theme.colors.primary }}
          thumbColor="#fff"
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, padding: 20, paddingBottom: 120 }}
    >
      <BrandTopBar accentColor="#7C3AED" />
      <GradientBanner
        colors={SCREEN_GRADIENTS.settings}
        icon="settings-outline"
        title="Settings"
        subtitle="Manage your profile, currency, and security"
      />

      <Section title="Account & Profiles" theme={theme}>
        <View style={{ marginBottom: 12 }}>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 13, fontFamily: theme.fonts.medium }}>
            Logged in as: <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi }}>{currentUser?.name}</Text>
          </Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: 12, fontFamily: theme.fonts.body, marginTop: 2 }}>
            {currentUser?.email}
          </Text>
        </View>

        <PrimaryButton
          title="Sign Out"
          icon="log-out-outline"
          onPress={handleLogout}
          variant="danger"
          testID="sign-out"
        />
      </Section>

      <Section title="Color Theme & Appearance" theme={theme}>
        <Text style={{ color: theme.colors.textSecondary, fontSize: 12.5, marginBottom: 12 }}>
          Choose your preferred color theme for the app:
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {MOBILE_THEMES.map((t) => {
            const active = theme.id === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setAppThemeId(t.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? t.swatch : theme.colors.borderStrong,
                  backgroundColor: active ? theme.colors.surfaceElevated : theme.colors.surface,
                }}
              >
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: t.swatch }} />
                <Text style={{ color: theme.colors.textPrimary, fontFamily: active ? theme.fonts.headingSemi : theme.fonts.medium, fontSize: 12.5 }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title="Profile" theme={theme}>
        <FormField label="Lender name" value={name} onChangeText={setName} testID="set-name" />
        <FormField label="Currency symbol" value={currency} onChangeText={setCurrency} testID="set-currency-symbol" />
        <FormField label="Currency code" value={currencyCode} onChangeText={setCurrencyCode} autoCapitalize="characters" testID="set-currency-code" />
        <FormField label="Default interest rate (%)" value={defaultRate} onChangeText={setDefaultRate} keyboardType="decimal-pad" testID="set-default-rate" />
        <PrimaryButton title="Save profile" onPress={saveBasic} testID="save-profile" />
      </Section>

      <Section title="Security" theme={theme}>
        {rowSwitch("Biometric unlock (Face ID / Touch ID)", settings.biometricEnabled, toggleBiometric, "set-biometric")}
        {rowSwitch("Use Device Passcode Fallback", !!settings.devicePasscodeFallback, toggleDevicePasscodeFallback, "set-passcode-fallback")}
        {rowSwitch("Require PIN after failed biometrics", !!settings.requirePinAfterBioFailure, toggleRequirePinAfterBioFailure, "set-require-pin-failure")}
        
        <FormField
          label="Auto-lock time (seconds)"
          value={autoLockSeconds}
          onChangeText={updateAutoLock}
          keyboardType="number-pad"
          testID="set-auto-lock"
        />

        {settings.pinHash ? (
          <FormField
            label="Current PIN"
            value={currentPin}
            onChangeText={(v) => setCurrentPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
            secureTextEntry
            keyboardType="number-pad"
            testID="set-current-pin"
          />
        ) : null}
        <FormField
          label={settings.pinHash ? "New PIN" : "Set PIN (4-6 digits)"}
          value={newPin}
          onChangeText={(v) => setNewPin(v.replace(/[^0-9]/g, "").slice(0, 6))}
          secureTextEntry
          keyboardType="number-pad"
          testID="set-new-pin"
        />
        <PrimaryButton title={settings.pinHash ? "Change PIN" : "Set PIN"} onPress={changePin} variant="secondary" testID="change-pin" />
        <View style={{ height: 12 }} />
        <PrimaryButton title="Lock app now" icon="lock-closed" onPress={lockNow} variant="ghost" testID="lock-now" />
      </Section>

      <Section title="Reminders" theme={theme}>
        {rowSwitch("Due-date notifications", settings.notificationsEnabled, toggleNotifications, "set-notifications")}
        <PrimaryButton title="Reschedule reminders now" icon="notifications" variant="secondary" onPress={rescheduleNow} testID="reschedule-now" />
      </Section>

      <Section title="Supabase Cloud Sync" theme={theme}>
        <FormField label="Cloud Email" value={cloudEmail} onChangeText={setCloudEmail} autoCapitalize="none" keyboardType="email-address" />
        <FormField label="Cloud Password" value={cloudPass} onChangeText={setCloudPass} secureTextEntry placeholder="Enter Supabase password" />
        <PrimaryButton
          title={cloudSyncing ? "Syncing..." : "Pull Cloud Data to Mobile"}
          icon="cloud-download"
          disabled={cloudSyncing}
          onPress={async () => {
            setCloudSyncing(true);
            try {
              const res = await pullFromSupabase(cloudEmail, cloudPass);
              await refresh();
              Alert.alert(res.ok ? "Synced" : "Error", res.message);
            } finally {
              setCloudSyncing(false);
            }
          }}
        />
        <View style={{ height: 10 }} />
        <PrimaryButton
          title={cloudSyncing ? "Syncing..." : "Push Mobile Data to Cloud"}
          icon="cloud-upload"
          variant="secondary"
          disabled={cloudSyncing}
          onPress={async () => {
            setCloudSyncing(true);
            try {
              const res = await syncLocalToSupabase(cloudEmail, cloudPass);
              Alert.alert(res.ok ? "Synced" : "Error", res.message);
            } finally {
              setCloudSyncing(false);
            }
          }}
        />
      </Section>

      <Section title="Data & Cloud Backup Storage" theme={theme}>
        <PrimaryButton
          title={cloudBackingUp ? "Backing up to Cloud..." : "Backup to Cloud Storage (Separate)"}
          icon="cloud-done"
          disabled={cloudBackingUp}
          onPress={async () => {
            setCloudBackingUp(true);
            try {
              const res = await createMobileCloudBackup();
              notifyUser(res.ok ? "Cloud Backup Saved" : "Backup Failed", res.message);
            } finally {
              setCloudBackingUp(false);
            }
          }}
          testID="cloud-backup"
        />
        <View style={{ height: 12 }} />
        <PrimaryButton title="Export backup (JSON)" icon="cloud-upload" onPress={exportBackup} variant="secondary" testID="export-backup" />
        <View style={{ height: 12 }} />
        <PrimaryButton title="Import backup file" icon="cloud-download" onPress={importBackup} variant="secondary" testID="import-backup" />
        <View style={{ height: 12 }} />
        <PrimaryButton title="Clear all loan data" icon="trash" onPress={confirmClear} variant="danger" testID="clear-data" />
      </Section>

      <Section title="About" theme={theme}>
        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 20 }}>
          LendBook is a personal record-keeping app. It does not transmit any data over the network — everything is stored on your device. You are responsible for complying with lending and interest rate laws in your jurisdiction.
        </Text>
      </Section>
    </ScrollView>
  );
}

function Section({ title, children, theme }: { title: string; children: React.ReactNode; theme: ReturnType<typeof useTheme> }) {
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
        borderWidth: 1,
        borderRadius: 20,
        padding: 16,
        marginBottom: 16,
      }}
    >
      <Text style={{ color: theme.colors.textSecondary, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", fontFamily: theme.fonts.medium, marginBottom: 12 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
});
