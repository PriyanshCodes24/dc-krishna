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
import { formatPhoneDisplay, formatPhoneInput } from "../utils/formatPhone";
import { useAlert } from "../context/AlertContext";

const API_URL = `${API_BASE_URL}/plots`;
const AUTH_URL = `${API_BASE_URL}/auth`;

type PlotStatus =
  | "Occupied - Owner"
  | "Occupied - Tenant"
  | "Vacant House"
  | "Open Plot";

interface Plot {
  _id: string;
  plotNo: string;
  plotStatus: PlotStatus;
  resetRequested?: boolean;
  owner?: { name: string; phone?: string; city?: string };
  tenant?: { name: string; phone?: string };
}

const PLOT_STATUS_OPTIONS: {
  value: PlotStatus;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "Occupied - Owner", label: "Self Occupied", icon: "home" },
  { value: "Occupied - Tenant", label: "On Rent", icon: "people" },
  { value: "Vacant House", label: "Empty House", icon: "key-outline" },
  { value: "Open Plot", label: "Open Plot", icon: "map-outline" },
];

const STATUS_LABELS: Record<PlotStatus, string> = {
  "Occupied - Owner": "Self Occupied",
  "Occupied - Tenant": "On Rent",
  "Vacant House": "Empty House",
  "Open Plot": "Open Plot",
};

const parsePlotOrder = (plotNo: string) => {
  const clean = plotNo.trim().toUpperCase();
  const match = clean.match(/^([AB])-?(\d+)(?:-\d+)?$/);
  if (!match) return { prefix: clean, num: 0 };
  return { prefix: match[1], num: Number(match[2]) };
};

const sendSetupCodeOnWhatsApp = async (
  rawPhone: string,
  recipientName: string,
  plotNo: string,
  setupCode: string,
) => {
  const digits = rawPhone.replace(/\D/g, "");
  const { showAlert } = useAlert();
  if (!digits) {
    showAlert(
      "No Mobile Number",
      `Setup code for Plot ${plotNo} is ${setupCode}, but no mobile number is saved.`,
    );
    return;
  }

  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  const message =
    `Namaste ${recipientName || "Resident"},\n\n` +
    `Welcome to the *Krishna Parivaar* Society App! Your 6-digit activation code for *Plot ${plotNo}* is:\n\n` +
    `*${setupCode}*\n\n` +
    `Open the app -> Tap *Login* -> Enter *${plotNo}* and this code to set your password.`;

  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(waUrl);
  } catch {
    showAlert(
      "WhatsApp Not Opened",
      `Could not open WhatsApp automatically. Share code *${setupCode}* manually with ${recipientName || plotNo}.`,
    );
  }
};

