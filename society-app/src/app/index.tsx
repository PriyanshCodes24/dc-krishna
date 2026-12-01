import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  RefreshControl,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";
import { AppInput } from "../components/AppInput";

const API_URL = `${API_BASE_URL}/plots`;

const STATUS_OPTIONS = [
  "Occupied - Owner",
  "Occupied - Tenant",
  "Vacant House",
  "Open Plot",
] as const;

type PlotStatus = (typeof STATUS_OPTIONS)[number];

interface Plot {
  _id: string;
  plotNo: string;
  plotStatus: PlotStatus;
  owner: {
    name: string;
    phone: string;
    city?: string;
  };
  tenant?: {
    name?: string;
    phone?: string;
  };
  vehicles?: string[];
}

const parseJsonSafe = async (res: Response) => {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      "Server is waking up or unavailable. Please try again in a few seconds."
    );
  }
};

export default function PlotsScreen() {
  const { isAdmin, adminPin } = useAuth();
  const { colors, sharedStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [plots, setPlots] = useState<Plot[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  // Add / Edit Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlotId, setEditingPlotId] = useState<string | null>(null);
  const [plotNo, setPlotNo] = useState("");
  const [plotStatus, setPlotStatus] = useState<PlotStatus>("Occupied - Owner");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerCity, setOwnerCity] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [vehiclesText, setVehiclesText] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchPlots = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}?t=${Date.now()}`, {
        headers: { "Cache-Control": "no-cache" },
      });
      const data = await parseJsonSafe(res);
      if (Array.isArray(data)) {
        setPlots(data.filter((p) => p && p._id));
      }
    } catch (err: any) {
      console.warn("Plots fetch skipped:", err.message);
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchPlots();
    }, [fetchPlots])
  );

  const openAddModal = () => {
    setEditingPlotId(null);
    setPlotNo("");
    setPlotStatus("Occupied - Owner");
    setOwnerName("");
    setOwnerPhone("");
    setOwnerCity("");
    setTenantName("");
    setTenantPhone("");
    setVehiclesText("");
    setModalVisible(true);
  };

  const openEditModal = (plot: Plot) => {
    setEditingPlotId(plot._id);
    setPlotNo(plot.plotNo || "");
    setPlotStatus(
      STATUS_OPTIONS.includes(plot.plotStatus)
        ? plot.plotStatus
        : "Occupied - Owner"
    );
    setOwnerName(plot.owner?.name || "");
    setOwnerPhone(plot.owner?.phone || "");
    setOwnerCity(plot.owner?.city || "");
    setTenantName(plot.tenant?.name || "");
    setTenantPhone(plot.tenant?.phone || "");
    setVehiclesText(
      Array.isArray(plot.vehicles) ? plot.vehicles.join(", ") : ""
    );
    setModalVisible(true);
  };

  const handleSavePlot = async () => {
    if (!plotNo.trim() || !ownerName.trim() || !ownerPhone.trim()) {
      Alert.alert(
        "Missing Info",
        "Plot No, Owner Name, and Owner Mobile Number are required."
      );
      return;
    }

    setSaving(true);
    try {
      const isEditing = Boolean(editingPlotId);
      const url = isEditing ? `${API_URL}/${editingPlotId}` : API_URL;
      const method = isEditing ? "PUT" : "POST";

      const payload = {
        plotNo: plotNo.trim().toUpperCase(),
        plotStatus,
        owner: {
          name: ownerName.trim(),
          phone: ownerPhone.trim(),
          city: ownerCity.trim(),
        },
        tenant: {
          name: tenantName.trim(),
          phone: tenantPhone.trim(),
        },
        vehicles: vehiclesText
          .split(",")
          .map((v) => v.trim().toUpperCase())
          .filter(Boolean),
      };

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify(payload),
      });

      const saved = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(saved.error || "Failed to save plot.");
      }

      setModalVisible(false);
      await fetchPlots();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlot = (plot: Plot) => {
    const label = plot.owner?.name ? ` (${plot.owner.name})` : "";
    Alert.alert(
      "Delete Plot?",
      `Are you sure you want to delete Plot ${plot.plotNo}${label}? This cannot be undone.`,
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
              const data = await parseJsonSafe(res);
              if (!res.ok) {
                throw new Error(data.error || "Failed to delete plot.");
              }
              setPlots((prev) => prev.filter((p) => p._id !== plot._id));
            } catch (err: any) {
              Alert.alert("Error", err.message);
            }
          },
        },
      ]
    );
  };

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return plots;
    return plots.filter(
      (p) =>
        p.plotNo?.toLowerCase().includes(q) ||
        p.owner?.name?.toLowerCase().includes(q) ||
        p.owner?.phone?.includes(q) ||
        p.tenant?.name?.toLowerCase().includes(q) ||
        p.tenant?.phone?.includes(q) ||
        p.vehicles?.some((v) => v.toLowerCase().includes(q))
    );
  }, [plots, search]);

  return (
    <SafeAreaView style={sharedStyles.screenContainer}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchPlots(true)}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.topRow}>
          <Text style={styles.header}>Krishna Wing Plots ({plots.length})</Text>
          {isAdmin && (
            <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
              <Ionicons name="add" size={18} color="#ffffff" />
              <Text style={styles.addBtnText}>Add Plot</Text>
            </TouchableOpacity>
          )}
        </View>

        <AppInput
          placeholder="Search by Plot No (e.g. B113), Name, or Vehicle..."
          value={search}
          onChangeText={setSearch}
        />

        {filteredPlots.length === 0 ? (
          <View style={sharedStyles.card}>
            <Text style={styles.emptyText}>No matching plots found.</Text>
          </View>
        ) : (
          filteredPlots.map((item) => {
            const vehicleDisplay =
              Array.isArray(item.vehicles) && item.vehicles.length > 0
                ? item.vehicles.join(", ")
                : "None";

            return (
              <View key={item._id} style={sharedStyles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.plotBadge}>
                    <Text style={styles.plotBadgeText}>Plot {item.plotNo}</Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>
                      {item.plotStatus || "Occupied - Owner"}
                    </Text>
                  </View>
                </View>

                <Text style={styles.ownerName}>
                  {item.owner?.name || "Unknown Owner"}
                </Text>
                <Text style={styles.metaText}>
                  Owner Mobile: {item.owner?.phone || "N/A"}
                </Text>
                {Boolean(item.owner?.city) && (
                  <Text style={styles.metaText}>City: {item.owner?.city}</Text>
                )}

                {Boolean(item.tenant?.name) && (
                  <Text style={styles.metaText}>
                    Tenant: {item.tenant?.name}
                    {item.tenant?.phone ? ` (${item.tenant.phone})` : ""}
                  </Text>
                )}

                <Text style={styles.metaText}>Vehicles: {vehicleDisplay}</Text>

                {isAdmin && (
                  <View style={styles.adminActionRow}>
                    <TouchableOpacity
                      style={styles.adminEditBtn}
                      onPress={() => openEditModal(item)}
                    >
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={colors.accent}
                      />
                      <Text style={styles.adminEditText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.adminDeleteBtn}
                      onPress={() => handleDeletePlot(item)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={colors.danger}
                      />
                      <Text style={styles.adminDeleteText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Centered Add / Edit Plot Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalBox}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>
                {editingPlotId ? `Edit Plot ${plotNo}` : "Add New Plot"}
              </Text>

              <Text style={styles.label}>Plot No (A1–A50 or B1–B130) *</Text>
              <AppInput
                placeholder="e.g. B113"
                value={plotNo}
                onChangeText={setPlotNo}
                autoCapitalize="characters"
              />

              <Text style={styles.label}>Occupancy Status</Text>
              <View style={styles.statusRow}>
                {STATUS_OPTIONS.map((opt) => {
                  const active = plotStatus === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.statusOption,
                        active && styles.statusOptionActive,
                      ]}
                      onPress={() => setPlotStatus(opt)}
                    >
                      <Text
                        style={[
                          styles.statusOptionText,
                          active && styles.statusOptionTextActive,
                        ]}
                      >
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Owner Name *</Text>
              <AppInput
                placeholder="Full Name"
                value={ownerName}
                onChangeText={setOwnerName}
              />

              <Text style={styles.label}>Owner Mobile Number *</Text>
              <AppInput
                placeholder="10-digit Mobile Number"
                value={ownerPhone}
                onChangeText={setOwnerPhone}
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>Owner City (Optional)</Text>
              <AppInput
                placeholder="e.g. Kadi / Ahmedabad"
                value={ownerCity}
                onChangeText={setOwnerCity}
              />

              <Text style={styles.label}>Tenant Name (Optional)</Text>
              <AppInput
                placeholder="If Occupied - Tenant"
                value={tenantName}
                onChangeText={setTenantName}
              />

              <Text style={styles.label}>Tenant Mobile (Optional)</Text>
              <AppInput
                placeholder="10-digit Mobile Number"
                value={tenantPhone}
                onChangeText={setTenantPhone}
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>
                Vehicles (Optional, comma separated)
              </Text>
              <AppInput
                placeholder="e.g. GJ-02-AB-1234, GJ-01-XY-5678"
                value={vehiclesText}
                onChangeText={setVehiclesText}
                autoCapitalize="characters"
              />

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[sharedStyles.primaryBtn, { flex: 1 }]}
                  onPress={handleSavePlot}
                  disabled={saving}
                >
                  <Text style={sharedStyles.primaryBtnText}>
                    {saving
                      ? "Saving..."
                      : editingPlotId
                      ? "Save Changes"
                      : "Save Plot"}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginVertical: spacing.md,
    },
    header: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
    },
    addBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accent,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radius.md,
    },
    addBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 14,
    },
    emptyText: {
      fontSize: 15,
      color: colors.muted,
      textAlign: "center",
      paddingVertical: 12,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.xs,
    },
    plotBadge: {
      backgroundColor: colors.accent,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.sm,
    },
    plotBadgeText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
    },
    statusPill: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    ownerName: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
      marginTop: 4,
    },
    metaText: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 3,
    },
    adminActionRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 10,
      marginTop: spacing.md,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    adminEditBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: radius.sm,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    adminEditText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.accent,
    },
    adminDeleteBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: radius.sm,
      backgroundColor: colors.dangerLight,
    },
    adminDeleteText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.danger,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      padding: spacing.md,
    },
    modalBox: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      maxHeight: "88%",
    },
    modalTitle: {
      fontSize: 19,
      fontWeight: "700",
      color: colors.text,
      marginBottom: spacing.md,
    },
    label: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    statusRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    statusOption: {
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    statusOptionActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accent,
    },
    statusOptionText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    statusOptionTextActive: {
      color: "#ffffff",
    },
    modalBtnRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: spacing.sm,
    },
    cancelBtn: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    cancelBtnText: {
      fontWeight: "600",
      color: colors.textSecondary,
    },
  });