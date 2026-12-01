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

const STATUS_OPTIONS = ["Owner Occupied", "Tenant", "Vacant"] as const;
type PlotStatus = (typeof STATUS_OPTIONS)[number];

interface Plot {
  _id: string;
  plotNo: string;
  ownerName: string;
  phone: string;
  residentName?: string;
  status: PlotStatus;
  vehicles?: string;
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
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [residentName, setResidentName] = useState("");
  const [status, setStatus] = useState<PlotStatus>("Owner Occupied");
  const [vehicles, setVehicles] = useState("");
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
    setOwnerName("");
    setPhone("");
    setResidentName("");
    setStatus("Owner Occupied");
    setVehicles("");
    setModalVisible(true);
  };

  const openEditModal = (plot: Plot) => {
    setEditingPlotId(plot._id);
    setPlotNo(plot.plotNo || "");
    setOwnerName(plot.ownerName || "");
    setPhone(plot.phone || "");
    setResidentName(plot.residentName || "");
    setStatus(
      STATUS_OPTIONS.includes(plot.status) ? plot.status : "Owner Occupied"
    );
    setVehicles(
      Array.isArray(plot.vehicles)
        ? plot.vehicles.join(", ")
        : plot.vehicles || ""
    );
    setModalVisible(true);
  };

  const handleSavePlot = async () => {
    if (!plotNo.trim() || !ownerName.trim() || !phone.trim()) {
      Alert.alert(
        "Missing Info",
        "Plot No, Owner Name, and Mobile Number are required."
      );
      return;
    }

    setSaving(true);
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
          plotNo: plotNo.trim().toUpperCase(),
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          residentName: residentName.trim(),
          status,
          vehicles: vehicles.trim(),
        }),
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
    Alert.alert(
      "Delete Plot?",
      `Are you sure you want to delete Plot ${plot.plotNo} (${plot.ownerName})? This cannot be undone.`,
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
        p.ownerName?.toLowerCase().includes(q) ||
        p.residentName?.toLowerCase().includes(q) ||
        p.phone?.includes(q)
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
          placeholder="Search by Plot No (e.g. B113) or Name..."
          value={search}
          onChangeText={setSearch}
        />

        {filteredPlots.length === 0 ? (
          <View style={sharedStyles.card}>
            <Text style={styles.emptyText}>No matching plots found.</Text>
          </View>
        ) : (
          filteredPlots.map((item) => (
            <View key={item._id} style={sharedStyles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.plotBadge}>
                  <Text style={styles.plotBadgeText}>Plot {item.plotNo}</Text>
                </View>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>{item.status}</Text>
                </View>
              </View>

              <Text style={styles.ownerName}>{item.ownerName}</Text>
              {Boolean(item.residentName) && (
                <Text style={styles.metaText}>
                  Resident: {item.residentName}
                </Text>
              )}
              <Text style={styles.metaText}>Mobile: {item.phone}</Text>
              {Boolean(item.vehicles) && (
                <Text style={styles.metaText}>Vehicles: {item.vehicles}</Text>
              )}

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
          ))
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

              <Text style={styles.label}>Owner Name *</Text>
              <AppInput
                placeholder="Full Name"
                value={ownerName}
                onChangeText={setOwnerName}
              />

              <Text style={styles.label}>Registered Mobile Number *</Text>
              <AppInput
                placeholder="10-digit Mobile Number"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>Tenant / Resident Name (Optional)</Text>
              <AppInput
                placeholder="If rented out"
                value={residentName}
                onChangeText={setResidentName}
              />

              <Text style={styles.label}>Occupancy Status</Text>
              <View style={styles.statusRow}>
                {STATUS_OPTIONS.map((opt) => {
                  const active = status === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.statusOption,
                        active && styles.statusOptionActive,
                      ]}
                      onPress={() => setStatus(opt)}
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

              <Text style={styles.label}>Vehicles (Optional)</Text>
              <AppInput
                placeholder="e.g. GJ-02-AB-1234"
                value={vehicles}
                onChangeText={setVehicles}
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