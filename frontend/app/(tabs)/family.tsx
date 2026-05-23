import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { EmptyState } from "@/src/components/EmptyState";
import { FAB } from "@/src/components/FAB";
import { Avatar } from "@/src/components/Avatar";
import { Currency } from "@/src/components/Currency";
import { KpiCard } from "@/src/components/KpiCard";
import { summarizeFamilyMoney, computeFamilyDashboard } from "@/src/services/familyMoneyService";

type Filter = "all" | "active" | "cleared" | "long_term" | "written_off";

export default function FamilyScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { familyMembers, familyMoney, familyPayments } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const metrics = useMemo(() => {
    return computeFamilyDashboard(familyMoney, familyPayments);
  }, [familyMoney, familyPayments]);

  const enrichedMembers = useMemo(() => {
    return familyMembers.map((fm) => {
      const records = familyMoney.filter((r) => r.familyMemberId === fm.id);
      let pending = 0;
      let totalGiven = 0;

      for (const r of records) {
        const ps = familyPayments.filter((p) => p.familyMoneyRecordId === r.id);
        const sum = summarizeFamilyMoney(r, ps);
        pending += sum.totalOutstanding;
        if (!r.isGift) {
          totalGiven += r.amount;
        }
      }

      return {
        member: fm,
        pending,
        totalGiven,
        status: pending > 0 ? "active" : fm.status,
      };
    });
  }, [familyMembers, familyMoney, familyPayments]);

  const filteredMembers = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return enrichedMembers.filter(({ member, status }) => {
      if (filter !== "all" && status !== filter) return false;
      if (!ql) return true;
      return (
        member.name.toLowerCase().includes(ql) ||
        member.relationship.toLowerCase().includes(ql) ||
        member.phone.includes(ql)
      );
    });
  }, [enrichedMembers, q, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 140 }}>
        {/* Header */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 24 }}>
            Family Money
          </Text>
          <Pressable
            onPress={() => router.push({ pathname: "/family/[id]", params: { id: "new_member" } })}
            style={({ pressed }) => ({
              backgroundColor: theme.colors.primary + "15",
              padding: 10,
              borderRadius: 12,
              opacity: pressed ? 0.8 : 1,
            })}
            testID="add-family-member-btn"
          >
            <Ionicons name="person-add" size={20} color={theme.colors.primary} />
          </Pressable>
        </View>

        {/* Dashboard Cards */}
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
          <View style={{ flex: 1 }}>
            <KpiCard
              label="TOTAL GIVEN"
              amount={metrics.totalGiven}
              accent={theme.colors.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <KpiCard
              label="PENDING RETURN"
              amount={metrics.totalPending}
              accent="#F59E0B"
            />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
          <View style={{ flex: 1 }}>
            <KpiCard
              label="TOTAL GIFTS"
              amount={metrics.totalGifts}
              accent="#8B5CF6"
            />
          </View>
          <View style={{ flex: 1 }}>
            <KpiCard
              label="WRITTEN OFF"
              amount={metrics.totalWrittenOff}
              accent={theme.colors.danger}
            />
          </View>
        </View>

        {/* Search */}
        <View style={[styles.search, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            placeholder="Search family member or relationship..."
            placeholderTextColor={theme.colors.textMuted}
            value={q}
            onChangeText={setQ}
            testID="family-search"
            style={{ flex: 1, color: theme.colors.textPrimary, fontFamily: theme.fonts.body, paddingHorizontal: 8, fontSize: 14, height: "100%" }}
          />
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginVertical: 16 }}>
          {([
            { v: "all", l: `All (${enrichedMembers.length})` },
            { v: "active", l: "Active" },
            { v: "cleared", l: "Cleared" },
            { v: "long_term", l: "Long-term" },
            { v: "written_off", l: "Written Off" },
          ] as { v: Filter; l: string }[]).map((opt) => {
            const sel = filter === opt.v;
            return (
              <Pressable
                key={opt.v}
                onPress={() => setFilter(opt.v)}
                testID={`family-filter-${opt.v}`}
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

        {/* Members List */}
        {filteredMembers.length === 0 ? (
          <EmptyState
            icon="heart-outline"
            title={familyMembers.length === 0 ? "No family members yet" : "No matches"}
            subtitle={familyMembers.length === 0 ? "Tap the + button to add your first family member" : "Try a different search or filter"}
            testID="family-empty"
          />
        ) : (
          filteredMembers.map(({ member, pending, status }) => (
            <Pressable
              key={member.id}
              onPress={() => router.push({ pathname: "/family/[id]", params: { id: member.id } })}
              style={({ pressed }) => [
                styles.memberCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
              testID={`family-member-${member.id}`}
            >
              <Avatar name={member.name} photo={member.photo} size={44} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16 }}>
                  {member.name}
                </Text>
                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                  {member.relationship} • {member.phone || "No phone"}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: pending > 0 ? "#F59E0B" : theme.colors.textSecondary, fontFamily: theme.fonts.heading, fontSize: 15 }}>
                  <Currency amount={pending} />
                </Text>
                <View
                  style={{
                    marginTop: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 4,
                    backgroundColor:
                      status === "active"
                        ? "#F59E0B15"
                        : status === "written_off"
                        ? theme.colors.danger + "15"
                        : theme.colors.primary + "15",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: theme.fonts.medium,
                      fontSize: 10,
                      color:
                        status === "active"
                          ? "#F59E0B"
                          : status === "written_off"
                          ? theme.colors.danger
                          : theme.colors.primary,
                      textTransform: "uppercase",
                    }}
                  >
                    {status}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* FAB to directly add money given to a family member */}
      <FAB
        icon="cash"
        onPress={() => router.push({ pathname: "/family/[id]", params: { id: "new_record" } })}
        testID="add-family-money-fab"
      />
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
  },
  memberCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
});
