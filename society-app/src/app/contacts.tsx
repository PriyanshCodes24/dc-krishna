import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Linking,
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
import {
  formatPhoneDisplay,
  formatContactPhoneInput,
} from "../utils/formatPhone";
import { useAlert } from "../context/AlertContext";
import { useLanguage } from "../context/LanguageContext";

const API_URL = `${API_BASE_URL}/useful-numbers`;

const ROLE_OPTIONS = [
  { value: "Plumber", gu: "પ્લમ્બર (Plumber)" },
  { value: "Electrician", gu: "ઇલેક્ટ્રિશિયન (Electrician)" },
  { value: "Mistri", gu: "મિસ્ત્રી (Mistri)" },
  { value: "Carpenter", gu: "સુથાર (Carpenter)" },
  { value: "Painter", gu: "પેઇન્ટર (Painter)" },
  { value: "Cable / Internet", gu: "કેબલ / ઇન્ટરનેટ" },
  { value: "Water Tanker", gu: "પાણીનું ટેન્કર (Water Tanker)" },
  { value: "Other (Custom)...", gu: "અન્ય (જાતે લખો)..." },
] as const;

interface UsefulNumber {
  _id: string;
  name: string;
  role: string;
  phone: string;
}

type FieldErrors = {
  customRole?: string;
  name?: string;
  phone?: string;
};

