import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";
import { colors, spacing, radius, sharedStyles } from "../theme";
import { AppInput } from "../components/AppInput";

const API_URL = `${API_BASE_URL}/polls`;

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

export default function PollsScreen() {
  const {
    isAdmin,
    adminPin,
    isResidentLoggedIn,
    residentPlotNo,
    residentToken,
    openLoginModal,
  } = useAuth();

  const [polls, setPolls] = useState<Poll[]>([]);
  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<string[]>(["Yes", "No"]);
  const [submitting, setSubmitting] = useState(false);

  const fetchPolls = async () => {
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      if (Array.isArray(data)) setPolls(data);
    } catch (err) {
      console.error("Failed to fetch polls:", err);
    }
  };

  useEffect(() => {
    fetchPolls();
  }, []);

  const updateOptionText = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    setOptions(next);
  };

  const addOptionField = () => {
    if (options.length >= 5) return;
    setOptions([...options, ""]);
  };

  const removeOptionField = (index: number) => {
    if (options.length <= 2) return;
    setOptions(options.filter((_, idx) => idx !== index));
  };

  const handleCreatePoll = async () => {
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleanOptions.length < 2) {
      Alert.alert(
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
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create poll");

      setQuestion("");
      setDescription("");
      setOptions(["Yes", "No"]);
      fetchPolls();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (poll: Poll, optionId: string) => {
    if (poll.isClosed) {
      Alert.alert("Voting Closed", "This poll is no longer accepting votes.");
      return;
    }

    if (!isResidentLoggedIn || !residentToken) {
      Alert.alert(
        "Sign In Required",
        "Please sign in with your Plot No first so each plot gets one vote.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: openLoginModal },
        ],
      );
      return;
    }

    try {
      const res = await fetch(`${API_URL}/${poll._id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
        },
        body: JSON.stringify({ optionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert("Vote Failed", data.error || "Could not record vote.");
        return;
      }
      fetchPolls();
    } catch (err) {
      console.error("Vote network error:", err);
    }
  };

  const handleToggleClose = async (pollId: string) => {
    try {
      const res = await fetch(`${API_URL}/${pollId}/toggle-close`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
      });
      if (res.ok) fetchPolls();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screenContainer}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.header}>Society Polls</Text>

        {isAdmin && (
          <View style={sharedStyles.card}>
            <Text style={styles.sectionTitle}>Create New Poll</Text>

            <Text style={sharedStyles.label}>Question</Text>
            <AppInput
              placeholder="e.g. Install solar lights near Gate 2?"
              value={question}
              onChangeText={setQuestion}
            />

            <Text style={sharedStyles.label}>Extra Details (Optional)</Text>
            <AppInput
              placeholder="e.g. Estimated cost ₹15,000 from maintenance fund"
              value={description}
              onChangeText={setDescription}
            />

            <Text style={sharedStyles.label}>Choices</Text>
            {options.map((opt, idx) => (
              <View key={idx} style={styles.optionInputRow}>
                <View style={{ flex: 1 }}>
                  <AppInput
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChangeText={(val) => updateOptionText(idx, val)}
                  />
                </View>
                {options.length > 2 && (
                  <TouchableOpacity
                    style={styles.removeOptBtn}
                    onPress={() => removeOptionField(idx)}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={20}
                      color={colors.danger}
                    />
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {options.length < 5 && (
              <TouchableOpacity
                style={styles.addOptBtn}
                onPress={addOptionField}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={18}
                  color={colors.accent}
                />
                <Text style={styles.addOptText}>Add Another Option</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={sharedStyles.primaryBtn}
              onPress={handleCreatePoll}
              disabled={submitting}
            >
              <Text style={sharedStyles.primaryBtnText}>
                {submitting ? "Publishing..." : "Publish Poll"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {polls.length === 0 ? (
          <View style={sharedStyles.card}>
            <Text style={styles.emptyText}>No society polls posted yet.</Text>
          </View>
        ) : (
          <FlatList
            data={polls}
            scrollEnabled={false}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => {
              const totalVotes = item.options.reduce(
                (sum, opt) => sum + opt.votes.length,
                0,
              );

              return (
                <View style={sharedStyles.card}>
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.statusBadge,
                        item.isClosed ? styles.badgeClosed : styles.badgeOpen,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          item.isClosed
                            ? styles.statusTextClosed
                            : styles.statusTextOpen,
                        ]}
                      >
                        {item.isClosed ? "CLOSED" : "OPEN FOR VOTING"}
                      </Text>
                    </View>
                    <Text style={styles.totalVotes}>
                      {totalVotes} {totalVotes === 1 ? "Plot" : "Plots"} Voted
                    </Text>
                  </View>

                  <Text style={styles.questionText}>{item.question}</Text>
                  {Boolean(item.description) && (
                    <Text style={styles.descText}>{item.description}</Text>
                  )}

                  <View style={styles.optionsList}>
                    {item.options.map((opt) => {
                      const count = opt.votes.length;
                      const pct =
                        totalVotes > 0
                          ? Math.round((count / totalVotes) * 100)
                          : 0;
                      const isMyVote =
                        Boolean(residentPlotNo) &&
                        opt.votes.includes(residentPlotNo!);

                      return (
                        <TouchableOpacity
                          key={opt._id}
                          style={[
                            styles.optionCard,
                            isMyVote && styles.optionCardSelected,
                          ]}
                          activeOpacity={0.75}
                          onPress={() => handleVote(item, opt._id)}
                        >
                          <View
                            style={[
                              styles.progressFill,
                              { width: `${pct}%` },
                              isMyVote && styles.progressFillSelected,
                            ]}
                          />
                          <View style={styles.optionContent}>
                            <View style={styles.optionLeft}>
                              <Ionicons
                                name={
                                  isMyVote
                                    ? "checkmark-circle"
                                    : "radio-button-off"
                                }
                                size={22}
                                color={isMyVote ? colors.success : colors.muted}
                              />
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

                            <Text style={styles.voteStat}>
                              {count} ({pct}%)
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {isAdmin && (
                    <TouchableOpacity
                      style={styles.adminCloseBtn}
                      onPress={() => handleToggleClose(item._id)}
                    >
                      <Text style={styles.adminCloseText}>
                        {item.isClosed ? "Reopen Poll" : "Close Voting"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    fontSize: 22,
    fontWeight: "700",
    marginVertical: spacing.md,
    color: colors.text,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.sm,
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
    marginBottom: spacing.md,
  },
  addOptText: {
    color: colors.accent,
    fontWeight: "600",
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
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  badgeOpen: {
    backgroundColor: "#dcfce7",
  },
  badgeClosed: {
    backgroundColor: "#e5e7eb",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  statusTextOpen: {
    color: colors.success,
  },
  statusTextClosed: {
    color: colors.textSecondary,
  },
  totalVotes: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  questionText: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginTop: 4,
  },
  descText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 20,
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
    backgroundColor: "#f1f5f9",
  },
  progressFillSelected: {
    backgroundColor: "#dcfce7",
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 10,
  },
  optionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  optionLabelSelected: {
    fontWeight: "700",
    color: colors.text,
  },
  myPlotTag: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.success,
    marginTop: 2,
  },
  voteStat: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  adminCloseBtn: {
    marginTop: spacing.md,
    alignSelf: "flex-end",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  adminCloseText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
});
