import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";
import { AppInput } from "../components/AppInput";

const API_URL = `${API_BASE_URL}/suggestions`;
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const CATEGORIES = [
  "Water",
  "Streetlight",
  "Cleanliness",
  "Security",
  "Other",
] as const;

const STATUSES = ["Received", "In Progress", "Resolved"] as const;

type Category = (typeof CATEGORIES)[number];
type SuggestionStatus = (typeof STATUSES)[number];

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
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Resident submission form state
  const [category, setCategory] = useState<Category>("Water");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Admin inline reply drafts & edit-lock state keyed by suggestion _id
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [editingReplyIds, setEditingReplyIds] = useState<
    Record<string, boolean>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const canAccess = isAdmin || (isResidentLoggedIn && Boolean(residentToken));

  const fetchSuggestions = useCallback(
    async (showSpinner = false) => {
      if (!canAccess) {
        setSuggestions([]);
        return;
      }

      if (showSpinner) setRefreshing(true);
      try {
        const headers: Record<string, string> = {
          "Cache-Control": "no-cache",
        };
        if (isAdmin && adminPin) {
          headers["x-admin-pin"] = adminPin;
        } else if (residentToken) {
          headers["Authorization"] = `Bearer ${residentToken}`;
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
        if (showSpinner) setRefreshing(false);
      }
    },
    [canAccess, isAdmin, adminPin, residentToken],
  );

  useFocusEffect(
    useCallback(() => {
      fetchSuggestions();

      const socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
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
    }, [fetchSuggestions, canAccess, isAdmin, residentPlotNo]),
  );

  const handleSubmitSuggestion = async () => {
    if (!isResidentLoggedIn || !residentToken) {
      Alert.alert(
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
      Alert.alert("Missing Details", "Please write your suggestion first.");
      return;
    }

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

      setMessage("");
      setCategory("Water");
      if (created?._id) {
        setSuggestions((prev) =>
          prev.some((s) => s._id === created._id) ? prev : [created, ...prev],
        );
      }
      Alert.alert(
        "Suggestion Sent",
        "Your private suggestion has been sent to the Krishna Wing Committee.",
      );
    } catch (err: any) {
      Alert.alert("Error", err.message);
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
      Alert.alert("Error", err.message);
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
      Alert.alert("Empty Reply", "Please type a response before saving.");
      return;
    }

    setSavingId(suggestionId);
    try {
      const res = await fetch(`${API_URL}/${suggestionId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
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
      Alert.alert("Error", err.message);
    } finally {
      setSavingId(null);
    }
  };

  const startEditingReply = (item: Suggestion) => {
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
        day: "numeric",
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
      };
    }
    if (status === "In Progress") {
      return {
        bg: "#fef3c7",
        fg: "#b45309",
      };
    }
    return {
      bg: colors.border,
      fg: colors.textSecondary,
    };
  };

  return (
    <SafeAreaView style={sharedStyles.screenContainer}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 80}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: 140 }}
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
          <Text style={styles.header}>Private Suggestion Box</Text>

          {/* Privacy Banner */}
          <View style={styles.privacyBanner}>
            <Ionicons name="lock-closed" size={18} color={colors.accent} />
            <Text style={styles.privacyText}>
              100% Private: Only your plot and the Krishna Wing Committee can
              view your suggestions.
            </Text>
          </View>

          {/* Sign-in Prompt if neither signed in as resident nor admin */}
          {!canAccess ? (
            <View style={sharedStyles.card}>
              <Text style={styles.sectionTitle}>Sign In to Continue</Text>
              <Text style={styles.helperText}>
                Sign in with your Plot No to send a private suggestion or check
                updates from the committee.
              </Text>
              <TouchableOpacity
                style={[sharedStyles.primaryBtn, { marginTop: spacing.md }]}
                onPress={openLoginModal}
              >
                <Text style={sharedStyles.primaryBtnText}>
                  Sign In with Plot No
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Resident Submission Card */}
              {isResidentLoggedIn && (
                <View style={sharedStyles.card}>
                  <Text style={styles.sectionTitle}>
                    New Suggestion (Plot {residentPlotNo})
                  </Text>

                  <Text style={styles.label}>Select Category</Text>
                  <View style={styles.chipRow}>
                    {CATEGORIES.map((cat) => {
                      const active = category === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => setCategory(cat)}
                        >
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

                  <Text style={styles.label}>Your Suggestion</Text>
                  <AppInput
                    placeholder="e.g. Add extra seating near the garden walking track"
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    numberOfLines={3}
                    style={{ minHeight: 84, textAlignVertical: "top" }}
                  />

                  <TouchableOpacity
                    style={sharedStyles.primaryBtn}
                    onPress={handleSubmitSuggestion}
                    disabled={submitting}
                  >
                    <Text style={sharedStyles.primaryBtnText}>
                      {submitting ? "Sending..." : "Send Private Suggestion"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Suggestions List Header */}
              <Text style={styles.listHeading}>
                {isAdmin
                  ? `All Wing Suggestions (${suggestions.length})`
                  : `Your Plot's Suggestions (${suggestions.length})`}
              </Text>

              {suggestions.length === 0 ? (
                <View style={sharedStyles.card}>
                  <Text style={styles.emptyText}>
                    {isAdmin
                      ? "No suggestions submitted by residents yet."
                      : "You haven't submitted any suggestions yet."}
                  </Text>
                </View>
              ) : (
                suggestions.map((item) => {
                  const badge = getStatusStyle(item.status);
                  const hasSavedReply = Boolean(item.adminReply?.trim());
                  const isEditingReply =
                    !hasSavedReply || Boolean(editingReplyIds[item._id]);

                  return (
                    <View key={item._id} style={sharedStyles.card}>
                      <View style={styles.cardHeader}>
                        <View style={styles.metaLeft}>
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

                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: badge.bg },
                          ]}
                        >
                          <Text
                            style={[styles.statusText, { color: badge.fg }]}
                          >
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.dateText}>
                        Submitted on {formatDate(item.createdAt)}
                      </Text>

                      <Text style={styles.messageText}>{item.message}</Text>

                      {/* Official Reply Display for Residents */}
                      {hasSavedReply && !isAdmin && (
                        <View style={styles.replyBox}>
                          <Text style={styles.replyLabel}>
                            Committee Response:
                          </Text>
                          <Text style={styles.replyBody}>
                            {item.adminReply}
                          </Text>
                        </View>
                      )}

                      {/* Committee Admin Controls */}
                      {isAdmin && (
                        <View style={styles.adminPanel}>
                          <Text style={styles.label}>Update Status</Text>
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
                            style={[styles.label, { marginTop: spacing.md }]}
                          >
                            Official Committee Reply
                          </Text>

                          {!isEditingReply ? (
                            <View style={styles.replyBox}>
                              <View style={styles.lockedReplyHeader}>
                                <Text style={styles.replyLabel}>
                                  Saved Committee Response
                                </Text>
                                <TouchableOpacity
                                  style={styles.editReplyBtn}
                                  onPress={() => startEditingReply(item)}
                                >
                                  <Ionicons
                                    name="create-outline"
                                    size={15}
                                    color={colors.accent}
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
                          ) : (
                            <>
                              <AppInput
                                placeholder="Write a reply visible only to this plot..."
                                value={
                                  replyDrafts[item._id] ?? item.adminReply ?? ""
                                }
                                onChangeText={(val) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [item._id]: val,
                                  }))
                                }
                                multiline
                                numberOfLines={2}
                                style={{
                                  minHeight: 64,
                                  textAlignVertical: "top",
                                }}
                              />

                              <View style={styles.adminFooterRow}>
                                <TouchableOpacity
                                  style={styles.saveReplyBtn}
                                  onPress={() => handleSaveReply(item._id)}
                                  disabled={savingId === item._id}
                                >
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
                              </View>
                            </>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      fontSize: 22,
      fontWeight: "700",
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      color: colors.text,
    },
    privacyBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.sm,
      marginBottom: spacing.md,
    },
    privacyText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
      lineHeight: 18,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
      marginBottom: spacing.sm,
    },
    listHeading: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    },
    helperText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    label: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: spacing.md,
    },
    chip: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    chipActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accent,
    },
    chipText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    chipTextActive: {
      color: "#ffffff",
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
      gap: 8,
    },
    metaLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    plotTag: {
      backgroundColor: colors.accent,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    plotTagText: {
      color: "#ffffff",
      fontSize: 12,
      fontWeight: "700",
    },
    categoryText: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    statusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    statusText: {
      fontSize: 11,
      fontWeight: "700",
    },
    dateText: {
      fontSize: 12,
      color: colors.muted,
      marginTop: 4,
    },
    messageText: {
      fontSize: 16,
      color: colors.text,
      marginTop: spacing.sm,
      lineHeight: 22,
    },
    replyBox: {
      marginTop: spacing.xs,
      padding: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.successLight,
      borderLeftWidth: 3,
      borderLeftColor: colors.success,
    },
    lockedReplyHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    replyLabel: {
      fontSize: 12,
      fontWeight: "700",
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
      paddingHorizontal: 8,
      borderRadius: radius.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editReplyText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.accent,
    },
    adminPanel: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    statusBtnRow: {
      flexDirection: "row",
      gap: 8,
      flexWrap: "wrap",
    },
    statusChoiceBtn: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    statusChoiceBtnActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accent,
    },
    statusChoiceText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    statusChoiceTextActive: {
      color: "#ffffff",
    },
    adminFooterRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: spacing.xs,
    },
    saveReplyBtn: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    saveReplyText: {
      color: "#ffffff",
      fontSize: 13,
      fontWeight: "700",
    },
    cancelEditBtn: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: radius.sm,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelEditText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
    },
  });
