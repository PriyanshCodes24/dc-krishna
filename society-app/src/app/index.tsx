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
import { formatPhoneDisplay, formatPhoneInput } from "../utils/formatPhone";
import { useAlert } from "../context/AlertContext";
import { useLanguage } from "../context/LanguageContext";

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

type FieldErrors = {
  plotNo?: string;
  ownerName?: string;
  ownerPhone?: string;
  tenantName?: string;
  tenantPhone?: string;
};

const parsePlotOrder = (plotNo: string) => {
  const clean = plotNo.trim().toUpperCase();
  const match = clean.match(/^([AB])-?(\d+)(?:-\d+)?$/);
  if (!match) return { prefix: clean, num: 0 };
  return { prefix: match[1], num: Number(match[2]) };
};

export default function PlotDirectoryScreen() {
  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const { t, isGujarati } = useLanguage();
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [issuingPlotId, setIssuingPlotId] = useState<string | null>(null);
  const { isAdmin, adminPin, residentToken } = useAuth();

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

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (serverError) setServerError("");
  };

  const statusOptions = useMemo(
    () =>
      [
        {
          value: "Occupied - Owner" as PlotStatus,
          label: t("selfOccupied"),
          icon: "home" as const,
        },
        {
          value: "Occupied - Tenant" as PlotStatus,
          label: t("onRent"),
          icon: "people" as const,
        },
        {
          value: "Vacant House" as PlotStatus,
          label: t("emptyHouse"),
          icon: "key-outline" as const,
        },
        {
          value: "Open Plot" as PlotStatus,
          label: t("openPlot"),
          icon: "map-outline" as const,
        },
      ] as const,
    [t],
  );

  const getStatusLabel = useCallback(
    (status: PlotStatus) => {
      switch (status) {
        case "Occupied - Owner":
          return t("selfOccupied");
        case "Occupied - Tenant":
          return t("onRent");
        case "Vacant House":
          return t("emptyHouse");
        case "Open Plot":
          return t("openPlot");
        default:
          return status;
      }
    },
    [t],
  );

  const sendSetupCodeOnWhatsApp = useCallback(
    async (
      rawPhone: string,
      recipientName: string,
      targetPlotNo: string,
      setupCode: string,
    ) => {
      const digits = rawPhone.replace(/\D/g, "");
      if (!digits) {
        showAlert(
          t("noMobileTitle"),
          t("noMobileMsg", { plot: targetPlotNo, code: setupCode }),
          undefined,
          { variant: "warning" },
        );
        return;
      }

      const waNumber = digits.length === 10 ? `91${digits}` : digits;
      const message =
        `Namaste ${recipientName || "Resident"},\n\n` +
        `Welcome to the *Krishna Parivaar* Society App! Your 6-digit activation code for *Plot ${targetPlotNo}* is:\n\n` +
        `*${setupCode}*\n\n` +
        `Open the app -> Tap *Profile* -> *Login to My House* -> Enter *${targetPlotNo}* and this code to set your password.`;

      const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      try {
        await Linking.openURL(waUrl);
      } catch {
        showAlert(
          t("whatsappNotInstalledTitle"),
          t("whatsappNotInstalledMsg", { plot: targetPlotNo, code: setupCode }),
          undefined,
          { variant: "warning" },
        );
      }
    },
    [showAlert, t],
  );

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
    setFieldErrors({});
    setServerError("");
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
    setFieldErrors({});
    setServerError("");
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
      if (!residentToken) {
        setLoading(false);
        return;
      }

      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setWakingUp(false);

      const slowTimer = setTimeout(() => setWakingUp(true), 3000);

      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${residentToken}`,
        };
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
    [isAdmin, adminPin, residentToken],
  );

  useEffect(() => {
    fetchPlots();
  }, [fetchPlots]);

  const handleSavePlot = async () => {
    setServerError("");
    const cleanPlot = plotNo.trim().toUpperCase();
    const cleanOwnerName = ownerName.trim();
    const cleanOwnerPhone = ownerPhone.replace(/\D/g, "");
    const cleanTenantName = tenantName.trim();
    const cleanTenantPhone = tenantPhone.replace(/\D/g, "");

    const errors: FieldErrors = {};

    if (!cleanPlot) {
      errors.plotNo = isGujarati
        ? "પ્લોટ નંબર લખો (દા.ત. B75, A39)."
        : "Enter a plot number (e.g. B75, A39).";
    }
    if (!cleanOwnerName) {
      errors.ownerName = isGujarati
        ? "માલિકનું પૂરું નામ લખો."
        : "Enter the owner's full name.";
    }
    if (!cleanOwnerPhone) {
      errors.ownerPhone = isGujarati
        ? "માલિકનો મોબાઇલ નંબર લખો."
        : "Enter the owner's mobile number.";
    } else if (cleanOwnerPhone.length < 10) {
      errors.ownerPhone = isGujarati
        ? "માન્ય ૧૦-અંકનો મોબાઇલ નંબર નાખો."
        : "Enter a valid 10-digit mobile number.";
    }

    if (plotStatus === "Occupied - Tenant") {
      if (!cleanTenantName) {
        errors.tenantName = isGujarati
          ? "ભાડૂઆતનું નામ લખો."
          : "Enter the tenant's name.";
      }
      if (!cleanTenantPhone) {
        errors.tenantPhone = isGujarati
          ? "ભાડૂઆતનો મોબાઇલ નંબર લખો."
          : "Enter the tenant's mobile number.";
      } else if (cleanTenantPhone.length < 10) {
        errors.tenantPhone = isGujarati
          ? "માન્ય ૧૦-અંકનો મોબાઇલ નંબર નાખો."
          : "Enter a valid 10-digit mobile number.";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.plotNo) {
        plotNoRef.current?.focus();
      } else if (errors.ownerName) {
        ownerNameRef.current?.focus();
      } else if (errors.ownerPhone) {
        ownerPhoneRef.current?.focus();
      } else if (errors.tenantName) {
        tenantNameRef.current?.focus();
      } else if (errors.tenantPhone) {
        tenantPhoneRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSavingPlot(true);
    try {
      const isEditing = Boolean(editingPlotId);
      const url = isEditing ? `${API_URL}/${editingPlotId}` : API_URL;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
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
        throw new Error(
          isGujarati
            ? "સર્વર શરૂ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયાસ કરો."
            : "Server is waking up. Please try again in a moment.",
        );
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
          isEditing ? t("plotUpdatedTitle") : t("plotAddedTitle"),
          isEditing
            ? t("plotUpdatedMsg", { plot: cleanPlot })
            : t("plotAddedMsg", { plot: cleanPlot }),
          undefined,
          { variant: "success" },
        );
      }
    } catch (err: any) {
      setServerError(err.message || "Could not save plot. Please try again.");
    } finally {
      setSavingPlot(false);
    }
  };

  const handleIssueWhatsAppCode = (plot: Plot) => {
    if (!isAdmin || issuingPlotId) return;

    const recipientName =
      plot.plotStatus === "Occupied - Tenant" && plot.tenant?.name
        ? plot.tenant.name
        : plot.owner?.name || plot.plotNo;

    showAlert(
      t("issueCodeTitle"),
      t("issueCodeMsg", { plot: plot.plotNo, name: recipientName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("sendOnWhatsAppBtn"),
          onPress: async () => {
            setIssuingPlotId(plot._id);
            try {
              const res = await fetch(`${AUTH_URL}/reset-plot-password`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${residentToken}`,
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
                data.recipientName || recipientName,
                plot.plotNo,
                data.setupCode,
              );
            } catch (err: any) {
              showAlert(t("requestFailedTitle"), err.message, undefined, {
                variant: "danger",
              });
            } finally {
              setIssuingPlotId(null);
            }
          },
        },
      ],
      { variant: "confirm" },
    );
  };

  const handleDeletePlot = (plot: Plot) => {
    const ownerLabel = plot.owner?.name ? ` (${plot.owner.name})` : "";
    showAlert(
      t("deletePlotTitle"),
      t("deletePlotMsg", { plot: `${plot.plotNo}${ownerLabel}` }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/${plot._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                  Authorization: `Bearer ${residentToken}`,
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
              showAlert(
                t("plotDeletedTitle"),
                t("plotDeletedMsg", { plot: plot.plotNo }),
                undefined,
                { variant: "success" },
              );
            } catch (err: any) {
              showAlert(
                t("requestFailedTitle"),
                err.message || "Please try again.",
                undefined,
                { variant: "danger" },
              );
            }
          },
        },
      ],
      { variant: "danger" },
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
          {wakingUp ? t("wakingUpServer") : t("loadingPlots")}
        </Text>
        {wakingUp && <Text style={styles.loadingSub}>{t("wakingUpSub")}</Text>}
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
              {t("plotsScreenTitle")}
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
            {t("plotsCountSubtitle", {
              shown: filteredPlots.length,
              total: plots.length,
            })}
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
            <Text style={styles.addBtnText}>{t("addPlotBtn")}</Text>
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
          placeholder={t("searchPlotsPlaceholder")}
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
              { key: "ALL", label: t("filterAllPlots") },
              { key: "OCCUPIED", label: t("filterOccupied") },
              { key: "OPEN", label: t("filterOpenPlots") },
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
            <Text style={styles.emptyTitle}>{t("noPlotsFound")}</Text>
            <Text style={styles.emptySub}>{t("emptyPlotsSub")}</Text>
            {hasActiveFilters && (
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={resetFilters}
                activeOpacity={0.85}
              >
                <Text style={styles.resetBtnText}>{t("resetFiltersBtn")}</Text>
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
                    <Text style={styles.plotBadge}>{item.plotNo}</Text>
                  </View>

                  {isAdmin && item.resetRequested && (
                    <View style={styles.resetAlertBadge}>
                      <Ionicons
                        name="alert-circle"
                        size={12}
                        color={colors.danger}
                      />
                      <Text style={styles.resetAlertText}>
                        {t("resetRequestedBadge")}
                      </Text>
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
                    {getStatusLabel(item.plotStatus)}
                  </Text>
                </View>
              </View>

              {Boolean(item.owner?.name) && (
                <Text style={styles.name}>{item.owner!.name}</Text>
              )}

              {item.plotStatus === "Occupied - Tenant" && item.tenant?.name ? (
                <Text style={styles.subText}>
                  {t("tenantTag")}: {item.tenant.name}
                </Text>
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
                      {formatPhoneDisplay(contactPhone)} (
                      {isTenant ? t("tenantTag") : t("ownerTag")})
                    </Text>
                  </View>

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.callBtn}
                      activeOpacity={0.85}
                      onPress={() => Linking.openURL(`tel:${contactPhone}`)}
                    >
                      <Ionicons name="call" size={15} color="#ffffff" />
                      <Text style={styles.actionText}>{t("call")}</Text>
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
                      <Text style={styles.actionText}>{t("whatsapp")}</Text>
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
                    {t("openPlotPrivacyNote")}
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
                          {t("codeBtn")}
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
                    <Text style={styles.editBtnText}>{t("edit")}</Text>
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
                    <Text style={styles.deleteBtnText}>{t("delete")}</Text>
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
                      ? t("editPlotTitle", { plot: plotNo })
                      : t("registerPlotTitle")}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {t("profileSubtitle")}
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
              {/* Section 1: Plot & Occupancy */}
              <Text style={styles.sectionHeading}>
                {t("plotDetailsSection")}
              </Text>

              <Text style={styles.label}>{t("plotNumberLabel")}</Text>
              <AppInput
                ref={plotNoRef}
                placeholder="e.g. B75, A39, or B1-7"
                value={plotNo}
                onChangeText={(text) => {
                  setPlotNo(text);
                  clearFieldError("plotNo");
                }}
                autoCapitalize="characters"
                maxLength={10}
                returnKeyType="next"
                onSubmitEditing={() => ownerNameRef.current?.focus()}
                style={
                  fieldErrors.plotNo ? { borderColor: colors.danger } : undefined
                }
              />
              {fieldErrors.plotNo ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.plotNo}
                  </Text>
                </View>
              ) : (
                <Text style={styles.inlineHintText}>
                  {isGujarati
                    ? "B1–B137 અથવા માન્ય A-વિંગ પ્લોટ નંબર"
                    : "B1–B137 or registered A-wing plot"}
                </Text>
              )}

              <Text style={styles.label}>{t("occupancyStatusLabel")}</Text>
              <View style={styles.statusGrid}>
                {statusOptions.map((opt) => {
                  const selected = plotStatus === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.statusCard,
                        selected && styles.statusCardActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => {
                        setPlotStatus(opt.value);
                        if (opt.value !== "Occupied - Tenant") {
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.tenantName;
                            delete next.tenantPhone;
                            return next;
                          });
                        }
                      }}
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
              <Text style={styles.sectionHeading}>
                {t("ownerDetailsSection")}
              </Text>

              <Text style={styles.label}>{t("ownerFullNameLabel")}</Text>
              <AppInput
                ref={ownerNameRef}
                placeholder="e.g. Rajeshbhai Patel"
                value={ownerName}
                onChangeText={(text) => {
                  setOwnerName(text);
                  clearFieldError("ownerName");
                }}
                returnKeyType="next"
                onSubmitEditing={() => ownerPhoneRef.current?.focus()}
                style={
                  fieldErrors.ownerName
                    ? { borderColor: colors.danger }
                    : undefined
                }
              />
              {fieldErrors.ownerName ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.ownerName}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("ownerMobileLabel")}</Text>
              <AppInput
                ref={ownerPhoneRef}
                placeholder="e.g. 98250 12345"
                keyboardType="phone-pad"
                maxLength={11}
                value={ownerPhone}
                onChangeText={(text) => {
                  setOwnerPhone(formatPhoneInput(text));
                  clearFieldError("ownerPhone");
                }}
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
                style={
                  fieldErrors.ownerPhone
                    ? { borderColor: colors.danger }
                    : undefined
                }
              />
              {fieldErrors.ownerPhone ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.ownerPhone}
                  </Text>
                </View>
              ) : null}

              {/* Section 3: Tenant Info (Conditional) */}
              {plotStatus === "Occupied - Tenant" && (
                <View style={styles.tenantBox}>
                  <Text style={styles.sectionHeading}>
                    {t("renterDetailsSection")}
                  </Text>

                  <Text style={styles.label}>{t("renterNameLabel")}</Text>
                  <AppInput
                    ref={tenantNameRef}
                    placeholder="e.g. Amitbhai Shah"
                    value={tenantName}
                    onChangeText={(text) => {
                      setTenantName(text);
                      clearFieldError("tenantName");
                    }}
                    returnKeyType="next"
                    onSubmitEditing={() => tenantPhoneRef.current?.focus()}
                    style={
                      fieldErrors.tenantName
                        ? { borderColor: colors.danger }
                        : undefined
                    }
                  />
                  {fieldErrors.tenantName ? (
                    <View style={styles.inlineErrorRow}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={14}
                        color={colors.danger}
                      />
                      <Text style={styles.inlineErrorText}>
                        {fieldErrors.tenantName}
                      </Text>
                    </View>
                  ) : null}

                  <Text style={styles.label}>{t("renterMobileLabel")}</Text>
                  <AppInput
                    ref={tenantPhoneRef}
                    placeholder="e.g. 98250 12345"
                    keyboardType="phone-pad"
                    maxLength={11}
                    value={tenantPhone}
                    onChangeText={(text) => {
                      setTenantPhone(formatPhoneInput(text));
                      clearFieldError("tenantPhone");
                    }}
                    returnKeyType="done"
                    onSubmitEditing={handleSavePlot}
                    style={
                      fieldErrors.tenantPhone
                        ? { borderColor: colors.danger }
                        : undefined
                    }
                  />
                  {fieldErrors.tenantPhone ? (
                    <View style={styles.inlineErrorRow}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={14}
                        color={colors.danger}
                      />
                      <Text style={styles.inlineErrorText}>
                        {fieldErrors.tenantPhone}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}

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

            {/* Footer Action Buttons */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeModal}
                disabled={savingPlot}
              >
                <Text style={styles.cancelText}>{t("cancel")}</Text>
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
                      {editingPlotId
                        ? t("saveChangesBtn")
                        : t("saveAndSendCodeBtn")}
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
      paddingBottom: 12,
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
    inlineHintText: {
      fontSize: 11.5,
      fontWeight: "400",
      color: colors.muted,
      marginTop: -6,
      marginBottom: 10,
      lineHeight: 15,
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