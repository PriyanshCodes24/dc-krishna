import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
// @ts-ignore socket.io-client's package exports prevent TypeScript from resolving its bundled declarations.
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";
import { AppInput, AppInputRef } from "../components/AppInput";
import { useAlert } from "../context/AlertContext";

const API_URL = `${API_BASE_URL}/suggestions`;
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const CATEGORIES = [
  "Water",
  "Streetlight",
  "Cleanliness",
  "Security",
  "Other",
] as const;

const CATEGORY_META: Record<
  (typeof CATEGORIES)[number],
  { icon: keyof typeof Ionicons.glyphMap; tint: string }
> = {
  Water: { icon: "water-outline", tint: "#0ea5e9" },
  Streetlight: { icon: "bulb-outline", tint: "#f59e0b" },
  Cleanliness: { icon: "sparkles-outline", tint: "#10b981" },
  Security: { icon: "shield-checkmark-outline", tint: "#6366f1" },
  Other: { icon: "chatbox-ellipses-outline", tint: "#64748b" },
};

const STATUSES = ["Received", "In Progress", "Resolved"] as const;

type Category = (typeof CATEGORIES)[number];
type SuggestionStatus = (typeof STATUSES)[number];
type StatusFilter = "ALL" | SuggestionStatus;

interface Suggestion {
  _id: string;
  plotNo: string;
  category: Category;
  message: string;
  status: SuggestionStatus;
  adminReply?: string;
  createdAt: string;
}

const parseJsonSafe = async (res: Response) => {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      res.status === 404
        ? "Suggestions API is not live on the server yet. Please deploy backend updates."
        : "Server is waking up or unavailable. Please try again in a few seconds.",
    );
  }
};