export default function UsefulNumbersScreen() {
  const { isAdmin, adminPin, residentToken } = useAuth();
  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const { t, isGujarati } = useLanguage();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [contacts, setContacts] = useState<UsefulNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  // Admin modal & form states
  const [modalVisible, setModalVisible] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");

  const [selectedRole, setSelectedRole] = useState<string>("Plumber");
  const [customRole, setCustomRole] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const customRoleRef = useRef<AppInputRef>(null);
  const nameRef = useRef<AppInputRef>(null);
  const phoneRef = useRef<AppInputRef>(null);

  const isCustomRole = selectedRole === "Other (Custom)...";
  const finalRole = isCustomRole ? customRole.trim() : selectedRole;

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (serverError) setServerError("");
  };

  const getRoleDisplay = useCallback(
    (roleValue: string) => {
      const found = ROLE_OPTIONS.find(
        (opt) => opt.value.toLowerCase() === roleValue.toLowerCase(),
      );
      if (!found) return roleValue;
      return isGujarati ? found.gu : found.value;
    },
    [isGujarati],
  );

  useEffect(() => {
    if (!modalVisible) return;
    const timer = setTimeout(() => {
      nameRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [modalVisible]);

  const resetForm = () => {
    setEditingId(null);
    setSelectedRole("Plumber");
    setCustomRole("");
    setName("");
    setPhone("");
    setFieldErrors({});
    setServerError("");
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
    setFieldErrors({});
    setServerError("");
    setEditingId(item._id);
    const existingRole = item.role || "Plumber";
    const matchedPreset = ROLE_OPTIONS.find(
      (opt) =>
        opt.value !== "Other (Custom)..." &&
        opt.value.toLowerCase() === existingRole.toLowerCase(),
    );
    if (matchedPreset) {
      setSelectedRole(matchedPreset.value);
      setCustomRole("");
    } else {
      setSelectedRole("Other (Custom)...");
      setCustomRole(existingRole);
    }
    setName(item.name || "");
    setPhone(formatContactPhoneInput(item.phone || ""));
    setModalVisible(true);
  };

  const fetchContacts = useCallback(
    async (isPullRefresh = false) => {
      if (!residentToken) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await fetch(`${API_URL}?t=${Date.now()}`, {
          headers: {
            Authorization: `Bearer ${residentToken}`,
          },
        });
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
    },
    [residentToken],
  );

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleSave = async () => {
    setServerError("");
    const cleanRole = finalRole;
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[^\d+]/g, "");
    const digitCount = cleanPhone.replace(/\D/g, "").length;

    const errors: FieldErrors = {};

    if (isCustomRole && !cleanRole) {
      errors.customRole = isGujarati
        ? "કૃપા કરીને સેવા / કામનું નામ લખો."
        : "Enter a custom service or role name.";
    }
    if (!cleanName) {
      errors.name = isGujarati
        ? "વ્યક્તિનું નામ લખો."
        : "Enter the person name.";
    }
    if (!cleanPhone) {
      errors.phone = isGujarati
        ? "ફોન નંબર લખો."
        : "Enter a phone number.";
    } else if (digitCount < 3) {
      errors.phone = isGujarati
        ? "માન્ય ફોન નંબર લખો."
        : "Enter a valid phone number.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.customRole) {
        customRoleRef.current?.focus();
      } else if (errors.name) {
        nameRef.current?.focus();
      } else if (errors.phone) {
        phoneRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const isEditing = Boolean(editingId);
      const url = isEditing ? `${API_URL}/${editingId}` : API_URL;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          role: cleanRole,
          name: cleanName,
          phone: cleanPhone,
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          isGujarati
            ? "સર્વર શરૂ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયાસ કરો."
            : "Server is waking up. Please try again in a moment.",
        );
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to save contact");
      }

      setModalVisible(false);
      resetForm();
      fetchContacts();
      showAlert(
        isEditing ? t("contactUpdatedTitle") : t("contactAddedTitle"),
        t("contactSavedMsg", { role: cleanRole, name: cleanName }),
        undefined,
        { variant: "success" },
      );
    } catch (err: any) {
      setServerError(err.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: UsefulNumber) => {
    showAlert(
      t("deleteContactTitle"),
      t("deleteContactMsg", { role: item.role, name: item.name }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/${item._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                  Authorization: `Bearer ${residentToken}`,
                },
              });
              if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "Failed to delete contact");
              }
              setContacts((prev) => prev.filter((c) => c._id !== item._id));
              showAlert(
                t("contactDeletedTitle"),
                t("contactDeletedMsg", { role: item.role, name: item.name }),
                undefined,
                { variant: "success" },
              );
            } catch (err: any) {
              showAlert(t("requestFailedTitle"), err.message, undefined, {
                variant: "danger",
              });
            }
          },
        },
      ],
      { variant: "danger" },
    );
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (!q) return true;
      return (
        c.role.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    });
  }, [contacts, search]);

  if (loading && contacts.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>{t("loadingContacts")}</Text>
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
            {t("contactsTitle")}
          </Text>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            {t("contactsSubtitle")}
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
            <Text style={styles.addBtnText}>{t("addNumberBtn")}</Text>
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
          placeholder={t("searchContactsPlaceholder")}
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
            <Text style={styles.emptyTitle}>{t("noContactsFound")}</Text>
            <Text style={styles.emptySub}>
              {search.trim()
                ? t("noContactsSearchSub")
                : t("noContactsEmptySub")}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const digits = item.phone.replace(/\D/g, "");
          const hasWhatsApp = digits.length >= 10;

          return (
            <View style={sharedStyles.card}>
              <View style={styles.cardTop}>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>
                    {getRoleDisplay(item.role)}
                  </Text>
                </View>
              </View>

              <Text style={styles.name}>{item.name}</Text>

              <View style={styles.phoneRow}>
                <Ionicons name="call-outline" size={13} color={colors.muted} />
                <Text style={styles.phoneText}>
                  {formatPhoneDisplay(item.phone)}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.callBtn}
                  activeOpacity={0.85}
                  onPress={() => Linking.openURL(`tel:${item.phone}`)}
                >
                  <Ionicons name="call" size={15} color="#ffffff" />
                  <Text style={styles.actionText}>{t("call")}</Text>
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
                    <Text style={styles.actionText}>{t("whatsapp")}</Text>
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
                    <Text style={styles.editBtnText}>{t("edit")}</Text>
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
                    <Text style={styles.deleteBtnText}>{t("delete")}</Text>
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
                    {editingId
                      ? t("editUsefulNumberTitle")
                      : t("addUsefulNumberTitle")}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {isGujarati
                      ? "સોસાયટીના હેલ્પલાઇન અને કારીગરોની યાદી"
                      : "Society helper & helpline directory"}
                  </Text>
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
              <Text style={styles.label}>{t("serviceRoleLabel")}</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setRoleModalVisible(true)}
                activeOpacity={0.75}
              >
                <Text style={styles.dropdownText}>
                  {getRoleDisplay(selectedRole)}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {isCustomRole && (
                <>
                  <AppInput
                    ref={customRoleRef}
                    placeholder={t("customServicePlaceholder")}
                    value={customRole}
                    onChangeText={(text) => {
                      setCustomRole(text);
                      clearFieldError("customRole");
                    }}
                    returnKeyType="next"
                    onSubmitEditing={() => nameRef.current?.focus()}
                    style={
                      fieldErrors.customRole
                        ? { borderColor: colors.danger }
                        : undefined
                    }
                  />
                  {fieldErrors.customRole ? (
                    <View style={styles.inlineErrorRow}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={14}
                        color={colors.danger}
                      />
                      <Text style={styles.inlineErrorText}>
                        {fieldErrors.customRole}
                      </Text>
                    </View>
                  ) : null}
                </>
              )}

              <Text style={styles.label}>{t("personHelplineLabel")}</Text>
              <AppInput
                ref={nameRef}
                placeholder={t("personHelplinePlaceholder")}
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  clearFieldError("name");
                }}
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
                style={
                  fieldErrors.name ? { borderColor: colors.danger } : undefined
                }
              />
              {fieldErrors.name ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>{fieldErrors.name}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("phoneHelplineLabel")}</Text>
              <AppInput
                ref={phoneRef}
                placeholder={t("phoneHelplinePlaceholder")}
                keyboardType="phone-pad"
                maxLength={14}
                value={phone}
                onChangeText={(text) => {
                  setPhone(formatContactPhoneInput(text));
                  clearFieldError("phone");
                }}
                returnKeyType="done"
                onSubmitEditing={handleSave}
                style={
                  fieldErrors.phone ? { borderColor: colors.danger } : undefined
                }
              />
              {fieldErrors.phone ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.phone}
                  </Text>
                </View>
              ) : null}

              {serverError ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>{serverError}</Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeModal}
                disabled={saving}
              >
                <Text style={styles.cancelText}>{t("cancel")}</Text>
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
                      {editingId ? t("saveChangesBtn") : t("saveContactBtn")}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Service / Role Selection Dropdown Modal */}
      <Modal
        visible={roleModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRoleModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setRoleModalVisible(false)}
        >
          <View
            style={styles.roleModalBox}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.roleModalHeader}>
              <Text style={styles.modalTitle}>
                {t("selectServiceRoleTitle")}
              </Text>
              <TouchableOpacity onPress={() => setRoleModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 350 }}>
              {ROLE_OPTIONS.map((option) => {
                const isSelected = selectedRole === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedRole(option.value);
                      setRoleModalVisible(false);
                      if (option.value !== "Other (Custom)...") {
                        setCustomRole("");
                        clearFieldError("customRole");
                        setTimeout(() => nameRef.current?.focus(), 120);
                      } else {
                        setTimeout(() => customRoleRef.current?.focus(), 120);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextActive,
                      ]}
                    >
                      {isGujarati ? option.gu : option.value}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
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
      marginBottom: spacing.md,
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
    roleBadgeText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 0.2,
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
      paddingBottom: 12,
    },
    label: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
    },
    dropdownBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      backgroundColor: colors.inputBg,
      marginBottom: spacing.md,
    },
    dropdownText: {
      fontSize: 14,
      color: colors.text,
      fontWeight: "600",
    },
    inlineErrorRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: -6,
      marginBottom: 10,
    },
    inlineErrorText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      color: colors.danger,
      lineHeight: 16,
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
    roleModalBox: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: spacing.md,
      elevation: 12,
    },
    roleModalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingBottom: spacing.sm,
      marginBottom: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    optionItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
    },
    optionItemActive: {
      backgroundColor: colors.primaryLight,
    },
    optionText: {
      fontSize: 14.5,
      color: colors.text,
    },
    optionTextActive: {
      fontWeight: "700",
      color: colors.primary,
    },
  });