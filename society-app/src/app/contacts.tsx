import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Linking,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AppInput, AppInputRef } from "../components/AppInput";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";

const API_URL = `${API_BASE_URL}/useful-numbers`;

type ContactCategory =
  | "Emergency"
  | "Society"
  | "Maintenance"
  | "Local Services";

interface UsefulNumber {
  _id: string;
  name: string;
  role: string;
  category: ContactCategory;
  phone: string;
  notes?: string;
}

const CATEGORIES: {
  value: ContactCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "Emergency", label: "Emergency", icon: "warning-outline" },
  { value: "Society", label: "Society", icon: "shield-checkmark-outline" },
  { value: "Maintenance", label: "Repairs", icon: "construct-outline" },
  { value: "Local Services", label: "Services", icon: "bicycle-outline" },
];

export default function UsefulNumbersScreen() {
  const { isAdmin, adminPin } = useAuth();
  const { colors, sharedStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [contacts, setContacts] = useState<UsefulNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | ContactCategory>(
    "ALL",
  );

  // Admin modal & form states
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [role, setRole] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ContactCategory>("Maintenance");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const roleRef = useRef<AppInputRef>(null);
  const nameRef = useRef<AppInputRef>(null);
  const phoneRef = useRef<AppInputRef>(null);
  const notesRef = useRef<AppInputRef>(null);

  useEffect(() => {
    if (!modalVisible) return;
    const timer = setTimeout(() => {
      roleRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [modalVisible]);

  const resetForm = () => {
    setEditingId(null);
    setRole("");
    setName("");
    setCategory("Maintenance");
    setPhone("");
    setNotes("");
  };

  const closeModal = () => {
    if (saving) return;
    setModalVisible(false);
    resetForm();
  };

  const openAddModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (item: UsefulNumber) => {
    setEditingId(item._id);
    setRole(item.role || "");
    setName(item.name || "");
    setCategory(item.category || "Maintenance");
    setPhone(item.phone || "");
    setNotes(item.notes || "");
    setModalVisible(true);
  };

  const fetchContacts = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`${API_URL}?t=${Date.now()}`);
      const rawText = await res.text();
      if (!res.ok) return;
      const data: UsefulNumber[] = JSON.parse(rawText);
      setContacts(data);
    } catch (err) {
      console.error("Error fetching useful numbers:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleSave = async () => {
    const cleanRole = role.trim();
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[^\d+]/g, "");

    if (!cleanRole || !cleanName || !cleanPhone) {
      Alert.alert(
        "Missing Info",
        "Service/Role, Contact Name, and Phone Number are required.",
      );
      return;
    }

    setSaving(true);
    try {
      const isEditing = Boolean(editingId);
      const url = isEditing ? `${API_URL}/${editingId}` : API_URL;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          role: cleanRole,
          name: cleanName,
          category,
          phone: cleanPhone,
          notes: notes.trim(),
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error("Server is waking up. Please try again in a moment.");
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to save contact");
      }

      setModalVisible(false);
      resetForm();
      fetchContacts();
      Alert.alert(
        isEditing ? "Contact Updated" : "Contact Added",
        `${cleanRole} (${cleanName}) has been saved.`,
      );
    } catch (err: any) {
      Alert.alert("Could Not Save", err.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: UsefulNumber) => {
    Alert.alert(
      "Delete Contact?",
      `Remove ${item.role} (${item.name}) from Useful Numbers?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/${item._id}`, {
                method: "DELETE",
                headers: { "x-admin-pin": adminPin },
              });
              if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "Failed to delete contact");
              }
              setContacts((prev) => prev.filter((c) => c._id !== item._id));
            } catch (err: any) {
              Alert.alert("Could Not Delete", err.message);
            }
          },
        },
      ],
    );
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchesCategory =
        categoryFilter === "ALL" || c.category === categoryFilter;
      const matchesSearch =
        !q ||
        c.role.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.notes || "").toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [contacts, search, categoryFilter]);

  if (loading && contacts.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading useful numbers...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={sharedStyles.screenContainer}
      edges={["left", "right"]}
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Text style={styles.header} numberOfLines={1}>
            Useful Numbers
          </Text>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            Krishna Vibhag • Emergency & Services
          </Text>
        </View>

        {isAdmin && (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={openAddModal}
            activeOpacity={0.85}
          >
            <View style={styles.addIconCircle}>
              <Ionicons name="add" size={15} color={colors.primary} />
            </View>
            <Text style={styles.addBtnText}>Add Number</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search Box */}
      <View style={styles.searchWrapper}>
        <Ionicons
          name="search-outline"
          size={18}
          color={colors.muted}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search plumber, electrician, police, gate..."
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearch("")}
            style={styles.clearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Filter Pills */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(
            [
              { key: "ALL", label: "All" },
              { key: "Emergency", label: "Emergency" },
              { key: "Society", label: "Society" },
              { key: "Maintenance", label: "Maintenance" },
              { key: "Local Services", label: "Local Services" },
            ] as const
          ).map((tab) => {
            const active = categoryFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setCategoryFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.pillText, active && styles.pillTextActive]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Contacts List */}
      <FlatList
        data={filteredContacts}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchContacts(true)}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={[sharedStyles.card, styles.emptyCard]}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="call-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No contacts found</Text>
            <Text style={styles.emptySub}>
              {search.trim() || categoryFilter !== "ALL"
                ? "Try clearing your search or switching categories above."
                : "No emergency or utility numbers have been added yet."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const digits = item.phone.replace(/\D/g, "");
          const hasWhatsApp = digits.length >= 10;
          const isEmergency = item.category === "Emergency";

          return (
            <View style={sharedStyles.card}>
              <View style={styles.cardTop}>
                <View
                  style={[
                    styles.roleBadge,
                    isEmergency && styles.roleBadgeEmergency,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleBadgeText,
                      isEmergency && { color: colors.danger },
                    ]}
                  >
                    {item.role}
                  </Text>
                </View>

                <Text style={styles.categoryLabel}>{item.category}</Text>
              </View>

              <Text style={styles.name}>{item.name}</Text>

              <View style={styles.phoneRow}>
                <Ionicons name="call-outline" size={13} color={colors.muted} />
                <Text style={styles.phoneText}>{item.phone}</Text>
              </View>

              {Boolean(item.notes) && (
                <Text style={styles.notesText}>{item.notes}</Text>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[
                    styles.callBtn,
                    isEmergency && { backgroundColor: colors.danger },
                  ]}
                  activeOpacity={0.85}
                  onPress={() => Linking.openURL(`tel:${item.phone}`)}
                >
                  <Ionicons name="call" size={15} color="#ffffff" />
                  <Text style={styles.actionText}>Call {item.phone}</Text>
                </TouchableOpacity>

                {hasWhatsApp && (
                  <TouchableOpacity
                    style={styles.waBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                      const waNum =
                        digits.length === 10 ? `91${digits}` : digits;
                      Linking.openURL(`https://wa.me/${waNum}`);
                    }}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#ffffff" />
                    <Text style={styles.actionText}>WhatsApp</Text>
                  </TouchableOpacity>
                )}
              </View>

              {isAdmin && (
                <View style={styles.adminActionRow}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    activeOpacity={0.85}
                    onPress={() => openEditModal(item)}
                  >
                    <Ionicons
                      name="create-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    activeOpacity={0.85}
                    onPress={() => handleDelete(item)}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={colors.danger}
                    />
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        }}
      />

      {/* Admin Add / Edit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconWrap}>
                  <Ionicons name="call" size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    {editingId ? "Edit Useful Number" : "Add Useful Number"}
                  </Text>
                  <Text style={styles.modalSubtitle}>Krishna Vibhag</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={closeModal}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <Text style={styles.label}>Category *</Text>
              <View style={styles.catGrid}>
                {CATEGORIES.map((cat) => {
                  const selected = category === cat.value;
                  return (
                    <TouchableOpacity
                      key={cat.value}
                      style={[styles.catCard, selected && styles.catCardActive]}
                      activeOpacity={0.8}
                      onPress={() => setCategory(cat.value)}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={16}
                        color={selected ? "#ffffff" : colors.primary}
                      />
                      <Text
                        style={[
                          styles.catCardText,
                          selected && styles.catCardTextActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Service / Role *</Text>
              <AppInput
                ref={roleRef}
                placeholder="e.g. Plumber, Electrician, Security Gate"
                value={role}
                onChangeText={setRole}
                returnKeyType="next"
                onSubmitEditing={() => nameRef.current?.focus()}
              />

              <Text style={styles.label}>Person / Helpline Name *</Text>
              <AppInput
                ref={nameRef}
                placeholder="e.g. Maheshbhai Mistri or Kadi Police"
                value={name}
                onChangeText={setName}
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
              />

              <Text style={styles.label}>Phone / Helpline Number *</Text>
              <AppInput
                ref={phoneRef}
                placeholder="e.g. 9825012345 or 108"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                returnKeyType="next"
                onSubmitEditing={() => notesRef.current?.focus()}
              />

              <Text style={styles.label}>Notes / Timing (Optional)</Text>
              <AppInput
                ref={notesRef}
                placeholder="e.g. Available 9 AM – 8 PM"
                value={notes}
                onChangeText={setNotes}
                returnKeyType="done"
                onSubmitEditing={handleSave}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeModal}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#ffffff"
                    />
                    <Text style={styles.saveBtnText}>
                      {editingId ? "Save Changes" : "Save Contact"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.xl,
    },
    loadingText: {
      marginTop: spacing.md,
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      marginTop: spacing.md,
      marginBottom: spacing.md,
    },
    titleGroup: {
      flex: 1,
      minWidth: 0,
    },
    header: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      letterSpacing: -0.35,
    },
    subHeaderLabel: {
      fontSize: 12.5,
      fontWeight: "500",
      color: colors.muted,
      marginTop: 2,
    },
    addBtn: {
      flexShrink: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingLeft: 8,
      paddingRight: 14,
      paddingVertical: 8,
      borderRadius: radius.full,
      elevation: 2,
    },
    addIconCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#ffffff",
      alignItems: "center",
      justifyContent: "center",
    },
    addBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
      letterSpacing: 0.15,
    },
    searchWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.sm,
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
    },
    clearBtn: {
      paddingLeft: 6,
    },
    filterContainer: {
      marginBottom: spacing.md,
    },
    filterScroll: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    pill: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.full,
    },
    pillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    pillText: {
      color: colors.textSecondary,
      fontWeight: "600",
      fontSize: 13,
    },
    pillTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    cardTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    roleBadge: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    roleBadgeEmergency: {
      backgroundColor: colors.dangerLight,
    },
    roleBadgeText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 0.2,
    },
    categoryLabel: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.muted,
    },
    name: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
    },
    phoneRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 5,
    },
    phoneText: {
      fontSize: 13.5,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    notesText: {
      fontSize: 12.5,
      color: colors.muted,
      marginTop: 4,
    },
    actionRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    callBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    waBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.success,
      paddingVertical: 10,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    actionText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    adminActionRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    editBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 5,
      backgroundColor: colors.primaryLight,
      paddingVertical: 9,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    editBtnText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 13.5,
    },
    deleteBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 5,
      backgroundColor: colors.dangerLight,
      paddingVertical: 9,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteBtnText: {
      color: colors.danger,
      fontWeight: "700",
      fontSize: 13.5,
    },
    emptyCard: {
      alignItems: "center",
      paddingVertical: spacing.xl,
    },
    emptyIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginTop: spacing.md,
    },
    emptySub: {
      fontSize: 13.5,
      color: colors.muted,
      marginTop: 4,
      textAlign: "center",
      lineHeight: 19,
      paddingHorizontal: spacing.md,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(15, 23, 42, 0.6)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 18,
    },
    modalBox: {
      width: "100%",
      maxWidth: 430,
      maxHeight: "88%",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      overflow: "hidden",
      elevation: 10,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalHeaderLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    modalIconWrap: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: 12,
      fontWeight: "500",
      color: colors.muted,
      marginTop: 1,
    },
    modalCloseBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },
    modalBody: {
      padding: 18,
      paddingBottom: 8,
    },
    label: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
    },
    catGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    catCard: {
      width: "48.5%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    catCardActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    catCardText: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    catCardTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    modalFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    cancelBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelText: {
      color: colors.textSecondary,
      fontWeight: "600",
      fontSize: 13.5,
    },
    saveBtn: {
      flex: 1.5,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
    },
  });
