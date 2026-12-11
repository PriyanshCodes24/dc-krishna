import { useCallback, useState, useMemo, useRef, useEffect } from "react";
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
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";
import { AppInput, AppInputRef } from "../components/AppInput";
// @ts-ignore socket.io-client types are not resolved through this package's exports map.
import { io } from "socket.io-client";
import { useAlert } from "../context/AlertContext";

const API_URL = `${API_BASE_URL}/polls`;
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, "");

interface PollOption {
  _id: string;
  text: string;
  votes: string[];
}

interface Poll {
  _id: string;
  question: string;
  description?: string;
  options: PollOption[];
  isClosed: boolean;
  createdAt: string;
}

type PollFilter = "ALL" | "OPEN" | "CLOSED" | "MY_VOTES";

const parseJsonSafe = async (res: Response) => {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      res.status === 404
        ? "Polls API is not live on the server yet. Please deploy backend updates."
        : "Server is waking up or unavailable. Please try again in a few seconds.",
    );
  }
};

export default function PollsScreen() {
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

  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<PollFilter>("ALL");

  // Create Poll Modal states
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<string[]>(["Yes", "No"]);
  const [submitting, setSubmitting] = useState(false);

  // Modal input refs
  const questionRef = useRef<AppInputRef>(null);
  const descriptionRef = useRef<AppInputRef>(null);
  const optionRefs = useRef<(AppInputRef | null)[]>([]);

  useEffect(() => {
    if (!createModalVisible) return;
    const timer = setTimeout(() => {
      questionRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [createModalVisible]);

  // Voting & Admin action states
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const [togglingPollId, setTogglingPollId] = useState<string | null>(null);

  const resetForm = () => {
    setQuestion("");
    setDescription("");
    setOptions(["Yes", "No"]);
  };

  const closeCreateModal = () => {
    if (submitting) return;
    setCreateModalVisible(false);
    resetForm();
  };

  const fetchPolls = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}?t=${Date.now()}`, {
        headers: { "Cache-Control": "no-cache" },
      });
      const data = await parseJsonSafe(res);
      if (Array.isArray(data)) {
        setPolls(data.filter((p) => p && p._id));
      }
    } catch (err) {
      console.error("Failed to fetch polls:", err);
    } finally {
      setLoading(false);
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  // Fetch on tab focus + Socket.IO live sync + 15s fallback refresh
  useFocusEffect(
    useCallback(() => {
      fetchPolls();

      const socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
      });

      socket.on(
        "polls:updated",
        (payload: { type: string; poll?: Poll; id?: string }) => {
          if (payload.type === "created" && payload.poll?._id) {
            setPolls((prev) =>
              prev.some((p) => p._id === payload.poll!._id)
                ? prev
                : [payload.poll!, ...prev],
            );
          } else if (payload.type === "updated" && payload.poll?._id) {
            setPolls((prev) =>
              prev.map((p) =>
                p._id === payload.poll!._id ? payload.poll! : p,
              ),
            );
          } else if (payload.type === "deleted" && payload.id) {
            setPolls((prev) => prev.filter((p) => p._id !== payload.id));
          } else {
            fetchPolls();
          }
        },
      );

      const interval = setInterval(() => {
        fetchPolls();
      }, 15000);

      return () => {
        socket.disconnect();
        clearInterval(interval);
      };
    }, [fetchPolls]),
  );

  const updateOptionText = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    setOptions(next);
  };

  const addOptionField = () => {
    if (options.length >= 5) return;
    const nextIndex = options.length;
    setOptions([...options, ""]);
    setTimeout(() => {
      optionRefs.current[nextIndex]?.focus();
    }, 100);
  };

  const removeOptionField = (index: number) => {
    if (options.length <= 2) return;
    setOptions(options.filter((_, idx) => idx !== index));
  };

  const handleCreatePoll = async () => {
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleanOptions.length < 2) {
      showAlert(
        "Missing Info",
        "Enter a poll question and at least 2 options.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          question: question.trim(),
          description: description.trim(),
          options: cleanOptions,
        }),
      });
      const created = await parseJsonSafe(res);
      if (!res.ok) throw new Error(created.error || "Failed to create poll");

      setCreateModalVisible(false);
      resetForm();
      if (created?._id) {
        setPolls((prev) =>
          prev.some((p) => p._id === created._id) ? prev : [created, ...prev],
        );
      }
    } catch (err: any) {
      showAlert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (poll: Poll, optionId: string) => {
    if (votingOptionId) return;

    if (poll.isClosed) {
      showAlert("Voting Closed", "This poll is no longer accepting votes.");
      return;
    }

    if (!isResidentLoggedIn || !residentToken) {
      showAlert(
        "Sign In Required",
        "Please sign in with your Plot No first so each plot gets one vote.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: openLoginModal },
        ],
      );
      return;
    }

    setVotingOptionId(optionId);
    try {
      const res = await fetch(`${API_URL}/${poll._id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
        },
        body: JSON.stringify({ optionId }),
      });
      const updatedPoll = await parseJsonSafe(res);
      if (!res.ok) {
        showAlert("Vote Failed", updatedPoll.error || "Could not record vote.");
        return;
      }

      if (updatedPoll?._id) {
        setPolls((prev) =>
          prev.map((p) => (p._id === updatedPoll._id ? updatedPoll : p)),
        );
      }
    } catch (err: any) {
      showAlert("Error", err.message || "Could not record vote.");
    } finally {
      setVotingOptionId(null);
    }
  };

  const handleToggleClose = async (pollId: string) => {
    if (togglingPollId) return;
    setTogglingPollId(pollId);
    try {
      const res = await fetch(`${API_URL}/${pollId}/toggle-close`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
      });
      const updatedPoll = await parseJsonSafe(res);
      if (!res.ok) {
        showAlert("Error", updatedPoll.error || "Failed to update poll.");
        return;
      }
      if (updatedPoll?._id) {
        setPolls((prev) =>
          prev.map((p) => (p._id === updatedPoll._id ? updatedPoll : p)),
        );
      }
    } catch (err: any) {
      showAlert("Error", err.message);
    } finally {
      setTogglingPollId(null);
    }
  };

  const handleDeletePoll = (poll: Poll) => {
    showAlert(
      "Delete Poll?",
      `Are you sure you want to delete "${poll.question}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/${poll._id}`, {
                method: "DELETE",
                headers: {
                  "x-admin-pin": adminPin,
                },
              });
              const data = await parseJsonSafe(res);
              if (!res.ok) {
                showAlert("Error", data.error || "Failed to delete poll.");
                return;
              }
              setPolls((prev) => prev.filter((p) => p._id !== poll._id));
            } catch (err: any) {
              showAlert("Error", err.message);
            }
          },
        },
      ],
    );
  };

  const openCount = useMemo(
    () => polls.filter((p) => !p.isClosed).length,
    [polls],
  );

  const filteredPolls = useMemo(() => {
    return polls.filter((p) => {
      if (filter === "OPEN") return !p.isClosed;
      if (filter === "CLOSED") return p.isClosed;
      if (filter === "MY_VOTES" && residentPlotNo) {
        return (p.options || []).some((opt) =>
          opt.votes?.includes(residentPlotNo),
        );
      }
      return true;
    });
  }, [polls, filter, residentPlotNo]);

  if (loading && polls.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading society polls...</Text>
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
          <Text
            style={styles.header}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            Society Polls
          </Text>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            Krishna Parivaar • One Vote Per Plot
          </Text>
        </View>

        {isAdmin && (
          <TouchableOpacity
            style={styles.newPollBtn}
            onPress={() => setCreateModalVisible(true)}
            activeOpacity={0.85}
          >
            <View style={styles.newPollIconCircle}>
              <Ionicons name="add" size={15} color={colors.primary} />
            </View>
            <Text style={styles.newPollBtnText}>New Poll</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Admin-Only Live Status Summary Strip */}
      {isAdmin && (
        <View style={styles.summaryStrip}>
          <View style={styles.summaryLeft}>
            <View style={styles.summaryIconBox}>
              <Ionicons name="stats-chart" size={17} color={colors.primary} />
            </View>
            <View>
              <Text style={styles.summaryLabel}>Active Polls</Text>
              <Text style={styles.summaryValue}>
                {openCount} Open{" "}
                <Text style={styles.summaryMuted}>/ {polls.length} Total</Text>
              </Text>
            </View>
          </View>

          {isResidentLoggedIn && residentPlotNo ? (
            <View style={styles.voterBadge}>
              <Ionicons
                name="shield-checkmark"
                size={14}
                color={colors.success}
              />
              <Text style={styles.voterBadgeText}>Plot {residentPlotNo}</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.signInChip}
              onPress={openLoginModal}
              activeOpacity={0.8}
            >
              <Ionicons
                name="log-in-outline"
                size={14}
                color={colors.primary}
              />
              <Text style={styles.signInChipText}>Sign In to Vote</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Filter Pills */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(
            [
              { key: "ALL", label: "All Polls" },
              { key: "OPEN", label: `Open (${openCount})` },
              { key: "CLOSED", label: "Closed" },
              ...(residentPlotNo
                ? [{ key: "MY_VOTES" as const, label: "My Votes" }]
                : []),
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab.key)}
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

      {/* Polls Feed */}
      <ScrollView
        contentContainerStyle={{ paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchPolls(true)}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
      >
        {filteredPolls.length === 0 ? (
          <View style={[sharedStyles.card, styles.emptyCard]}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="bar-chart-outline"
                size={28}
                color={colors.primary}
              />
            </View>
            <Text style={styles.emptyTitle}>No polls found</Text>
            <Text style={styles.emptySub}>
              {filter !== "ALL"
                ? "Try switching filter tabs above to view other polls."
                : "No society polls have been published yet."}
            </Text>
          </View>
        ) : (
          filteredPolls.map((item) => {
            const totalVotes = (item.options || []).reduce(
              (sum, opt) => sum + (opt.votes?.length || 0),
              0,
            );
            const hasVotedOnPoll =
              Boolean(residentPlotNo) &&
              (item.options || []).some((opt) =>
                opt.votes?.includes(residentPlotNo!),
              );
            const formattedDate = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                })
              : null;

            return (
              <View key={item._id} style={sharedStyles.card}>
                {/* Card Top Meta Row */}
                <View style={styles.cardHeader}>
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        item.isClosed ? styles.badgeClosed : styles.badgeOpen,
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: item.isClosed
                              ? colors.muted
                              : colors.success,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          item.isClosed
                            ? styles.statusTextClosed
                            : styles.statusTextOpen,
                        ]}
                      >
                        {item.isClosed ? "CLOSED" : "OPEN"}
                      </Text>
                    </View>

                    {formattedDate && (
                      <Text style={styles.dateText}>{formattedDate}</Text>
                    )}
                  </View>

                  <View style={styles.voteCountPill}>
                    <Ionicons
                      name="people-outline"
                      size={13}
                      color={colors.primary}
                    />
                    <Text style={styles.totalVotes}>
                      {totalVotes} {totalVotes === 1 ? "Plot" : "Plots"}
                    </Text>
                  </View>
                </View>

                {/* Question & Description */}
                <Text style={styles.questionText}>{item.question}</Text>
                {Boolean(item.description) && (
                  <Text style={styles.descText}>{item.description}</Text>
                )}

                {/* Voting Options */}
                <View style={styles.optionsList}>
                  {(item.options || []).map((opt) => {
                    const count = opt.votes?.length || 0;
                    const pct =
                      totalVotes > 0
                        ? Math.round((count / totalVotes) * 100)
                        : 0;
                    const isMyVote =
                      Boolean(residentPlotNo) &&
                      opt.votes?.includes(residentPlotNo!);
                    const isVotingThis = votingOptionId === opt._id;

                    return (
                      <TouchableOpacity
                        key={opt._id}
                        style={[
                          styles.optionCard,
                          isMyVote && styles.optionCardSelected,
                          item.isClosed && !isMyVote && { opacity: 0.85 },
                        ]}
                        activeOpacity={item.isClosed ? 1 : 0.75}
                        disabled={Boolean(votingOptionId)}
                        onPress={() => handleVote(item, opt._id)}
                      >
                        {/* Background Progress Bar */}
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${pct}%` },
                            isMyVote && styles.progressFillSelected,
                          ]}
                        />

                        <View style={styles.optionContent}>
                          <View style={styles.optionLeft}>
                            {isVotingThis ? (
                              <ActivityIndicator
                                size="small"
                                color={colors.success}
                              />
                            ) : (
                              <Ionicons
                                name={
                                  isMyVote
                                    ? "checkmark-circle"
                                    : "radio-button-off"
                                }
                                size={22}
                                color={
                                  isMyVote
                                    ? colors.success
                                    : item.isClosed
                                      ? colors.muted
                                      : colors.primary
                                }
                              />
                            )}
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.optionLabel,
                                  isMyVote && styles.optionLabelSelected,
                                ]}
                              >
                                {opt.text}
                              </Text>
                              {isMyVote && (
                                <Text style={styles.myPlotTag}>
                                  Your Vote ({residentPlotNo})
                                </Text>
                              )}
                            </View>
                          </View>

                          <View style={styles.statGroup}>
                            <Text
                              style={[
                                styles.pctText,
                                isMyVote && { color: colors.success },
                              ]}
                            >
                              {pct}%
                            </Text>
                            <Text style={styles.voteCountSub}>
                              {count} {count === 1 ? "vote" : "votes"}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Helper Hint for Residents */}
                {!item.isClosed && (
                  <Text style={styles.tapHint}>
                    {hasVotedOnPoll
                      ? "Tap another option anytime to change your plot's vote"
                      : "Tap an option above to cast your plot's vote"}
                  </Text>
                )}

                {/* Committee Admin Footer */}
                {isAdmin && (
                  <View style={styles.adminActionRow}>
                    <TouchableOpacity
                      style={styles.adminCloseBtn}
                      disabled={togglingPollId === item._id}
                      onPress={() => handleToggleClose(item._id)}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name={
                          item.isClosed
                            ? "lock-open-outline"
                            : "lock-closed-outline"
                        }
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.adminCloseText}>
                        {togglingPollId === item._id
                          ? "Updating..."
                          : item.isClosed
                            ? "Reopen Poll"
                            : "Close Voting"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.adminDeleteBtn}
                      onPress={() => handleDeletePoll(item)}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={14}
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

      {/* Admin Create Poll Modal */}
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
                    name="stats-chart"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Create Society Poll</Text>
                  <Text style={styles.modalSubtitle}>
                    Krishna Parivaar • 1 Vote Per Plot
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
              <Text style={styles.sectionHeading}>POLL QUESTION</Text>

              <Text style={styles.label}>Question *</Text>
              <AppInput
                ref={questionRef}
                placeholder="e.g. Install solar lights near Gate 2?"
                value={question}
                onChangeText={setQuestion}
                returnKeyType="next"
                onSubmitEditing={() => descriptionRef.current?.focus()}
              />

              <Text style={styles.label}>Extra Details (Optional)</Text>
              <AppInput
                ref={descriptionRef}
                placeholder="e.g. Estimated cost ₹15,000 from maintenance fund"
                value={description}
                onChangeText={setDescription}
                multiline
              />

              <View style={styles.choicesHeaderRow}>
                <Text style={styles.sectionHeading}>CHOICES (2–5)</Text>
                <View style={styles.presetRow}>
                  <TouchableOpacity
                    style={styles.presetChip}
                    onPress={() => setOptions(["Yes", "No"])}
                  >
                    <Text style={styles.presetChipText}>Yes / No</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.presetChip}
                    onPress={() => setOptions(["Agree", "Disagree", "Neutral"])}
                  >
                    <Text style={styles.presetChipText}>Agree / Disagree</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {options.map((opt, idx) => {
                const isLast = idx === options.length - 1;
                return (
                  <View key={idx} style={styles.optionInputRow}>
                    <View style={{ flex: 1 }}>
                      <AppInput
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        placeholder={`Option ${idx + 1}`}
                        value={opt}
                        onChangeText={(val) => updateOptionText(idx, val)}
                        returnKeyType={isLast ? "done" : "next"}
                        onSubmitEditing={() => {
                          if (!isLast) {
                            optionRefs.current[idx + 1]?.focus();
                          } else {
                            handleCreatePoll();
                          }
                        }}
                      />
                    </View>
                    {options.length > 2 && (
                      <TouchableOpacity
                        style={styles.removeOptBtn}
                        onPress={() => removeOptionField(idx)}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={19}
                          color={colors.danger}
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}

              {options.length < 5 && (
                <TouchableOpacity
                  style={styles.addOptBtn}
                  onPress={addOptionField}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={styles.addOptText}>Add Another Option</Text>
                </TouchableOpacity>
              )}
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
                onPress={handleCreatePoll}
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
                    <Text style={styles.submitBtnText}>Publish Poll</Text>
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
    newPollBtn: {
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
    newPollIconCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#ffffff",
      alignItems: "center",
      justifyContent: "center",
    },
    newPollBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
      letterSpacing: 0.15,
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
      backgroundColor: colors.primaryLight,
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
    voterBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.successLight,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.full,
    },
    voterBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.success,
    },
    signInChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.full,
    },
    signInChipText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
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
      lineHeight: 19,
      paddingHorizontal: spacing.md,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    badgeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    badgeOpen: {
      backgroundColor: colors.successLight,
    },
    badgeClosed: {
      backgroundColor: colors.inputBg,
    },
    statusText: {
      fontSize: 10.5,
      fontWeight: "800",
      letterSpacing: 0.35,
    },
    statusTextOpen: {
      color: colors.success,
    },
    statusTextClosed: {
      color: colors.muted,
    },
    dateText: {
      fontSize: 12,
      color: colors.muted,
      fontWeight: "500",
    },
    voteCountPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    totalVotes: {
      fontSize: 11.5,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 0.15,
    },
    questionText: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
      lineHeight: 22,
    },
    descText: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 4,
      lineHeight: 21,
    },
    optionsList: {
      marginTop: spacing.md,
      gap: 10,
    },
    optionCard: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.md,
      overflow: "hidden",
      backgroundColor: colors.card,
      position: "relative",
    },
    optionCardSelected: {
      borderColor: colors.success,
    },
    progressFill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      backgroundColor: colors.inputBg,
    },
    progressFillSelected: {
      backgroundColor: colors.successLight,
    },
    optionContent: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 13,
      gap: 10,
    },
    optionLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    optionLabel: {
      fontSize: 14.5,
      fontWeight: "600",
      color: colors.text,
    },
    optionLabelSelected: {
      fontWeight: "700",
      color: colors.text,
    },
    myPlotTag: {
      fontSize: 11.5,
      fontWeight: "700",
      color: colors.success,
      marginTop: 2,
    },
    statGroup: {
      alignItems: "flex-end",
    },
    pctText: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
    },
    voteCountSub: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.muted,
    },
    tapHint: {
      fontSize: 12,
      color: colors.muted,
      marginTop: 10,
      textAlign: "center",
    },
    adminActionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: spacing.md,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    adminCloseBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingVertical: 9,
      borderRadius: radius.md,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    adminCloseText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    adminDeleteBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      backgroundColor: colors.dangerLight,
    },
    adminDeleteText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.danger,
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
    choicesHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 6,
      marginBottom: 8,
    },
    presetRow: {
      flexDirection: "row",
      gap: 6,
    },
    presetChip: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    presetChipText: {
      fontSize: 11.5,
      fontWeight: "700",
      color: colors.primary,
    },
    optionInputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    removeOptBtn: {
      padding: 8,
      marginBottom: 10,
    },
    addOptBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 6,
      marginBottom: spacing.sm,
    },
    addOptText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 13.5,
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
