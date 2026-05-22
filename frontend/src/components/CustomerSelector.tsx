import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/src/theme";
import { Avatar } from "./Avatar";
import { Customer } from "@/src/db/models";
import { router } from "expo-router";

interface CustomerSelectorProps {
  label?: string;
  customers: Customer[];
  selectedId?: string;
  onSelect: (customerId: string | undefined) => void;
  error?: string;
}

export function CustomerSelector({
  label = "Customer",
  customers,
  selectedId,
  onSelect,
  error,
}: CustomerSelectorProps) {
  const theme = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const selectedCustomer = customers.find((c) => c.id === selectedId);

  // Filter customers based on search query
  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery)) ||
      (c.nic && c.nic.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleSelect = (id: string) => {
    onSelect(id);
    setModalVisible(false);
    setSearchQuery("");
  };

  const handleAddNewCustomer = () => {
    setModalVisible(false);
    router.push("/customer/new");
  };

  return (
    <View style={{ marginBottom: 16 }}>
      {label ? (
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.medium,
            fontSize: 11,
            letterSpacing: 0.8,
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          {label}
        </Text>
      ) : null}

      {/* Selected Customer Trigger Box */}
      <Pressable
        onPress={() => setModalVisible(true)}
        style={({ pressed }) => [
          styles.triggerBox,
          {
            backgroundColor: theme.colors.surfaceElevated,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            borderWidth: 1,
            borderRadius: theme.radius.md,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        {selectedCustomer ? (
          <View style={styles.selectedContainer}>
            <Avatar name={selectedCustomer.name} photo={selectedCustomer.photo} size={36} />
            <View style={styles.selectedTextContainer}>
              <Text style={[styles.selectedName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                {selectedCustomer.name}
              </Text>
              {selectedCustomer.phone ? (
                <Text style={[styles.selectedPhone, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                  {selectedCustomer.phone}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onSelect(undefined);
              }}
              style={styles.clearButton}
            >
              <Ionicons name="close-circle" size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.placeholderContainer}>
            <Ionicons name="person-outline" size={18} color={theme.colors.textMuted} style={{ marginRight: 8 }} />
            <Text style={[styles.placeholderText, { color: theme.colors.textMuted, fontFamily: theme.fonts.body }]}>
              Select a customer...
            </Text>
            <Ionicons name="chevron-down" size={18} color={theme.colors.textMuted} />
          </View>
        )}
      </Pressable>

      {error ? (
        <Text style={{ color: theme.colors.danger, fontSize: 12, marginTop: 4, fontFamily: theme.fonts.body }}>
          {error}
        </Text>
      ) : null}

      {/* Selector Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setModalVisible(false);
          setSearchQuery("");
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={[styles.modalBackdrop, { backgroundColor: theme.mode === "dark" ? "rgba(5, 8, 16, 0.85)" : "rgba(15, 23, 42, 0.6)" }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { setModalVisible(false); setSearchQuery(""); }} />
          
          <SafeAreaView style={[styles.modalContent, { backgroundColor: theme.colors.surface, borderTopLeftRadius: theme.radius.lg, borderTopRightRadius: theme.radius.lg }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
              <Text style={[styles.modalTitle, { color: theme.colors.textPrimary, fontFamily: theme.fonts.heading }]}>
                Select Customer
              </Text>
              <Pressable
                onPress={() => {
                  setModalVisible(false);
                  setSearchQuery("");
                }}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color={theme.colors.textPrimary} />
              </Pressable>
            </View>

            {/* Search Input */}
            <View style={styles.searchSection}>
              <View style={[styles.searchContainer, { backgroundColor: theme.colors.surfaceElevated }]}>
                <Ionicons name="search" size={18} color={theme.colors.textMuted} style={{ marginLeft: 12 }} />
                <TextInput
                  placeholder="Search by name, phone or NIC..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={[styles.searchInput, { color: theme.colors.textPrimary, fontFamily: theme.fonts.body }]}
                  autoCorrect={false}
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery("")} style={{ padding: 8 }}>
                    <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* List / Empty State */}
            <FlatList
              data={filteredCustomers}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
              renderItem={({ item }) => {
                const isSelected = item.id === selectedId;
                const isBlacklisted = item.status === "blacklisted";
                return (
                  <Pressable
                    onPress={() => handleSelect(item.id)}
                    style={({ pressed }) => [
                      styles.customerRow,
                      {
                        backgroundColor: isSelected ? theme.colors.surfaceElevated : "transparent",
                        borderBottomColor: theme.colors.border,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Avatar name={item.name} photo={item.photo} size={40} />
                    <View style={styles.customerRowText}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text style={[styles.customerName, { color: theme.colors.textPrimary, fontFamily: theme.fonts.medium }]}>
                          {item.name}
                        </Text>
                        {isBlacklisted ? (
                          <View style={[styles.statusBadge, { backgroundColor: theme.colors.danger + "20" }]}>
                            <Text style={[styles.statusText, { color: theme.colors.danger, fontFamily: theme.fonts.medium }]}>
                              Blacklisted
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: "row", marginTop: 2, alignItems: "center" }}>
                        {item.phone ? (
                          <Text style={[styles.customerPhone, { color: theme.colors.textSecondary, fontFamily: theme.fonts.body }]}>
                            {item.phone}
                          </Text>
                        ) : null}
                        {item.nic ? (
                          <Text style={[styles.customerNic, { color: theme.colors.textMuted, fontFamily: theme.fonts.body }]}>
                            • NIC: {item.nic}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {isSelected ? (
                      <Ionicons name="checkmark-circle" size={24} color={theme.colors.primary} />
                    ) : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={() => (
                <View style={styles.emptyContainer}>
                  <Ionicons name="people-outline" size={48} color={theme.colors.textMuted} />
                  <Text style={[styles.emptyText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                    {customers.length === 0 ? "No customers found" : "No matches found"}
                  </Text>
                  <Text style={[styles.emptySubtext, { color: theme.colors.textMuted, fontFamily: theme.fonts.body }]}>
                    {customers.length === 0
                      ? "Create a customer first to assign them a loan."
                      : "Try searching for a different name or detail."}
                  </Text>
                </View>
              )}
            />

            {/* Add New Customer Button */}
            <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
              <Pressable
                onPress={handleAddNewCustomer}
                style={({ pressed }) => [
                  styles.addNewButton,
                  {
                    backgroundColor: theme.colors.primary,
                    borderRadius: theme.radius.md,
                    opacity: pressed ? 0.9 : 1,
                  },
                ]}
              >
                <Ionicons name="person-add" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={[styles.addNewText, { fontFamily: theme.fonts.medium }]}>
                  Add New Customer
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  triggerBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
    justifyContent: "center",
  },
  selectedContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  selectedTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  selectedName: {
    fontSize: 15,
  },
  selectedPhone: {
    fontSize: 12,
    marginTop: 2,
  },
  clearButton: {
    padding: 6,
  },
  placeholderContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  placeholderText: {
    flex: 1,
    fontSize: 15,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    height: "80%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
  },
  modalCloseButton: {
    padding: 4,
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingHorizontal: 10,
    height: "100%",
  },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  customerRowText: {
    flex: 1,
    marginLeft: 12,
  },
  customerName: {
    fontSize: 15,
  },
  statusBadge: {
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    textTransform: "uppercase",
  },
  customerPhone: {
    fontSize: 12,
  },
  customerNic: {
    fontSize: 12,
    marginLeft: 6,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 13,
    marginTop: 8,
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  addNewButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
  },
  addNewText: {
    color: "#fff",
    fontSize: 15,
  },
});