export default function PlotDirectoryScreen() {
  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [plots, setPlots] = useState<Plot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OCCUPIED" | "OPEN">(
    "ALL",
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlotId, setEditingPlotId] = useState<string | null>(null);
  const [savingPlot, setSavingPlot] = useState(false);
  const [issuingPlotId, setIssuingPlotId] = useState<string | null>(null);
  const { isAdmin, adminPin } = useAuth();

  // Form states
  const [plotNo, setPlotNo] = useState("");
  const [plotStatus, setPlotStatus] = useState<PlotStatus>("Occupied - Owner");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");

  // Modal input refs
  const plotNoRef = useRef<AppInputRef>(null);
  const ownerNameRef = useRef<AppInputRef>(null);
  const ownerPhoneRef = useRef<AppInputRef>(null);
  const tenantNameRef = useRef<AppInputRef>(null);
  const tenantPhoneRef = useRef<AppInputRef>(null);

  useEffect(() => {
    if (!modalVisible) return;
    const timer = setTimeout(() => {
      if (editingPlotId) {
        ownerNameRef.current?.focus();
      } else {
        plotNoRef.current?.focus();
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [modalVisible, editingPlotId]);

  const resetForm = () => {
    setEditingPlotId(null);
    setPlotNo("");
    setPlotStatus("Occupied - Owner");
    setOwnerName("");
    setOwnerPhone("");
    setTenantName("");
    setTenantPhone("");
  };

  const closeModal = () => {
    if (savingPlot) return;
    setModalVisible(false);
    resetForm();
  };

  const openAddModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (plot: Plot) => {
    setEditingPlotId(plot._id);
    setPlotNo(plot.plotNo || "");
    setPlotStatus(plot.plotStatus || "Occupied - Owner");
    setOwnerName(plot.owner?.name || "");
    setOwnerPhone(formatPhoneInput(plot.owner?.phone || ""));
    setTenantName(plot.tenant?.name || "");
    setTenantPhone(formatPhoneInput(plot.tenant?.phone || ""));
    setModalVisible(true);
  };

  const fetchPlots = useCallback(
    async (isPullRefresh = false) => {
      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setWakingUp(false);

      const slowTimer = setTimeout(() => setWakingUp(true), 3000);

      try {
        const headers: Record<string, string> = {};
        if (isAdmin && adminPin) {
          headers["x-admin-pin"] = adminPin;
        }

        const response = await fetch(`${API_URL}?t=${Date.now()}`, { headers });
        const rawText = await response.text();

        if (!response.ok) {
          console.warn(
            `Server waking up or error (${response.status}):`,
            rawText.slice(0, 120),
          );
          return;
        }

        const data: Plot[] = JSON.parse(rawText);
        const sorted = [...data].sort((a, b) => {
          const pa = parsePlotOrder(a.plotNo);
          const pb = parsePlotOrder(b.plotNo);
          if (pa.prefix !== pb.prefix)
            return pa.prefix.localeCompare(pb.prefix);
          return pa.num - pb.num;
        });
        setPlots(sorted);
      } catch (error) {
        console.error("Error fetching plots:", error);
      } finally {
        clearTimeout(slowTimer);
        setLoading(false);
        setRefreshing(false);
        setWakingUp(false);
      }
    },
    [isAdmin, adminPin],
  );

  useEffect(() => {
    fetchPlots();
  }, [fetchPlots]);

  const handleSavePlot = async () => {
    const cleanPlot = plotNo.trim().toUpperCase();
    const cleanOwnerName = ownerName.trim();
    const cleanOwnerPhone = ownerPhone.replace(/\D/g, "");
    const cleanTenantName = tenantName.trim();
    const cleanTenantPhone = tenantPhone.replace(/\D/g, "");

    if (!cleanPlot || !cleanOwnerName || !cleanOwnerPhone) {
      showAlert(
        "Missing Info",
        "Plot Number, Owner Name, and Owner Mobile Number are required.",
      );
      return;
    }

    if (cleanOwnerPhone.length < 10) {
      showAlert(
        "Invalid Mobile Number",
        "Please enter a valid 10-digit Owner mobile number.",
      );
      return;
    }

    if (plotStatus === "Occupied - Tenant") {
      if (!cleanTenantName || cleanTenantPhone.length < 10) {
        showAlert(
          "Missing Tenant Info",
          "Please enter Tenant Name and a valid 10-digit mobile number.",
        );
        return;
      }
    }

    setSavingPlot(true);
    try {
      const isEditing = Boolean(editingPlotId);
      const url = isEditing ? `${API_URL}/${editingPlotId}` : API_URL;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          plotNo: cleanPlot,
          plotStatus,
          owner: { name: cleanOwnerName, phone: cleanOwnerPhone },
          tenant:
            plotStatus === "Occupied - Tenant"
              ? { name: cleanTenantName, phone: cleanTenantPhone }
              : { name: "", phone: "" },
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error("Server is waking up. Please try again in a moment.");
      }

      if (!res.ok) throw new Error(data.error || "Failed to save plot");

      setModalVisible(false);
      resetForm();
      fetchPlots();

      if (!isEditing && data.setupCode) {
        const targetPhone =
          plotStatus === "Occupied - Tenant"
            ? cleanTenantPhone
            : cleanOwnerPhone;
        const targetName =
          plotStatus === "Occupied - Tenant" ? cleanTenantName : cleanOwnerName;

        await sendSetupCodeOnWhatsApp(
          targetPhone,
          targetName,
          cleanPlot,
          data.setupCode,
        );
      } else {
        showAlert(
          isEditing ? "Plot Updated" : "Plot Added",
          isEditing
            ? `Plot ${cleanPlot} details have been updated.`
            : `Plot ${cleanPlot} has been added to directory.`,
        );
      }
    } catch (err: any) {
      showAlert("Could Not Save Plot", err.message || "Please try again.");
    } finally {
      setSavingPlot(false);
    }
  };

  const handleIssueWhatsAppCode = (plot: Plot) => {
    if (!isAdmin || issuingPlotId) return;

    showAlert(
      `Send Login Code for Plot ${plot.plotNo}?`,
      "This will generate a fresh 6-digit activation code (and reset any existing password) and open WhatsApp to send it.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Generate & Open WhatsApp",
          onPress: async () => {
            setIssuingPlotId(plot._id);
            try {
              const res = await fetch(`${AUTH_URL}/reset-plot-password`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-admin-pin": adminPin,
                },
                body: JSON.stringify({ plotNo: plot.plotNo }),
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Failed to generate setup code.");
              }

              setPlots((prev) =>
                prev.map((p) =>
                  p._id === plot._id ? { ...p, resetRequested: false } : p,
                ),
              );

              await sendSetupCodeOnWhatsApp(
                data.phone || "",
                data.recipientName || plot.owner?.name || "Resident",
                plot.plotNo,
                data.setupCode,
              );
            } catch (err: any) {
              showAlert("Could Not Generate Code", err.message);
            } finally {
              setIssuingPlotId(null);
            }
          },
        },
      ],
    );
  };

  const handleDeletePlot = (plot: Plot) => {
    const ownerLabel = plot.owner?.name ? ` (${plot.owner.name})` : "";
    showAlert(
      "Delete Plot?",
      `Are you sure you want to delete Plot ${plot.plotNo}${ownerLabel}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/${plot._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                },
              });
              const rawText = await res.text();
              let data: any = {};
              try {
                data = JSON.parse(rawText);
              } catch {
                throw new Error("Server is waking up. Please try again.");
              }
              if (!res.ok) {
                throw new Error(data.error || "Failed to delete plot");
              }
              setPlots((prev) => prev.filter((p) => p._id !== plot._id));
            } catch (err: any) {
              showAlert(
                "Could Not Delete Plot",
                err.message || "Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      const canSearchPhone = isAdmin || p.plotStatus !== "Open Plot";
      const matchesSearch =
        !q ||
        p.plotNo.toLowerCase().includes(q) ||
        (p.owner?.name || "").toLowerCase().includes(q) ||
        (p.tenant?.name || "").toLowerCase().includes(q) ||
        (canSearchPhone && (p.owner?.phone || "").includes(q));

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "OPEN" && p.plotStatus === "Open Plot") ||
        (statusFilter === "OCCUPIED" && p.plotStatus.startsWith("Occupied"));

      return matchesSearch && matchesStatus;
    });
  }, [plots, search, statusFilter, isAdmin]);

  const hasActiveFilters = search.trim().length > 0 || statusFilter !== "ALL";

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
  };

  if (loading && plots.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingTitle}>
          {wakingUp ? "Waking up society server..." : "Loading plots..."}
        </Text>
        {wakingUp && (
          <Text style={styles.loadingSub}>
            First load after inactivity takes ~30 seconds. Hang tight!
          </Text>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={sharedStyles.screenContainer}
      edges={["left", "right"]}
    >
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <View style={styles.titleInline}>
            <Text style={styles.header} numberOfLines={1}>
              Plot Directory
            </Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {filteredPlots.length}
                {filteredPlots.length !== plots.length
                  ? `/${plots.length}`
                  : ""}
              </Text>
            </View>
          </View>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            Krishna Parivaar • Resident Directory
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
            <Text style={styles.addBtnText}>Add Plot</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search Box with Leading Icon & Clear Button */}
      <View style={styles.searchWrapper}>
        <Ionicons
          name="search-outline"
          size={18}
          color={colors.muted}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search plot (e.g. B75) or resident name..."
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

      {/* Occupancy Status Filter Pills */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(
            [
              { key: "ALL", label: "All Plots" },
              { key: "OCCUPIED", label: "Occupied" },
              { key: "OPEN", label: "Open Plots" },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setStatusFilter(item.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.pillText, active && styles.pillTextActive]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredPlots}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchPlots(true)}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={[sharedStyles.card, styles.emptyCard]}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="home-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No matching plots found</Text>
            <Text style={styles.emptySub}>
              Try clearing your search or switching status filters above.
            </Text>
            {hasActiveFilters && (
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={resetFilters}
                activeOpacity={0.85}
              >
                <Text style={styles.resetBtnText}>Reset Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const isOpenPlot = item.plotStatus === "Open Plot";
          const isVacant = item.plotStatus === "Vacant House";
          const isTenant =
            item.plotStatus === "Occupied - Tenant" &&
            Boolean(item.tenant?.phone);
          const contactPhone = isTenant
            ? item.tenant?.phone || ""
            : item.owner?.phone || "";
          const showContactControls =
            Boolean(contactPhone) && (!isOpenPlot || isAdmin);
          const isIssuing = issuingPlotId === item._id;

          return (
            <View style={sharedStyles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardBadgesLeft}>
                  <View style={styles.plotPill}>
                    <Text style={styles.plotBadge}>Plot {item.plotNo}</Text>
                  </View>

                  {isAdmin && item.resetRequested && (
                    <View style={styles.resetAlertBadge}>
                      <Ionicons
                        name="alert-circle"
                        size={12}
                        color={colors.danger}
                      />
                      <Text style={styles.resetAlertText}>Reset Requested</Text>
                    </View>
                  )}
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    isOpenPlot || isVacant ? styles.openBadge : styles.occBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color:
                          isOpenPlot || isVacant
                            ? colors.warning
                            : colors.success,
                      },
                    ]}
                  >
                    {STATUS_LABELS[item.plotStatus] ?? item.plotStatus}
                  </Text>
                </View>
              </View>

              {Boolean(item.owner?.name) && (
                <Text style={styles.name}>{item.owner!.name}</Text>
              )}

              {item.plotStatus === "Occupied - Tenant" && item.tenant?.name ? (
                <Text style={styles.subText}>Tenant: {item.tenant.name}</Text>
              ) : null}

              {showContactControls ? (
                <>
                  <View style={styles.phoneRow}>
                    <Ionicons
                      name="call-outline"
                      size={13}
                      color={colors.muted}
                    />
                    <Text style={styles.phoneText}>
                      {formatPhoneDisplay(contactPhone)}{" "}
                      {isTenant ? "(Tenant)" : "(Owner)"}
                    </Text>
                  </View>

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.callBtn}
                      activeOpacity={0.85}
                      onPress={() => Linking.openURL(`tel:${contactPhone}`)}
                    >
                      <Ionicons name="call" size={15} color="#ffffff" />
                      <Text style={styles.actionText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.waBtn}
                      activeOpacity={0.85}
                      onPress={() =>
                        Linking.openURL(
                          `https://wa.me/91${contactPhone.replace(/\D/g, "")}`,
                        )
                      }
                    >
                      <Ionicons
                        name="logo-whatsapp"
                        size={16}
                        color="#ffffff"
                      />
                      <Text style={styles.actionText}>WhatsApp</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : isOpenPlot && !isAdmin ? (
                <View style={styles.phoneRow}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={13}
                    color={colors.muted}
                  />
                  <Text style={styles.phoneText}>
                    Contact details restricted to Committee Admins
                  </Text>
                </View>
              ) : null}

              {isAdmin && (
                <View style={styles.adminActionRow}>
                  <TouchableOpacity
                    style={[
                      styles.codeBtn,
                      item.resetRequested && styles.codeBtnUrgent,
                    ]}
                    activeOpacity={0.85}
                    disabled={isIssuing}
                    onPress={() => handleIssueWhatsAppCode(item)}
                  >
                    {isIssuing ? (
                      <ActivityIndicator size="small" color={colors.success} />
                    ) : (
                      <>
                        <Ionicons
                          name="key-outline"
                          size={15}
                          color={
                            item.resetRequested ? colors.danger : colors.success
                          }
                        />
                        <Text
                          style={[
                            styles.codeBtnText,
                            item.resetRequested && { color: colors.danger },
                          ]}
                        >
                          Code
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>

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
                    onPress={() => handleDeletePlot(item)}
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

      {/* Admin Add / Edit Plot Modal */}
      <Modal
        visible={modalVisible}
        animationType="fade"
        transparent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalBox}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconWrap}>
                  <Ionicons name="home" size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    {editingPlotId
                      ? `Edit Plot ${plotNo}`
                      : "Register New Plot"}
                  </Text>
                  <Text style={styles.modalSubtitle}>Krishna Parivaar</Text>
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
              {/* Section 1: Plot & Occupancy */}
              <Text style={styles.sectionHeading}>PLOT DETAILS</Text>

              <Text style={styles.label}>Plot Number *</Text>
              <AppInput
                ref={plotNoRef}
                placeholder="e.g. B75, A39, or B1-7"
                value={plotNo}
                onChangeText={setPlotNo}
                autoCapitalize="characters"
                maxLength={10}
                returnKeyType="next"
                onSubmitEditing={() => ownerNameRef.current?.focus()}
              />

              <Text style={styles.label}>Occupancy Status *</Text>
              <View style={styles.statusGrid}>
                {PLOT_STATUS_OPTIONS.map((opt) => {
                  const selected = plotStatus === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.statusCard,
                        selected && styles.statusCardActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => setPlotStatus(opt.value)}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={16}
                        color={selected ? "#ffffff" : colors.primary}
                      />
                      <Text
                        style={[
                          styles.statusCardText,
                          selected && styles.statusCardTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Section 2: Owner Info */}
              <Text style={styles.sectionHeading}>OWNER DETAILS</Text>

              <Text style={styles.label}>Owner Full Name *</Text>
              <AppInput
                ref={ownerNameRef}
                placeholder="e.g. Rajeshbhai Patel"
                value={ownerName}
                onChangeText={setOwnerName}
                returnKeyType="next"
                onSubmitEditing={() => ownerPhoneRef.current?.focus()}
              />

              <Text style={styles.label}>Owner Mobile Number *</Text>
              <AppInput
                ref={ownerPhoneRef}
                placeholder="e.g. 98250 12345"
                keyboardType="phone-pad"
                maxLength={11}
                value={ownerPhone}
                onChangeText={(text) => setOwnerPhone(formatPhoneInput(text))}
                returnKeyType={
                  plotStatus === "Occupied - Tenant" ? "next" : "done"
                }
                onSubmitEditing={() => {
                  if (plotStatus === "Occupied - Tenant") {
                    tenantNameRef.current?.focus();
                  } else {
                    handleSavePlot();
                  }
                }}
              />

              {/* Section 3: Tenant Info (Conditional) */}
              {plotStatus === "Occupied - Tenant" && (
                <View style={styles.tenantBox}>
                  <Text style={styles.sectionHeading}>RENTER DETAILS</Text>

                  <Text style={styles.label}>Renter Name *</Text>
                  <AppInput
                    ref={tenantNameRef}
                    placeholder="e.g. Amitbhai Shah"
                    value={tenantName}
                    onChangeText={setTenantName}
                    returnKeyType="next"
                    onSubmitEditing={() => tenantPhoneRef.current?.focus()}
                  />

                  <Text style={styles.label}>Renter Mobile Number *</Text>
                  <AppInput
                    ref={tenantPhoneRef}
                    placeholder="10-digit mobile number"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={tenantPhone}
                    onChangeText={setTenantPhone}
                    returnKeyType="done"
                    onSubmitEditing={handleSavePlot}
                  />
                </View>
              )}
            </ScrollView>

            {/* Footer Action Buttons */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeModal}
                disabled={savingPlot}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, savingPlot && { opacity: 0.7 }]}
                onPress={handleSavePlot}
                disabled={savingPlot}
                activeOpacity={0.85}
              >
                {savingPlot ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#ffffff"
                    />
                    <Text style={styles.saveBtnText}>
                      {editingPlotId ? "Save Changes" : "Save & Send Code"}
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
    titleInline: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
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
    countBadge: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    countBadgeText: {
      fontSize: 11.5,
      fontWeight: "800",
      color: colors.primary,
    },
    label: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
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
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.22,
      shadowRadius: 4,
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
    cardBadgesLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    plotPill: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    plotBadge: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 0.2,
    },
    resetAlertBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.dangerLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    resetAlertText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.danger,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    openBadge: {
      backgroundColor: colors.warningLight,
    },
    occBadge: {
      backgroundColor: colors.successLight,
    },
    statusText: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.15,
    },
    name: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
    },
    subText: {
      fontSize: 13.5,
      color: colors.textSecondary,
      marginTop: 2,
    },
    phoneRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 6,
    },
    phoneText: {
      fontSize: 13,
      color: colors.muted,
      fontWeight: "500",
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
    codeBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 5,
      backgroundColor: colors.successLight,
      paddingVertical: 9,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    codeBtnUrgent: {
      backgroundColor: colors.dangerLight,
    },
    codeBtnText: {
      color: colors.success,
      fontWeight: "700",
      fontSize: 13.5,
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
    resetBtn: {
      marginTop: spacing.md,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: radius.full,
    },
    resetBtnText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 13.5,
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
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 14,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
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
      letterSpacing: -0.2,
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
    sectionHeading: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.7,
      color: colors.primary,
      marginBottom: 8,
      marginTop: 4,
    },
    statusGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    statusCard: {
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
    statusCardActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    statusCardText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    statusCardTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    tenantBox: {
      marginTop: 4,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    modalFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.card,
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
      letterSpacing: 0.15,
    },
    center: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.xl,
    },
    loadingTitle: {
      marginTop: spacing.md,
      fontSize: 15,
      fontWeight: "600",
      color: colors.text,
    },
    loadingSub: {
      marginTop: 6,
      fontSize: 13,
      color: colors.muted,
      textAlign: "center",
      lineHeight: 18,
    },
  });