export default function SuggestionsScreen() {
  const {
    isAdmin,
    adminPin,
    isResidentLoggedIn,
    residentPlotNo,
    residentToken,
    openLoginModal,
  } = useAuth();
  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");

  // Resident New Suggestion Modal state
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [category, setCategory] = useState<Category>("Water");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [serverError, setServerError] = useState("");

  const messageRef = useRef<AppInputRef>(null);

  // Admin inline reply drafts, edit-lock state & inline errors keyed by suggestion _id
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [editingReplyIds, setEditingReplyIds] = useState<
    Record<string, boolean>
  >({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const replyRefs = useRef<Record<string, AppInputRef | null>>({});

  const canAccess = isAdmin || (isResidentLoggedIn && Boolean(residentToken));

  useEffect(() => {
    if (!createModalVisible) return;
    const timer = setTimeout(() => {
      messageRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [createModalVisible]);

  const clearReplyError = (id: string) => {
    setReplyErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const resetForm = () => {
    setCategory("Water");
    setMessage("");
    setMessageError("");
    setServerError("");
  };

  const closeCreateModal = () => {
    if (submitting) return;
    setCreateModalVisible(false);
    resetForm();
  };

  const fetchSuggestions = useCallback(
    async (showSpinner = false) => {
      if (!canAccess) {
        setSuggestions([]);
        setLoading(false);
        return;
      }

      if (showSpinner) setRefreshing(true);
      try {
        const headers: Record<string, string> = {
          "Cache-Control": "no-cache",
        };
        if (residentToken) {
          headers["Authorization"] = `Bearer ${residentToken}`;
        }
        if (isAdmin && adminPin) {
          headers["x-admin-pin"] = adminPin;
        }

        const res = await fetch(`${API_URL}?t=${Date.now()}`, { headers });
        const data = await parseJsonSafe(res);
        if (res.ok && Array.isArray(data)) {
          const valid = data.filter((s) => s && s._id);
          setSuggestions(valid);
          setReplyDrafts((prev) => {
            const next = { ...prev };
            valid.forEach((s: Suggestion) => {
              if (next[s._id] === undefined) {
                next[s._id] = s.adminReply || "";
              }
            });
            return next;
          });
        }
      } catch (err: any) {
        console.warn("Suggestions fetch skipped:", err.message);
      } finally {
        setLoading(false);
        if (showSpinner) setRefreshing(false);
      }
    },
    [canAccess, isAdmin, adminPin, residentToken],
  );

  useFocusEffect(
    useCallback(() => {
      if (!residentToken) return;
      fetchSuggestions();

      const socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        auth: { token: residentToken },
      });

      socket.on(
        "suggestions:updated",
        (payload: {
          type: string;
          suggestion?: Suggestion;
          id?: string;
          plotNo?: string;
        }) => {
          if (!canAccess) return;

          const isRelevant =
            isAdmin ||
            (residentPlotNo &&
              payload.plotNo?.toUpperCase() === residentPlotNo.toUpperCase());

          if (!isRelevant) return;

          if (payload.type === "created" && payload.suggestion?._id) {
            setSuggestions((prev) =>
              prev.some((s) => s._id === payload.suggestion!._id)
                ? prev
                : [payload.suggestion!, ...prev],
            );
          } else if (payload.type === "updated" && payload.suggestion?._id) {
            setSuggestions((prev) =>
              prev.map((s) =>
                s._id === payload.suggestion!._id ? payload.suggestion! : s,
              ),
            );
          } else if (payload.type === "deleted" && payload.id) {
            setSuggestions((prev) => prev.filter((s) => s._id !== payload.id));
          } else {
            fetchSuggestions();
          }
        },
      );

      const interval = setInterval(() => {
        fetchSuggestions();
      }, 20000);

      return () => {
        socket.disconnect();
        clearInterval(interval);
      };
    }, [fetchSuggestions, canAccess, isAdmin, residentPlotNo, residentToken]),
  );

  const handleSubmitSuggestion = async () => {
    setServerError("");

    if (!isResidentLoggedIn || !residentToken) {
      showAlert(
        "Sign In Required",
        "Please sign in with your Plot No to send a private suggestion.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: openLoginModal },
        ],
      );
      return;
    }

    if (!message.trim()) {
      setMessageError("Please write your suggestion.");
      messageRef.current?.focus();
      return;
    }

    setMessageError("");
    setSubmitting(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
        },
        body: JSON.stringify({
          category,
          message: message.trim(),
        }),
      });
      const created = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(created.error || "Failed to send suggestion.");
      }

      setCreateModalVisible(false);
      resetForm();
      if (created?._id) {
        setSuggestions((prev) =>
          prev.some((s) => s._id === created._id) ? prev : [created, ...prev],
        );
      }
      showAlert(
        "Suggestion Sent",
        "Your private suggestion has been sent to the Krishna Wing Committee.",
      );
    } catch (err: any) {
      setServerError(err.message || "Failed to send suggestion.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (
    suggestionId: string,
    newStatus: SuggestionStatus,
  ) => {
    setSavingId(suggestionId);
    try {
      const target = suggestions.find((s) => s._id === suggestionId);
      const res = await fetch(`${API_URL}/${suggestionId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          status: newStatus,
          adminReply: target?.adminReply ?? "",
        }),
      });
      const updated = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(updated.error || "Failed to update status.");
      }

      if (updated?._id) {
        setSuggestions((prev) =>
          prev.map((s) => (s._id === updated._id ? updated : s)),
        );
      }
    } catch (err: any) {
      showAlert("Error", err.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveReply = async (suggestionId: string) => {
    const target = suggestions.find((s) => s._id === suggestionId);
    const trimmedReply = (
      replyDrafts[suggestionId] ??
      target?.adminReply ??
      ""
    ).trim();

    if (!trimmedReply) {
      setReplyErrors((prev) => ({
        ...prev,
        [suggestionId]: "Please type a response before saving.",
      }));
      replyRefs.current[suggestionId]?.focus();
      return;
    }

    clearReplyError(suggestionId);
    setSavingId(suggestionId);
    try {
      const res = await fetch(`${API_URL}/${suggestionId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          status: target?.status || "Received",
          adminReply: trimmedReply,
        }),
      });
      const updated = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(updated.error || "Failed to save reply.");
      }

      if (updated?._id) {
        setSuggestions((prev) =>
          prev.map((s) => (s._id === updated._id ? updated : s)),
        );
        setReplyDrafts((prev) => ({
          ...prev,
          [suggestionId]: updated.adminReply || "",
        }));
        setEditingReplyIds((prev) => ({
          ...prev,
          [suggestionId]: false,
        }));
      }
    } catch (err: any) {
      setReplyErrors((prev) => ({
        ...prev,
        [suggestionId]: err.message || "Failed to save reply.",
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteSuggestion = (item: Suggestion) => {
    if (!isAdmin) return;

    showAlert(
      "Delete Suggestion?",
      `Are you sure you want to delete this ${item.category} suggestion from Plot ${item.plotNo}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setSavingId(item._id);
            try {
              const res = await fetch(`${API_URL}/${item._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                  Authorization: `Bearer ${residentToken}`,
                },
              });
              const data = await parseJsonSafe(res);
              if (!res.ok) {
                throw new Error(data.error || "Failed to delete suggestion.");
              }
              setSuggestions((prev) => prev.filter((s) => s._id !== item._id));
            } catch (err: any) {
              showAlert("Error", err.message);
            } finally {
              setSavingId(null);
            }
          },
        },
      ],
    );
  };

  const startEditingReply = (item: Suggestion) => {
    clearReplyError(item._id);
    setReplyDrafts((prev) => ({
      ...prev,
      [item._id]: item.adminReply || "",
    }));
    setEditingReplyIds((prev) => ({
      ...prev,
      [item._id]: true,
    }));
  };

  const cancelEditingReply = (item: Suggestion) => {
    clearReplyError(item._id);
    setReplyDrafts((prev) => ({
      ...prev,
      [item._id]: item.adminReply || "",
    }));
    setEditingReplyIds((prev) => ({
      ...prev,
      [item._id]: false,
    }));
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  };

  const getStatusStyle = (status: SuggestionStatus) => {
    if (status === "Resolved") {
      return {
        bg: colors.successLight,
        fg: colors.success,
        dot: colors.success,
      };
    }
    if (status === "In Progress") {
      return {
        bg: colors.warningLight,
        fg: colors.warning,
        dot: colors.warning,
      };
    }
    return {
      bg: colors.inputBg,
      fg: colors.textSecondary,
      dot: colors.muted,
    };
  };

  const pendingCount = useMemo(
    () => suggestions.filter((s) => s.status !== "Resolved").length,
    [suggestions],
  );

  const resolvedCount = useMemo(
    () => suggestions.filter((s) => s.status === "Resolved").length,
    [suggestions],
  );

  const filteredSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.plotNo.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.message.toLowerCase().includes(q)
      );
    });
  }, [suggestions, statusFilter, search]);

  if (loading && suggestions.length === 0 && canAccess) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading private suggestions...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={sharedStyles.screenContainer}
      edges={["left", "right"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 80}
      >
        {/* Clean Header Bar with Balanced CTA Button */}
        <View style={styles.headerRow}>
          <View style={styles.titleGroup}>
            <Text style={styles.header} numberOfLines={1}>
              Suggestion Box
            </Text>
            <Text style={styles.subHeaderLabel} numberOfLines={1}>
              {isAdmin
                ? "Krishna Parivaar • Committee Desk"
                : residentPlotNo
                  ? `Plot ${residentPlotNo} • Direct to Committee`
                  : "Krishna Parivaar • Resident Desk"}
            </Text>
          </View>

          {isResidentLoggedIn && (
            <TouchableOpacity
              style={styles.newSuggestionBtn}
              onPress={() => setCreateModalVisible(true)}
              activeOpacity={0.85}
            >
              <View style={styles.btnIconCircle}>
                <Ionicons name="add" size={15} color={colors.primary} />
              </View>
              <Text style={styles.newSuggestionBtnText}>New Suggestion</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Full-Width Privacy Strip */}
        <View style={styles.privacyBanner}>
          <Ionicons name="lock-closed" size={13} color={colors.success} />
          <Text style={styles.privacyBannerText}>
            100% private to your plot & committee
          </Text>
        </View>

        {/* Sign-in Gate if neither signed in as resident nor admin */}
        {!canAccess ? (
          <View style={[sharedStyles.card, styles.signInCard]}>
            <View style={styles.lockCircle}>
              <Ionicons
                name="shield-checkmark-outline"
                size={30}
                color={colors.primary}
              />
            </View>
            <Text style={styles.signInTitle}>Private Resident Desk</Text>
            <Text style={styles.helperText}>
              Sign in with your Krishna wing Plot No to share water,
              streetlight, cleanliness, or security suggestions directly with
              the committee.
            </Text>
            <TouchableOpacity
              style={[
                sharedStyles.primaryBtn,
                { width: "100%", marginTop: spacing.md },
              ]}
              onPress={openLoginModal}
              activeOpacity={0.85}
            >
              <Text style={sharedStyles.primaryBtnText}>
                Sign In with Plot No
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Status Summary Strip (Admin & Resident) */}
            {suggestions.length > 0 && (
              <View style={styles.summaryStrip}>
                <View style={styles.summaryLeft}>
                  <View style={styles.summaryIconBox}>
                    <Ionicons
                      name="time-outline"
                      size={18}
                      color={colors.warning}
                    />
                  </View>
                  <View>
                    <Text style={styles.summaryLabel}>
                      {isAdmin ? "Pending Action" : "Your Submissions"}
                    </Text>
                    <Text style={styles.summaryValue}>
                      {pendingCount}{" "}
                      <Text style={styles.summaryMuted}>
                        Open / {suggestions.length} Total
                      </Text>
                    </Text>
                  </View>
                </View>

                <View style={styles.resolvedPill}>
                  <Ionicons
                    name="checkmark-done"
                    size={14}
                    color={colors.success}
                  />
                  <Text style={styles.resolvedPillText}>
                    {resolvedCount} Resolved
                  </Text>
                </View>
              </View>
            )}

            {/* Admin-Only Search Bar */}
            {isAdmin && (
              <View style={styles.searchWrapper}>
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={colors.muted}
                  style={styles.searchIcon}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search plot, category, or suggestion..."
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
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={colors.muted}
                    />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Status Filter Pills */}
            <View style={styles.filterContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterScroll}
              >
                {(
                  [
                    { key: "ALL", label: `All (${suggestions.length})` },
                    { key: "Received", label: "Received" },
                    { key: "In Progress", label: "In Progress" },
                    { key: "Resolved", label: "Resolved" },
                  ] as const
                ).map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[
                        styles.filterPill,
                        active && styles.filterPillActive,
                      ]}
                      onPress={() => setStatusFilter(tab.key)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Suggestions Feed */}
            <ScrollView
              contentContainerStyle={{ paddingBottom: 140 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => fetchSuggestions(true)}
                  colors={[colors.accent]}
                  tintColor={colors.accent}
                />
              }
            >
              {filteredSuggestions.length === 0 ? (
                <View style={[sharedStyles.card, styles.emptyCard]}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons
                      name="chatbox-ellipses-outline"
                      size={28}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>No suggestions found</Text>
                  <Text style={styles.emptySub}>
                    {statusFilter !== "ALL" || search.trim()
                      ? "Try clearing your search or switching status filters above."
                      : isAdmin
                        ? "No suggestions submitted by residents yet."
                        : "Tap '+ New Suggestion' above to share an idea with the committee."}
                  </Text>
                  {isResidentLoggedIn &&
                    statusFilter === "ALL" &&
                    !search.trim() && (
                      <TouchableOpacity
                        style={styles.emptyActionBtn}
                        onPress={() => setCreateModalVisible(true)}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name="add-circle-outline"
                          size={16}
                          color={colors.primary}
                        />
                        <Text style={styles.emptyActionText}>
                          Write First Suggestion
                        </Text>
                      </TouchableOpacity>
                    )}
                </View>
              ) : (
                filteredSuggestions.map((item) => {
                  const badge = getStatusStyle(item.status);
                  const catMeta =
                    CATEGORY_META[item.category] || CATEGORY_META.Other;
                  const hasSavedReply = Boolean(item.adminReply?.trim());
                  const isEditingReply =
                    !hasSavedReply || Boolean(editingReplyIds[item._id]);
                  const replyError = replyErrors[item._id];

                  return (
                    <View
                      key={item._id}
                      style={[
                        sharedStyles.card,
                        styles.suggestionCard,
                        { borderLeftColor: catMeta.tint },
                      ]}
                    >
                      {/* Card Header */}
                      <View style={styles.cardHeader}>
                        <View style={styles.metaLeft}>
                          <View
                            style={[
                              styles.catIconBox,
                              { backgroundColor: `${catMeta.tint}1F` },
                            ]}
                          >
                            <Ionicons
                              name={catMeta.icon}
                              size={17}
                              color={catMeta.tint}
                            />
                          </View>

                          <View>
                            <View style={styles.titleLine}>
                              {isAdmin && (
                                <View style={styles.plotTag}>
                                  <Text style={styles.plotTagText}>
                                    Plot {item.plotNo}
                                  </Text>
                                </View>
                              )}
                              <Text style={styles.categoryText}>
                                {item.category}
                              </Text>
                            </View>

                            <View style={styles.dateRow}>
                              <Ionicons
                                name="calendar-outline"
                                size={11.5}
                                color={colors.muted}
                              />
                              <Text style={styles.dateText}>
                                {formatDate(item.createdAt)}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: badge.bg },
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: badge.dot },
                            ]}
                          />
                          <Text
                            style={[styles.statusText, { color: badge.fg }]}
                          >
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      {/* Suggestion Message */}
                      <Text style={styles.messageText}>{item.message}</Text>

                      {/* Official Reply Display for Residents */}
                      {hasSavedReply && !isAdmin && (
                        <View style={styles.replyBox}>
                          <View style={styles.replyHeaderRow}>
                            <Ionicons
                              name="checkmark-circle"
                              size={15}
                              color={colors.success}
                            />
                            <Text style={styles.replyLabel}>
                              Committee Response
                            </Text>
                          </View>
                          <Text style={styles.replyBody}>
                            {item.adminReply}
                          </Text>
                        </View>
                      )}

                      {/* Committee Admin Controls */}
                      {isAdmin && (
                        <View style={styles.adminPanel}>
                          <Text style={styles.adminSectionLabel}>
                            UPDATE STATUS
                          </Text>
                          <View style={styles.statusBtnRow}>
                            {STATUSES.map((st) => {
                              const selected = item.status === st;
                              return (
                                <TouchableOpacity
                                  key={st}
                                  style={[
                                    styles.statusChoiceBtn,
                                    selected && styles.statusChoiceBtnActive,
                                  ]}
                                  onPress={() =>
                                    handleStatusChange(item._id, st)
                                  }
                                  disabled={savingId === item._id}
                                >
                                  <Text
                                    style={[
                                      styles.statusChoiceText,
                                      selected && styles.statusChoiceTextActive,
                                    ]}
                                  >
                                    {st}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>

                          <Text
                            style={[
                              styles.adminSectionLabel,
                              { marginTop: spacing.md },
                            ]}
                          >
                            OFFICIAL COMMITTEE REPLY
                          </Text>

                          {!isEditingReply ? (
                            <>
                              <View style={styles.replyBox}>
                                <View style={styles.lockedReplyHeader}>
                                  <View style={styles.replyHeaderRow}>
                                    <Ionicons
                                      name="checkmark-circle"
                                      size={15}
                                      color={colors.success}
                                    />
                                    <Text style={styles.replyLabel}>
                                      Saved Response
                                    </Text>
                                  </View>
                                  <TouchableOpacity
                                    style={styles.editReplyBtn}
                                    onPress={() => startEditingReply(item)}
                                  >
                                    <Ionicons
                                      name="create-outline"
                                      size={14}
                                      color={colors.primary}
                                    />
                                    <Text style={styles.editReplyText}>
                                      Edit Reply
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                                <Text style={styles.replyBody}>
                                  {item.adminReply}
                                </Text>
                              </View>

                              <View style={styles.adminFooterRow}>
                                <TouchableOpacity
                                  style={[
                                    styles.adminDeleteBtn,
                                    { marginLeft: "auto" },
                                  ]}
                                  onPress={() => handleDeleteSuggestion(item)}
                                  disabled={savingId === item._id}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons
                                    name="trash-outline"
                                    size={14}
                                    color={colors.danger}
                                  />
                                  <Text style={styles.adminDeleteText}>
                                    Delete
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </>
                          ) : (
                            <>
                              <AppInput
                                ref={(el) => {
                                  replyRefs.current[item._id] = el;
                                }}
                                placeholder="Write a reply visible only to this plot..."
                                value={
                                  replyDrafts[item._id] ?? item.adminReply ?? ""
                                }
                                onChangeText={(val) => {
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [item._id]: val,
                                  }));
                                  clearReplyError(item._id);
                                }}
                                multiline
                                numberOfLines={2}
                                style={[
                                  {
                                    minHeight: 68,
                                    textAlignVertical: "top",
                                  },
                                  replyError
                                    ? { borderColor: colors.danger }
                                    : undefined,
                                ]}
                              />
                              {replyError ? (
                                <View style={styles.inlineErrorRow}>
                                  <Ionicons
                                    name="alert-circle-outline"
                                    size={14}
                                    color={colors.danger}
                                  />
                                  <Text style={styles.inlineErrorText}>
                                    {replyError}
                                  </Text>
                                </View>
                              ) : null}

                              <View style={styles.adminFooterRow}>
                                <TouchableOpacity
                                  style={styles.saveReplyBtn}
                                  onPress={() => handleSaveReply(item._id)}
                                  disabled={savingId === item._id}
                                  activeOpacity={0.85}
                                >
                                  <Ionicons
                                    name="checkmark-circle-outline"
                                    size={16}
                                    color="#ffffff"
                                  />
                                  <Text style={styles.saveReplyText}>
                                    {savingId === item._id
                                      ? "Saving..."
                                      : "Save Reply"}
                                  </Text>
                                </TouchableOpacity>

                                {hasSavedReply && (
                                  <TouchableOpacity
                                    style={styles.cancelEditBtn}
                                    onPress={() => cancelEditingReply(item)}
                                    disabled={savingId === item._id}
                                  >
                                    <Text style={styles.cancelEditText}>
                                      Cancel
                                    </Text>
                                  </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                  style={[
                                    styles.adminDeleteBtn,
                                    { marginLeft: "auto" },
                                  ]}
                                  onPress={() => handleDeleteSuggestion(item)}
                                  disabled={savingId === item._id}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons
                                    name="trash-outline"
                                    size={14}
                                    color={colors.danger}
                                  />
                                  <Text style={styles.adminDeleteText}>
                                    Delete
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </>
        )}
      </KeyboardAvoidingView>

      {/* Resident New Suggestion Modal */}
      <Modal
        visible={createModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCreateModal}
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
                  <Ionicons
                    name="lock-closed"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View>
                  <Text style={styles.modalTitle}>New Private Suggestion</Text>
                  <Text style={styles.modalSubtitle}>
                    Plot {residentPlotNo} • Visible only to Committee
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={closeCreateModal}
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
              <Text style={styles.sectionHeading}>SELECT CATEGORY</Text>
              <View style={styles.chipRow}>
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  const meta = CATEGORY_META[cat];
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.chip, active && styles.chipActive]}
                      activeOpacity={0.8}
                      onPress={() => setCategory(cat)}
                    >
                      <Ionicons
                        name={meta.icon}
                        size={16}
                        color={active ? "#ffffff" : meta.tint}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.sectionHeading}>SUGGESTION DETAILS</Text>
              <Text style={styles.label}>Your Suggestion *</Text>
              <AppInput
                ref={messageRef}
                placeholder="e.g. Add extra seating near the garden walking track"
                value={message}
                onChangeText={(text) => {
                  setMessage(text);
                  if (messageError) setMessageError("");
                  if (serverError) setServerError("");
                }}
                multiline
                numberOfLines={4}
                style={[
                  { minHeight: 100, textAlignVertical: "top" },
                  messageError ? { borderColor: colors.danger } : undefined,
                ]}
              />
              {messageError ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>{messageError}</Text>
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

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeCreateModal}
                disabled={submitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                onPress={handleSubmitSuggestion}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name="paper-plane-outline"
                      size={16}
                      color="#ffffff"
                    />
                    <Text style={styles.submitBtnText}>Send Suggestion</Text>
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
      marginBottom: spacing.sm,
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
    newSuggestionBtn: {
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
    btnIconCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#ffffff",
      alignItems: "center",
      justifyContent: "center",
    },
    newSuggestionBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
      letterSpacing: 0.15,
    },
    privacyBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.successLight,
      borderRadius: radius.md,
      paddingHorizontal: 11,
      paddingVertical: 7,
      marginBottom: spacing.sm,
    },
    privacyBannerText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.success,
    },
    signInCard: {
      alignItems: "center",
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
    },
    lockCircle: {
      width: 58,
      height: 58,
      borderRadius: radius.full,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.md,
    },
    signInTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 6,
    },
    helperText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 21,
      textAlign: "center",
    },
    summaryStrip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: spacing.sm,
    },
    summaryLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    summaryIconBox: {
      width: 34,
      height: 34,
      borderRadius: radius.md,
      backgroundColor: colors.warningLight,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryLabel: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.muted,
    },
    summaryValue: {
      fontSize: 15.5,
      fontWeight: "800",
      color: colors.text,
    },
    summaryMuted: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.muted,
    },
    resolvedPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.successLight,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.full,
    },
    resolvedPillText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.success,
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
    filterPill: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.full,
    },
    filterPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterPillText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    filterPillTextActive: {
      color: "#ffffff",
      fontWeight: "700",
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
      paddingHorizontal: spacing.md,
      lineHeight: 19,
    },
    emptyActionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: spacing.md,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: radius.full,
      backgroundColor: colors.primaryLight,
    },
    emptyActionText: {
      fontSize: 13.5,
      fontWeight: "700",
      color: colors.primary,
    },
    suggestionCard: {
      borderLeftWidth: 4,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    metaLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    catIconBox: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    titleLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    plotTag: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: radius.sm,
    },
    plotTagText: {
      color: colors.primary,
      fontSize: 11.5,
      fontWeight: "800",
      letterSpacing: 0.2,
    },
    categoryText: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusText: {
      fontSize: 10.5,
      fontWeight: "800",
      letterSpacing: 0.35,
    },
    dateRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 2,
    },
    dateText: {
      fontSize: 12,
      color: colors.muted,
      fontWeight: "500",
    },
    messageText: {
      fontSize: 14,
      color: colors.text,
      marginTop: spacing.md,
      lineHeight: 21,
    },
    replyBox: {
      marginTop: spacing.md,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.successLight,
      borderLeftWidth: 3,
      borderLeftColor: colors.success,
    },
    replyHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 4,
    },
    lockedReplyHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    replyLabel: {
      fontSize: 12.5,
      fontWeight: "800",
      color: colors.success,
    },
    replyBody: {
      fontSize: 14,
      color: colors.text,
      lineHeight: 20,
    },
    editReplyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 4,
      paddingHorizontal: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editReplyText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    adminPanel: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    adminSectionLabel: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.7,
      color: colors.muted,
      marginBottom: 6,
    },
    statusBtnRow: {
      flexDirection: "row",
      gap: 8,
    },
    statusChoiceBtn: {
      flex: 1,
      paddingVertical: 8.5,
      paddingHorizontal: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
      alignItems: "center",
    },
    statusChoiceBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    statusChoiceText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    statusChoiceTextActive: {
      color: "#ffffff",
    },
    adminFooterRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: spacing.sm,
    },
    saveReplyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      backgroundColor: colors.success,
    },
    saveReplyText: {
      color: "#ffffff",
      fontSize: 13.5,
      fontWeight: "700",
    },
    cancelEditBtn: {
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelEditText: {
      color: colors.textSecondary,
      fontSize: 13.5,
      fontWeight: "600",
    },
    adminDeleteBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      backgroundColor: colors.dangerLight,
    },
    adminDeleteText: {
      fontSize: 13.5,
      fontWeight: "700",
      color: colors.danger,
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
    label: {
      fontSize: 12.5,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    chipTextActive: {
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
    submitBtn: {
      flex: 1.6,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    submitBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
  });