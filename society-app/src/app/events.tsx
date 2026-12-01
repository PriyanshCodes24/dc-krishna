import { useEffect, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { scheduleEventReminder } from "../services/reminders";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE_URL } from "../config/api";
import { ThemeColors, spacing, radius } from "../theme";
import { AppInput } from "../components/AppInput";

const API_URL = `${API_BASE_URL}/events`;

interface SocietyEvent {
  _id: string;
  title: string;
  type: "Meeting" | "Event";
  description: string;
  venue: string;
  eventDate: string;
  attendingPlots: string[];
}

type EventFilter = "ALL" | "UPCOMING" | "Meeting" | "Event";

export default function EventsScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [events, setEvents] = useState<SocietyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<EventFilter>("ALL");
  const [modalVisible, setModalVisible] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [rsvpingId, setRsvpingId] = useState<string | null>(null);

  // Admin form states
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"Meeting" | "Event">("Meeting");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("Society Common Plot");
  const [eventDate, setEventDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const {
    isAdmin,
    adminPin,
    isResidentLoggedIn,
    residentPlotNo,
    residentToken,
    openLoginModal,
  } = useAuth();

  const resetForm = () => {
    setTitle("");
    setType("Meeting");
    setDescription("");
    setVenue("Society Common Plot");
    setEventDate(new Date());
  };

  const closeModal = () => {
    if (publishing) return;
    setModalVisible(false);
    resetForm();
  };

  const fetchEvents = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`${API_URL}?t=${Date.now()}`);
      const rawText = await res.text();
      if (!res.ok) return;

      const data: SocietyEvent[] = JSON.parse(rawText);
      const sorted = [...data].sort(
        (a, b) =>
          new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime(),
      );
      setEvents(sorted);
    } catch (err) {
      console.error("Error fetching events:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const onChangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (event.type === "set" && selectedDate) {
      const updated = new Date(eventDate);
      updated.setFullYear(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate(),
      );
      setEventDate(updated);
    }
  };

  const onChangeTime = (event: DateTimePickerEvent, selectedTime?: Date) => {
    setShowTimePicker(false);
    if (event.type === "set" && selectedTime) {
      const updated = new Date(eventDate);
      updated.setHours(
        selectedTime.getHours(),
        selectedTime.getMinutes(),
        0,
        0,
      );
      setEventDate(updated);
    }
  };

  const handleCreateEvent = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Missing Info", "Title and Agenda / Description are required.");
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          title: title.trim(),
          type,
          description: description.trim(),
          venue: venue.trim() || "Society Common Plot",
          eventDate: eventDate.toISOString(),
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
        throw new Error(data.error || data.message || "Failed to create event");
      }

      setModalVisible(false);
      resetForm();
      fetchEvents();
      Alert.alert(
        "Published",
        `${type} invite has been shared with residents.`,
      );
    } catch (err: any) {
      Alert.alert("Could Not Publish", err.message || "Please try again.");
    } finally {
      setPublishing(false);
    }
  };

  const handleRsvp = async (eventId: string) => {
    if (!isResidentLoggedIn || !residentToken) {
      Alert.alert(
        "Sign In Required",
        "Please sign in with your Plot No first to mark attending.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: openLoginModal },
        ],
      );
      return;
    }

    setRsvpingId(eventId);
    try {
      const res = await fetch(`${API_URL}/${eventId}/rsvp`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
        },
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        Alert.alert("Please Wait", "Server is waking up. Try again shortly.");
        return;
      }

      if (!res.ok) {
        Alert.alert("Could Not Update", data.error || "Please try again.");
        return;
      }
      fetchEvents(true);
    } catch (err) {
      console.error(err);
    } finally {
      setRsvpingId(null);
    }
  };

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    return events.filter((ev) => {
      if (filter === "UPCOMING") return new Date(ev.eventDate).getTime() >= now;
      if (filter === "Meeting") return ev.type === "Meeting";
      if (filter === "Event") return ev.type === "Event";
      return true;
    });
  }, [events, filter]);

  if (loading && events.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading meetings & invites...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.screenContainer} edges={["left", "right"]}>
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Text style={styles.header}>Meetings & Invites</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{filteredEvents.length}</Text>
          </View>
        </View>

        {isAdmin && (
          <TouchableOpacity
            style={styles.createBtn}
            onPress={() => setModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={16} color="#ffffff" />
            <Text style={styles.createBtnText}>New Invite</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(
            [
              { key: "ALL", label: "All" },
              { key: "UPCOMING", label: "Upcoming" },
              { key: "Meeting", label: "Meetings" },
              { key: "Event", label: "Events" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab.key)}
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

      {/* Invites Feed */}
      <FlatList
        data={filteredEvents}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchEvents(true)}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={[sharedStyles.card, styles.emptyCard]}>
            <Ionicons name="calendar-outline" size={34} color={colors.muted} />
            <Text style={styles.emptyTitle}>No invites found</Text>
            <Text style={styles.emptySub}>
              {filter === "ALL"
                ? "No meetings or society events posted yet."
                : "Try switching the filter tab above to see all invites."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const dt = new Date(item.eventDate);
          const isPast = dt.getTime() < Date.now();
          const isEvent = item.type === "Event";
          const isAttending =
            Boolean(residentPlotNo) &&
            item.attendingPlots.includes(residentPlotNo!);

          const dayStr = dt.toLocaleDateString("en-IN", { day: "2-digit" });
          const monthStr = dt
            .toLocaleDateString("en-IN", { month: "short" })
            .toUpperCase();
          const timeStr = dt.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <View style={[sharedStyles.card, isPast && styles.pastCard]}>
              {/* Top Row: Calendar Date Box + Type Badge + Title */}
              <View style={styles.cardTopRow}>
                <View
                  style={[
                    styles.dateBox,
                    isEvent ? styles.dateBoxEvent : styles.dateBoxMeeting,
                  ]}
                >
                  <Text
                    style={[
                      styles.dateBoxDay,
                      isEvent
                        ? styles.eventAccentText
                        : styles.meetingAccentText,
                    ]}
                  >
                    {dayStr}
                  </Text>
                  <Text
                    style={[
                      styles.dateBoxMonth,
                      isEvent
                        ? styles.eventAccentText
                        : styles.meetingAccentText,
                    ]}
                  >
                    {monthStr}
                  </Text>
                </View>

                <View style={styles.cardTitleBlock}>
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.typeBadge,
                        isEvent ? styles.eventBadge : styles.meetingBadge,
                      ]}
                    >
                      <Ionicons
                        name={isEvent ? "sparkles" : "people"}
                        size={11}
                        color={isEvent ? colors.warning : colors.primary}
                      />
                      <Text
                        style={[
                          styles.typeBadgeText,
                          isEvent
                            ? styles.eventAccentText
                            : styles.meetingAccentText,
                        ]}
                      >
                        {item.type}
                      </Text>
                    </View>

                    <Text style={styles.timeText}>{timeStr}</Text>

                    {isPast && (
                      <View style={styles.pastBadge}>
                        <Text style={styles.pastBadgeText}>Completed</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.eventTitle}>{item.title}</Text>
                </View>
              </View>

              {/* Venue & Agenda */}
              <View style={styles.venueRow}>
                <Ionicons
                  name="location-outline"
                  size={14}
                  color={colors.muted}
                />
                <Text style={styles.venueText}>{item.venue}</Text>
              </View>

              <Text style={styles.desc}>{item.description}</Text>

              {/* Attending Plots Section */}
              <View style={styles.attendingBox}>
                <View style={styles.attendingHeader}>
                  <Ionicons
                    name="checkmark-done-circle"
                    size={15}
                    color={colors.success}
                  />
                  <Text style={styles.attendingLabel}>
                    Attending ({item.attendingPlots.length}{" "}
                    {item.attendingPlots.length === 1 ? "Plot" : "Plots"})
                  </Text>
                </View>

                {item.attendingPlots.length > 0 ? (
                  <View style={styles.plotChipsRow}>
                    {item.attendingPlots.map((plot) => {
                      const isMine = plot === residentPlotNo;
                      return (
                        <View
                          key={plot}
                          style={[
                            styles.plotChip,
                            isMine && styles.myPlotChip,
                          ]}
                        >
                          <Text
                            style={[
                              styles.plotChipText,
                              isMine && styles.myPlotChipText,
                            ]}
                          >
                            {plot}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={styles.noneYetText}>
                    No plots marked attending yet
                  </Text>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[
                    styles.rsvpBtn,
                    isAttending && styles.rsvpBtnActive,
                  ]}
                  activeOpacity={0.8}
                  disabled={rsvpingId === item._id}
                  onPress={() => handleRsvp(item._id)}
                >
                  {rsvpingId === item._id ? (
                    <ActivityIndicator
                      size="small"
                      color={isAttending ? "#ffffff" : colors.primary}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name={
                          isAttending
                            ? "checkmark-circle"
                            : "hand-right-outline"
                        }
                        size={16}
                        color={isAttending ? "#ffffff" : colors.primary}
                      />
                      <Text
                        style={{
                          color: isAttending ? "#ffffff" : colors.primary,
                          fontWeight: "700",
                          fontSize: 13,
                        }}
                      >
                        {isAttending
                          ? `Attending (${residentPlotNo})`
                          : "Mark Attending"}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.remindBtn}
                  activeOpacity={0.8}
                  onPress={() =>
                    scheduleEventReminder(
                      item.title,
                      item.venue,
                      item.eventDate,
                    )
                  }
                >
                  <Ionicons
                    name="notifications-outline"
                    size={16}
                    color={colors.warning}
                  />
                  <Text style={styles.remindText}>Remind Me</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Admin Create Invite Modal */}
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
                  <Ionicons name="calendar" size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Publish New Invite</Text>
                  <Text style={styles.modalSubtitle}>
                    Notify Krishna Wing Residents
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
              <Text style={styles.sectionHeading}>INVITE TYPE</Text>
              <View style={styles.typeGrid}>
                {(
                  [
                    {
                      value: "Meeting",
                      label: "Committee Meeting",
                      icon: "people",
                    },
                    {
                      value: "Event",
                      label: "Society Event",
                      icon: "sparkles",
                    },
                  ] as const
                ).map((item) => {
                  const selected = type === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.typeCard,
                        selected && styles.typeCardActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => setType(item.value)}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={selected ? "#ffffff" : colors.primary}
                      />
                      <Text
                        style={[
                          styles.typeCardText,
                          selected && styles.typeCardTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.sectionHeading}>DETAILS & SCHEDULE</Text>

              <Text style={styles.label}>Title *</Text>
              <AppInput
                placeholder={
                  type === "Meeting"
                    ? "e.g. Monthly Committee Meeting"
                    : "e.g. Navratri Garba Night"
                }
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.label}>Agenda / Description *</Text>
              <AppInput
                placeholder={
                  type === "Meeting"
                    ? "e.g. Discuss water tank cleaning & security"
                    : "e.g. Celebration & dinner for all Krishna wing residents"
                }
                value={description}
                onChangeText={setDescription}
                multiline
                style={{ minHeight: 72, textAlignVertical: "top" }}
              />

              <Text style={styles.label}>Venue *</Text>
              <View style={styles.venueInputWrapper}>
                <TextInput
                  style={styles.venueInput}
                  placeholder="e.g. Society Common Plot"
                  placeholderTextColor={colors.muted}
                  value={venue}
                  onChangeText={setVenue}
                />
                {venue.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setVenue("")}
                    style={styles.clearVenueBtn}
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

              <Text style={styles.label}>Date & Time *</Text>
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.pickerText}>
                    {eventDate.toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.pickerText}>
                    {eventDate.toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </TouchableOpacity>
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={eventDate}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  minimumDate={new Date()}
                  onChange={onChangeDate}
                />
              )}

              {showTimePicker && (
                <DateTimePicker
                  value={eventDate}
                  mode="time"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={onChangeTime}
                />
              )}
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeModal}
                disabled={publishing}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.publishBtn, publishing && { opacity: 0.7 }]}
                onPress={handleCreateEvent}
                disabled={publishing}
                activeOpacity={0.85}
              >
                {publishing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name="paper-plane-outline"
                      size={16}
                      color="#ffffff"
                    />
                    <Text style={styles.publishBtnText}>Publish Invite</Text>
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
      fontSize: 15,
      fontWeight: "600",
      color: colors.text,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    titleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    header: {
      fontSize: 21,
      fontWeight: "700",
      color: colors.text,
    },
    countBadge: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 9,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    countBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    createBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accent,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.md,
    },
    createBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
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
      paddingVertical: 6,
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
    },
    emptyCard: {
      alignItems: "center",
      paddingVertical: spacing.xl,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginTop: spacing.sm,
    },
    emptySub: {
      fontSize: 13,
      color: colors.muted,
      marginTop: 4,
      textAlign: "center",
    },
    pastCard: {
      opacity: 0.85,
    },
    cardTopRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 10,
    },
    dateBox: {
      width: 50,
      height: 52,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
    dateBoxMeeting: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary + "33",
    },
    dateBoxEvent: {
      backgroundColor: colors.warningLight,
      borderColor: colors.warning + "44",
    },
    dateBoxDay: {
      fontSize: 18,
      fontWeight: "800",
      lineHeight: 20,
    },
    dateBoxMonth: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.5,
      marginTop: 1,
    },
    meetingAccentText: {
      color: colors.primary,
    },
    eventAccentText: {
      color: colors.warning,
    },
    cardTitleBlock: {
      flex: 1,
    },
    badgeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
    },
    typeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.sm,
    },
    meetingBadge: {
      backgroundColor: colors.primaryLight,
    },
    eventBadge: {
      backgroundColor: colors.warningLight,
    },
    typeBadgeText: {
      fontSize: 11,
      fontWeight: "700",
    },
    timeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    pastBadge: {
      backgroundColor: colors.border,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: radius.sm,
    },
    pastBadgeText: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    eventTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
    },
    venueRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 6,
    },
    venueText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    desc: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    attendingBox: {
      marginTop: spacing.md,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    attendingHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 6,
    },
    attendingLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.success,
    },
    plotChipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    plotChip: {
      backgroundColor: colors.successLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
    },
    myPlotChip: {
      backgroundColor: colors.success,
    },
    plotChipText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.success,
    },
    myPlotChipText: {
      color: "#ffffff",
    },
    noneYetText: {
      fontSize: 12,
      color: colors.muted,
      fontStyle: "italic",
    },
    actionRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    rsvpBtn: {
      flex: 1.2,
      flexDirection: "row",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingVertical: 9,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    rsvpBtnActive: {
      backgroundColor: colors.primary,
    },
    remindBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.warningLight,
      paddingVertical: 9,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    remindText: {
      color: colors.warning,
      fontWeight: "700",
      fontSize: 13,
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
    },
    modalSubtitle: {
      fontSize: 12,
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
      letterSpacing: 0.6,
      color: colors.primary,
      marginBottom: 8,
      marginTop: 4,
    },
    typeGrid: {
      flexDirection: "row",
      gap: 8,
      marginBottom: spacing.md,
    },
    typeCard: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBg,
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderRadius: radius.md,
    },
    typeCardActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    typeCardText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    typeCardTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    label: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 5,
    },
    venueInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    venueInput: {
      flex: 1,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
    },
    clearVenueBtn: {
      paddingLeft: 8,
    },
    pickerRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    pickerBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingVertical: 11,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.inputBg,
    },
    pickerText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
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
      fontSize: 14,
    },
    publishBtn: {
      flex: 1.5,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.accent,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    publishBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 14,
    },
  });