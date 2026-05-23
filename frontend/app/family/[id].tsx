import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { db } from "@/src/db/store";
import {
  FamilyMember,
  FamilyMoneyRecord,
  FamilyPayment,
} from "@/src/db/models";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { FormField } from "@/src/components/FormField";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { SegmentedControl } from "@/src/components/SegmentedControl";
import { Avatar } from "@/src/components/Avatar";
import { Currency } from "@/src/components/Currency";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { summarizeFamilyMoney } from "@/src/services/familyMoneyService";

export default function FamilyDetail() {
  const { id } = useLocalSearchParams();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { familyMembers, familyMoney, familyPayments, refresh, settings } = useApp();

  // --- 1. STATE FOR NEW MEMBER FORM ---
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberRelationship, setMemberRelationship] = useState("");
  const [memberAddress, setMemberAddress] = useState("");
  const [memberNotes, setMemberNotes] = useState("");
  const [memberSaving, setMemberSaving] = useState(false);

  // --- 2. STATE FOR NEW MONEY RECORD FORM ---
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [interestEnabled, setInterestEnabled] = useState(false);
  const [interestRate, setInterestRate] = useState("5");
  const [repaymentCycle, setRepaymentCycle] = useState<"daily" | "weekly" | "monthly" | "custom" | "no_interest">("monthly");
  const [customDays, setCustomDays] = useState("15");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [isGift, setIsGift] = useState(false);
  const [recordNotes, setRecordNotes] = useState("");
  const [recordSaving, setRecordSaving] = useState(false);

  // --- 3. STATE FOR RECORDING REPAYMENT ---
  const [showPayForm, setShowPayForm] = useState(false);
  const [payRecordId, setPayRecordId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [paySaving, setPaySaving] = useState(false);

  // --- FIND ACTIVE MEMBER IF EDITING / VIEWING ---
  const currentMember = useMemo(() => {
    return familyMembers.find((m) => m.id === id);
  }, [familyMembers, id]);

  const currentMemberRecords = useMemo(() => {
    if (!currentMember) return [];
    return familyMoney.filter((r) => r.familyMemberId === currentMember.id);
  }, [familyMoney, currentMember]);

  const currentMemberPayments = useMemo(() => {
    if (!currentMember) return [];
    return familyPayments.filter((p) => p.familyMemberId === currentMember.id);
  }, [familyPayments, currentMember]);

  // --- HANDLERS ---
  const handleCreateMember = async () => {
    if (!memberName.trim() || !memberRelationship.trim()) {
      Alert.alert("Required Fields", "Please enter member name and relationship.");
      return;
    }
    setMemberSaving(true);
    const newMember: FamilyMember = {
      id: "fm_" + Math.random().toString(36).slice(2, 10),
      name: memberName.trim(),
      phone: memberPhone.trim(),
      relationship: memberRelationship.trim(),
      address: memberAddress.trim() || undefined,
      notes: memberNotes.trim() || undefined,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    await db.saveFamilyMember(newMember);
    await refresh();
    setMemberSaving(false);
    router.back();
  };

  const handleCreateRecord = async () => {
    const memId = selectedMemberId || (currentMember ? currentMember.id : "");
    const amt = parseFloat(amount);
    if (!memId) {
      Alert.alert("Select Member", "Please select a family member.");
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount.");
      return;
    }
    if (!reason.trim()) {
      Alert.alert("Required Reason", "Please describe the reason for giving money.");
      return;
    }

    setRecordSaving(true);
    const newRecord: FamilyMoneyRecord = {
      id: "frec_" + Math.random().toString(36).slice(2, 10),
      familyMemberId: memId,
      amount: amt,
      givenDate: new Date().toISOString(),
      reason: reason.trim(),
      expectedReturnDate: expectedReturnDate.trim() || undefined,
      interestEnabled,
      interestRate: interestEnabled ? parseFloat(interestRate) || 0 : undefined,
      repaymentCycle: interestEnabled ? repaymentCycle : "no_interest",
      customDays: repaymentCycle === "custom" ? parseInt(customDays) || 15 : undefined,
      paymentPriority: priority,
      notes: recordNotes.trim() || undefined,
      isGift,
      status: "active",
      createdAt: new Date().toISOString(),
    };

    await db.saveFamilyMoney(newRecord);
    await refresh();
    setRecordSaving(false);
    router.back();
  };

  const handleRepay = async () => {
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid repayment amount.");
      return;
    }
    const rec = familyMoney.find((r) => r.id === payRecordId);
    if (!rec) return;

    setPaySaving(true);

    const repayment: FamilyPayment = {
      id: "fpay_" + Math.random().toString(36).slice(2, 10),
      familyMoneyRecordId: payRecordId,
      familyMemberId: rec.familyMemberId,
      amount: amt,
      date: new Date().toISOString(),
      type: "partial",
      note: payNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await db.saveFamilyPayment(repayment);

    // Check if fully paid off
    const recPayments = [...familyPayments.filter((p) => p.familyMoneyRecordId === payRecordId), repayment];
    const sum = summarizeFamilyMoney(rec, recPayments);
    if (sum.totalOutstanding <= 0) {
      rec.status = "cleared";
      await db.saveFamilyMoney(rec);
    }

    await refresh();
    setPaySaving(false);
    setShowPayForm(false);
    setPayAmount("");
    setPayNote("");
  };

  const handleWriteOff = async (recordId: string) => {
    Alert.alert("Write Off Record", "Are you sure you want to write off this record? It will be marked as receivable 0.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Write Off",
        style: "destructive",
        onPress: async () => {
          const rec = familyMoney.find((r) => r.id === recordId);
          if (rec) {
            rec.status = "written_off";
            await db.saveFamilyMoney(rec);
            await refresh();
          }
        },
      },
    ]);
  };

  const handleMarkAsGift = async (recordId: string) => {
    Alert.alert("Mark as Gift", "Are you sure you want to convert this record to a gift? It will not be expected back.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Mark as Gift",
        onPress: async () => {
          const rec = familyMoney.find((r) => r.id === recordId);
          if (rec) {
            rec.isGift = true;
            await db.saveFamilyMoney(rec);
            await refresh();
          }
        },
      },
    ]);
  };

  // --- RENDER 1: NEW MEMBER FORM ---
  if (id === "new_member") {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScreenHeader title="Add Family Member" />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
          <FormField label="Full Name *" value={memberName} onChangeText={setMemberName} placeholder="e.g. Sunil Perera" testID="fam-name" />
          <FormField label="Relationship *" value={memberRelationship} onChangeText={setMemberRelationship} placeholder="e.g. Brother, Cousin" testID="fam-relationship" />
          <FormField label="Phone Number" value={memberPhone} onChangeText={setMemberPhone} placeholder="+94 XX XXX XXXX" keyboardType="phone-pad" testID="fam-phone" />
          <FormField label="Address" value={memberAddress} onChangeText={setMemberAddress} placeholder="Enter address" testID="fam-address" />
          <FormField label="Notes" value={memberNotes} onChangeText={setMemberNotes} placeholder="Optional notes" multiline testID="fam-notes" />

          <PrimaryButton title="Save Family Member" onPress={handleCreateMember} disabled={memberSaving} testID="save-fam-member" />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // --- RENDER 2: NEW MONEY RECORD FORM ---
  if (id === "new_record") {
    const cycleOptions: { label: string; value: "daily" | "weekly" | "monthly" | "custom" }[] = [
      { label: "Daily", value: "daily" },
      { label: "Weekly", value: "weekly" },
      { label: "Monthly", value: "monthly" },
      { label: "Custom", value: "custom" },
    ];
    const priorityOptions: { label: string; value: "low" | "medium" | "high" }[] = [
      { label: "Low", value: "low" },
      { label: "Medium", value: "medium" },
      { label: "High", value: "high" },
    ];

    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScreenHeader title="Give Family Money" />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
          {familyMembers.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="warning-outline" size={48} color={theme.colors.textMuted} />
              <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 16, marginTop: 12 }}>
                No Family Members Registered
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, textAlign: "center", marginTop: 8 }}>
                Please register a family member first before recording money given.
              </Text>
              <PrimaryButton title="Add Family Member" onPress={() => router.push({ pathname: "/family/[id]", params: { id: "new_member" } })} />
            </View>
          ) : (
            <>
              {/* Member Picker */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
                  Select Family Member
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {familyMembers.map((m) => (
                      <Pressable
                        key={m.id}
                        onPress={() => setSelectedMemberId(m.id)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                          borderRadius: 12,
                          borderWidth: 1.5,
                          borderColor: selectedMemberId === m.id ? theme.colors.primary : theme.colors.border,
                          backgroundColor: selectedMemberId === m.id ? theme.colors.primary + "18" : theme.colors.surface,
                        }}
                      >
                        <Text style={{ color: selectedMemberId === m.id ? theme.colors.primary : theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                          {m.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>

              <FormField label={`Amount (${settings.currency}) *`} value={amount} onChangeText={setAmount} placeholder="e.g. 5000" keyboardType="numeric" testID="frec-amount" />
              <FormField label="Reason *" value={reason} onChangeText={setReason} placeholder="e.g. Education Fees, Medical" testID="frec-reason" />
              <FormField label="Expected Return Date" value={expectedReturnDate} onChangeText={setExpectedReturnDate} placeholder="YYYY-MM-DD (Optional)" testID="frec-return" />

              {/* Gift Flag */}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <View>
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 15 }}>
                    Mark as Gift / Non-Returnable
                  </Text>
                  <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12 }}>
                    This money will not be counted as receivable.
                  </Text>
                </View>
                <Switch value={isGift} onValueChange={setIsGift} trackColor={{ true: theme.colors.primary }} />
              </View>

              {/* Interest Section */}
              {!isGift && (
                <>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                    <View>
                      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 15 }}>
                        Enable Interest
                      </Text>
                    </View>
                    <Switch value={interestEnabled} onValueChange={setInterestEnabled} trackColor={{ true: theme.colors.primary }} />
                  </View>

                  {interestEnabled && (
                    <>
                      <FormField label="Interest Rate (%)" value={interestRate} onChangeText={setInterestRate} placeholder="5" keyboardType="numeric" testID="frec-rate" />
                      <View style={{ marginBottom: 16 }}>
                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
                          Repayment Cycle
                        </Text>
                        <SegmentedControl<"daily" | "weekly" | "monthly" | "custom">
                          options={cycleOptions}
                          value={repaymentCycle === "no_interest" ? "monthly" : repaymentCycle}
                          onChange={setRepaymentCycle}
                          testID="frec-cycle"
                        />
                      </View>
                      {repaymentCycle === "custom" && (
                        <FormField label="Custom Days" value={customDays} onChangeText={setCustomDays} placeholder="15" keyboardType="numeric" testID="frec-custom" />
                      )}
                    </>
                  )}
                </>
              )}

              {/* Priority */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13, marginBottom: 8 }}>
                  Priority Level
                </Text>
                <SegmentedControl<"low" | "medium" | "high">
                  options={priorityOptions}
                  value={priority}
                  onChange={setPriority}
                  testID="frec-priority"
                />
              </View>

              <FormField label="Notes" value={recordNotes} onChangeText={setRecordNotes} placeholder="Optional notes" multiline testID="frec-notes" />

              <PrimaryButton title="Save Transaction" onPress={handleCreateRecord} disabled={recordSaving} testID="save-frec" />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // --- RENDER 3: PROFILE & DETAILS VIEW ---
  if (!currentMember) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
        <Text style={{ color: theme.colors.textPrimary }}>Family Member not found.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScreenHeader title="Member Profile" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}>
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Avatar name={currentMember.name} size={64} />
          <View style={{ marginLeft: 16, flex: 1 }}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 20 }}>
              {currentMember.name}
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 14, marginTop: 4 }}>
              Relationship: {currentMember.relationship}
            </Text>
            {currentMember.phone ? (
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 13, marginTop: 2 }}>
                Phone: {currentMember.phone}
              </Text>
            ) : null}
            {currentMember.address ? (
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                Address: {currentMember.address}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Repayment Inline Form */}
        {showPayForm && (
          <View style={[styles.detailCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, marginBottom: 20 }]}>
            <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16, marginBottom: 12 }}>
              Record Repayment
            </Text>
            <FormField label={`Repayment Amount (${settings.currency})`} value={payAmount} onChangeText={setPayAmount} placeholder="Enter amount" keyboardType="numeric" testID="fpay-amount" />
            <FormField label="Note" value={payNote} onChangeText={setPayNote} placeholder="Optional notes" testID="fpay-notes" />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="Cancel" onPress={() => setShowPayForm(false)} variant="ghost" testID="fpay-cancel" />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="Confirm" onPress={handleRepay} disabled={paySaving} testID="fpay-confirm" />
              </View>
            </View>
          </View>
        )}

        {/* Transactions List */}
        <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 18, marginTop: 20, marginBottom: 12 }}>
          Money Given History
        </Text>

        {currentMemberRecords.length === 0 ? (
          <View style={{ paddingVertical: 20, alignItems: "center" }}>
            <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body }}>
              No money transactions recorded.
            </Text>
            <PrimaryButton
              title="Give Money"
              onPress={() => router.push({ pathname: "/family/[id]", params: { id: "new_record" } })}
              style={{ marginTop: 12 }}
            />
          </View>
        ) : (
          currentMemberRecords.map((rec) => {
            const recPayments = currentMemberPayments.filter((p) => p.familyMoneyRecordId === rec.id);
            const sum = summarizeFamilyMoney(rec, recPayments);

            return (
              <View key={rec.id} style={[styles.recordCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16 }}>
                      {rec.reason}
                    </Text>
                    <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                      Given on: {new Date(rec.givenDate).toLocaleDateString()}
                    </Text>
                    {rec.expectedReturnDate ? (
                      <Text style={{ color: sum.isOverdue ? theme.colors.danger : theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12, marginTop: 2 }}>
                        Expected: {new Date(rec.expectedReturnDate).toLocaleDateString()} {sum.isOverdue ? "(Overdue)" : ""}
                      </Text>
                    ) : null}
                    {rec.isGift ? (
                      <View style={{ alignSelf: "flex-start", backgroundColor: "#8B5CF620", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginTop: 6 }}>
                        <Text style={{ color: "#8B5CF6", fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase" }}>Gift</Text>
                      </View>
                    ) : (
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                        <View style={{ backgroundColor: rec.status === "cleared" ? theme.colors.primary + "20" : "#F59E0B20", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ color: rec.status === "cleared" ? theme.colors.primary : "#F59E0B", fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase" }}>{rec.status}</Text>
                        </View>
                        {rec.interestEnabled && (
                          <View style={{ backgroundColor: theme.colors.primary + "15", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 10 }}>{rec.interestRate}% {rec.repaymentCycle}</Text>
                          </View>
                        )}
                        <View style={{ backgroundColor: rec.paymentPriority === "high" ? theme.colors.danger + "15" : theme.colors.textMuted + "15", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ color: rec.paymentPriority === "high" ? theme.colors.danger : theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 10, textTransform: "uppercase" }}>{rec.paymentPriority} Priority</Text>
                        </View>
                      </View>
                    )}
                  </View>

                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 16 }}>
                      <Currency amount={rec.amount} />
                    </Text>
                    {!rec.isGift && rec.status === "active" && (
                      <Text style={{ color: "#F59E0B", fontFamily: theme.fonts.medium, fontSize: 13, marginTop: 4 }}>
                        Outstanding: <Currency amount={sum.totalOutstanding} />
                      </Text>
                    )}
                  </View>
                </View>

                {/* Payments inside this record */}
                {recPayments.length > 0 && (
                  <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 8 }}>
                    <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 11, marginBottom: 4 }}>
                      Repayments:
                    </Text>
                    {recPayments.map((p) => (
                      <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", marginVertical: 2 }}>
                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 12 }}>
                          {new Date(p.date).toLocaleDateString()} {p.note ? `(${p.note})` : ""}
                        </Text>
                        <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                          + <Currency amount={p.amount} />
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Record Action Buttons */}
                {!rec.isGift && rec.status === "active" && (
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12 }}>
                    <Pressable
                      onPress={() => {
                        setPayRecordId(rec.id);
                        setShowPayForm(true);
                      }}
                      style={{ flex: 1, backgroundColor: theme.colors.primary + "15", padding: 8, borderRadius: 8, alignItems: "center" }}
                    >
                      <Text style={{ color: theme.colors.primary, fontFamily: theme.fonts.medium, fontSize: 13 }}>Record Repayment</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleWriteOff(rec.id)}
                      style={{ padding: 8, borderRadius: 8, backgroundColor: theme.colors.danger + "15", justifyContent: "center", alignItems: "center" }}
                    >
                      <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleMarkAsGift(rec.id)}
                      style={{ padding: 8, borderRadius: 8, backgroundColor: "#8B5CF615", justifyContent: "center", alignItems: "center" }}
                    >
                      <Ionicons name="gift-outline" size={18} color="#8B5CF6" />
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  detailCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  recordCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
});
