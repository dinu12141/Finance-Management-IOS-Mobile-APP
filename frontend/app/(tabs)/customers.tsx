import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { CustomerRow } from "@/src/components/CustomerRow";
import { EmptyState } from "@/src/components/EmptyState";
import { FAB } from "@/src/components/FAB";
import { summarizeLoan } from "@/src/services/interest";

const EMPTY_IMG = "https://static.prod-images.emergentagent.com/jobs/baff8fc0-9030-46ea-9d34-755fb9757d98/images/b09bc43d8dfa23522383b17a5baed9af169dcf7045f8eb371bb0a6e06486ef1c.png";

type Filter = "all" | "active" | "completed" | "blacklisted";

export default function Customers() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, settings } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const enriched = useMemo(() => {
    return customers.map((c) => {
      const cLoans = loans.filter((l) => l.customerId === c.id);
      const pending = cLoans
        .filter((l) => l.status === "active")
        .reduce((sum, l) => {
          const ps = payments.filter((p) => p.loanId === l.id);
          return sum + summarizeLoan(l, ps).totalOutstanding;
        }, 0);
      const status = pending > 0 ? "active" : c.status === "blacklisted" ? "blacklisted" : "completed";
      return { c, pending, status };
    });
  }, [customers, loans, payments]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return enriched.filter(({ c, status }) => {
      if (filter !== "all" && status !== filter) return false;
      if (!ql) return true;
      return (
        c.name.toLowerCase().includes(ql) ||
        c.phone.includes(ql) ||
        (c.nic ?? "").toLowerCase().includes(ql)
      );
    });
  }, [enriched, q, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 12 }}>
        <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
          LendBook
        </Text>
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 28, marginTop: 2 }}>
          Customers
        </Text>
        <View style={[styles.search, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            placeholder="Search by name, phone, NIC"
            placeholderTextColor={theme.colors.textMuted}
            value={q}
            onChangeText={setQ}
            testID="customers-search"
            style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.body, paddingHorizontal: 8, fontSize: 14 }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 12 }}>
          {([
            { v: "all", l: `All (${enriched.length})` },
            { v: "active", l: "Active" },
            { v: "completed", l: "Completed" },
            { v: "blacklisted", l: "Blacklisted" },
          ] as { v: Filter; l: string }[]).map((opt) => {
            const sel = filter === opt.v;
            return (
              <Pressable
                key={opt.v}
                onPress={() => setFilter(opt.v)}
                testID={`filter-${opt.v}`}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: sel ? theme.colors.primary : theme.colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: sel ? theme.colors.primary : theme.colors.border,
                }}
              >
                <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                  {opt.l}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        {filtered.length === 0 ? (
          <EmptyState
            image={EMPTY_IMG}
            title={customers.length === 0 ? "No customers yet" : "No matches"}
            subtitle={customers.length === 0 ? "Tap the + button to add your first customer" : "Try a different search or filter"}
            testID="customers-empty"
          />
        ) : (
          filtered.map(({ c, pending, status }) => (
            <CustomerRow
              key={c.id}
              name={c.name}
              photo={c.photo}
              subtitle={c.phone}
              amount={pending}
              status={status}
              symbol={settings.currency}
              onPress={() => router.push(`/customer/${c.id}`)}
              testID={`customer-${c.id}`}
            />
          ))
        )}
      </ScrollView>

      <FAB icon="person-add" onPress={() => router.push("/customer/new")} testID="add-customer-fab" />
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
  },
});
