import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ScrollView,
  Platform,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Keyboard,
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
import { AppInput, AppInputRef } from "../components/AppInput";
import { useAlert } from "../context/AlertContext";
import { useLanguage } from "../context/LanguageContext";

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

type FieldErrors = {
  title?: string;
  description?: string;
  eventDate?: string;
};

export default function EventsScreen() {
  const { colors, sharedStyles } = useTheme();
  const { showAlert } = useAlert();
  const { t, isGujarati } = useLanguage();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [events, setEvents] = useState<SocietyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<EventFilter>("ALL");
  const [modalVisible, setModalVisible] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [rsvpingId, setRsvpingId] = useState<string | null>(null);

  // Admin form states
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"Meeting" | "Event">("Meeting");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("Society Common Plot");
  const [eventDate, setEventDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  // Modal input refs
  const titleRef = useRef<AppInputRef>(null);
  const descriptionRef = useRef<AppInputRef>(null);
  const venueRef = useRef<AppInputRef>(null);

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (serverError) setServerError("");
  };

  useEffect(() => {
    if (!modalVisible) return;
    const timer = setTimeout(() => {
      titleRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [modalVisible]);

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
    setVenue(t("defaultVenueValue"));
    setEventDate(new Date());
    setFieldErrors({});
    setServerError("");
  };

  const openCreateModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const closeModal = () => {
    if (publishing) return;
    setModalVisible(false);
    resetForm();
  };

  const fetchEvents = useCallback(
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

      try {
        const res = await fetch(`${API_URL}?t=${Date.now()}`, {
          headers: {
            Authorization: `Bearer ${residentToken}`,
          },
        });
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
    },
    [residentToken],
  );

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
      clearFieldError("eventDate");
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
      clearFieldError("eventDate");
    }
  };

  const handleCreateEvent = async () => {
    setServerError("");
    const errors: FieldErrors = {};

    if (!title.trim()) {
      errors.title = isGujarati
        ? "મીટિંગ અથવા ઇવેન્ટનું શીર્ષક લખો."
        : "Enter a meeting or event title.";
    }
    if (!description.trim()) {
      errors.description = isGujarati
        ? "એજન્ડા અથવા ટૂંકી વિગત લખો."
        : "Add an agenda or short description.";
    }
    if (Number.isNaN(eventDate.getTime()) || eventDate.getTime() < Date.now() - 60_000) {
      errors.eventDate = isGujarati
        ? "કૃપા કરીને ભવિષ્યની તારીખ અને સમય પસંદ કરો."
        : "Please select a future date and time.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.title) {
        titleRef.current?.focus();
      } else if (errors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setPublishing(true);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
          "x-admin-pin": adminPin,
        },
        body: JSON.stringify({
          title: title.trim(),
          type,
          description: description.trim(),
          venue: venue.trim() || t("defaultVenueValue"),
          eventDate: eventDate.toISOString(),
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
        throw new Error(data.error || data.message || "Failed to create event");
      }

      const publishedTypeLabel =
        type === "Event" ? t("eventTypeEvent") : t("eventTypeMeeting");

      setModalVisible(false);
      resetForm();
      fetchEvents();
      showAlert(
        t("invitePublishedTitle"),
        t("invitePublishedMsg", { type: publishedTypeLabel }),
        undefined,
        { variant: "success" },
      );
    } catch (err: any) {
      setServerError(err.message || "Could not publish. Please try again.");
    } finally {
      setPublishing(false);
    }
  };

  const handleRsvp = async (eventId: string) => {
    if (!isResidentLoggedIn || !residentToken) {
      showAlert(
        t("signInRequiredTitle"),
        t("signInRequiredRsvpMsg"),
        [
          { text: t("cancel"), style: "cancel" },
          { text: t("signInBtn"), onPress: openLoginModal },
        ],
        { variant: "confirm" },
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
        showAlert(
          t("requestFailedTitle"),
          isGujarati
            ? "સર્વર શરૂ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયાસ કરો."
            : "Server is waking up. Try again shortly.",
          undefined,
          { variant: "warning" },
        );
        return;
      }

      if (!res.ok) {
        showAlert(
          t("requestFailedTitle"),
          data.error || "Please try again.",
          undefined,
          { variant: "danger" },
        );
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

  const dateLocale = isGujarati ? "gu-IN" : "en-IN";

  if (loading && events.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>{t("loadingEvents")}</Text>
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
              {t("eventsTitle")}
            </Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{filteredEvents.length}</Text>
            </View>
          </View>
          <Text style={styles.subHeaderLabel} numberOfLines={1}>
            {t("eventsSubtitle")}
          </Text>
        </View>

        {isAdmin && (
          <TouchableOpacity
            style={styles.createBtn}
            onPress={openCreateModal}
            activeOpacity={0.85}
          >
            <View style={styles.createIconCircle}>
              <Ionicons name="add" size={15} color={colors.primary} />
            </View>
            <Text style={styles.createBtnText}>{t("newInviteBtn")}</Text>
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
              { key: "ALL", label: t("filterAll") },
              { key: "UPCOMING", label: t("filterUpcoming") },
              { key: "Meeting", label: t("filterMeetings") },
              { key: "Event", label: t("filterEvents") },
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
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="calendar-outline"
                size={28}
                color={colors.primary}
              />
            </View>
            <Text style={styles.emptyTitle}>{t("noInvitesFound")}</Text>
            <Text style={styles.emptySub}>
              {filter === "ALL"
                ? t("noInvitesAllSub")
                : t("noInvitesFilterSub")}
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

          const dayStr = dt.toLocaleDateString(dateLocale, { day: "2-digit" });
          const monthStr = dt
            .toLocaleDateString(dateLocale, { month: "short" })
            .toUpperCase();
          const timeStr = dt.toLocaleTimeString(dateLocale, {
            hour: "2-digit",
            minute: "2-digit",
          });

          const plotUnit =
            item.attendingPlots.length === 1
              ? t("plotSingular")
              : t("plotPlural");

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
                        {isEvent ? t("eventTypeEvent") : t("eventTypeMeeting")}
                      </Text>
                    </View>

                    <Text style={styles.timeText}>{timeStr}</Text>

                    {isPast && (
                      <View style={styles.pastBadge}>
                        <Text style={styles.pastBadgeText}>
                          {t("completedBadge")}
                        </Text>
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
                    {t("attendingCountLabel", {
                      count: item.attendingPlots.length,
                      unit: plotUnit,
                    })}
                  </Text>
                </View>

                {item.attendingPlots.length > 0 ? (
                  <View style={styles.plotChipsRow}>
                    {item.attendingPlots.map((plot) => {
                      const isMine = plot === residentPlotNo;
                      return (
                        <View
                          key={plot}
                          style={[styles.plotChip, isMine && styles.myPlotChip]}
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
                    {t("noPlotsAttendingYet")}
                  </Text>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.rsvpBtn, isAttending && styles.rsvpBtnActive]}
                  activeOpacity={0.85}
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
                        style={[
                          styles.rsvpText,
                          { color: isAttending ? "#ffffff" : colors.primary },
                        ]}
                      >
                        {isAttending
                          ? t("attendingPlotBtn", {
                              plot: residentPlotNo || "",
                            })
                          : t("markAttendingBtn")}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.remindBtn}
                  activeOpacity={0.85}
                  onPress={() =>
                    scheduleEventReminder(
                      item.title,
                      item.venue,
                      item.eventDate,
                      showAlert,
                    )
                  }
                >
                  <Ionicons
                    name="notifications-outline"
                    size={16}
                    color={colors.warning}
                  />
                  <Text style={styles.remindText}>{t("remindMeBtn")}</Text>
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
                  <Text style={styles.modalTitle}>
                    {t("publishNewInviteTitle")}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {t("notifySocietySubtitle")}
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
              <Text style={styles.sectionHeading}>
                {t("inviteTypeSection")}
              </Text>
              <View style={styles.typeGrid}>
                {(
                  [
                    {
                      value: "Meeting",
                      label: t("committeeMeetingLabel"),
                      icon: "people",
                    },
                    {
                      value: "Event",
                      label: t("societyEventLabel"),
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

              <Text style={styles.sectionHeading}>
                {t("detailsScheduleSection")}
              </Text>

              <Text style={styles.label}>{t("titleLabel")}</Text>
              <AppInput
                ref={titleRef}
                placeholder={
                  type === "Meeting"
                    ? t("meetingTitlePlaceholder")
                    : t("eventTitlePlaceholder")
                }
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  clearFieldError("title");
                }}
                returnKeyType="next"
                onSubmitEditing={() => descriptionRef.current?.focus()}
                style={
                  fieldErrors.title ? { borderColor: colors.danger } : undefined
                }
              />
              {fieldErrors.title ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.title}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("agendaDescLabel")}</Text>
              <AppInput
                ref={descriptionRef}
                placeholder={
                  type === "Meeting"
                    ? t("meetingDescPlaceholder")
                    : t("eventDescPlaceholder")
                }
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  clearFieldError("description");
                }}
                multiline
                style={[
                  { minHeight: 76, textAlignVertical: "top" },
                  fieldErrors.description && { borderColor: colors.danger },
                ]}
              />
              {fieldErrors.description ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.description}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.label}>{t("venueLabel")}</Text>
              <View style={styles.venueInputWrapper}>
                <TextInput
                  ref={venueRef}
                  style={styles.venueInput}
                  placeholder={t("venuePlaceholder")}
                  placeholderTextColor={colors.muted}
                  value={venue}
                  onChangeText={setVenue}
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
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
              {!venue.trim() && (
                <Text style={styles.inlineHintText}>
                  {isGujarati
                    ? `ખાલી રાખશો તો "${t("defaultVenueValue")}" તરીકે સાચવાશે`
                    : `Defaults to "${t("defaultVenueValue")}" if left blank`}
                </Text>
              )}

              <Text style={styles.label}>{t("dateTimeLabel")}</Text>
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={[
                    styles.pickerBtn,
                    fieldErrors.eventDate && { borderColor: colors.danger },
                  ]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.pickerText}>
                    {eventDate.toLocaleDateString(dateLocale, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.pickerBtn,
                    fieldErrors.eventDate && { borderColor: colors.danger },
                  ]}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.pickerText}>
                    {eventDate.toLocaleTimeString(dateLocale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </TouchableOpacity>
              </View>
              {fieldErrors.eventDate ? (
                <View style={styles.inlineErrorRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={colors.danger}
                  />
                  <Text style={styles.inlineErrorText}>
                    {fieldErrors.eventDate}
                  </Text>
                </View>
              ) : null}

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
                onPress={closeModal}
                disabled={publishing}
              >
                <Text style={styles.cancelText}>{t("cancel")}</Text>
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
                    <Text style={styles.publishBtnText}>
                      {t("publishInviteBtn")}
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
    createBtn: {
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
    createIconCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#ffffff",
      alignItems: "center",
      justifyContent: "center",
    },
    createBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
      letterSpacing: 0.15,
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
      letterSpacing: 0.6,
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
      paddingVertical: 2.5,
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
      letterSpacing: 0.2,
    },
    timeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    pastBadge: {
      backgroundColor: colors.border,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.sm,
    },
    pastBadgeText: {
      fontSize: 10.5,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    eventTitle: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
      letterSpacing: -0.15,
      lineHeight: 22,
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
      lineHeight: 21,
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
      fontSize: 11.5,
      fontWeight: "700",
      color: colors.success,
    },
    myPlotChipText: {
      color: "#ffffff",
    },
    noneYetText: {
      fontSize: 12.5,
      color: colors.muted,
      fontStyle: "italic",
    },
    actionRow: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    rsvpBtn: {
      flex: 1.25,
      flexDirection: "row",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingVertical: 10,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    rsvpBtnActive: {
      backgroundColor: colors.primary,
    },
    rsvpText: {
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
    remindBtn: {
      flex: 1,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.warningLight,
      paddingVertical: 10,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    remindText: {
      color: colors.warning,
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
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
      fontSize: 12.5,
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
      fontSize: 14.5,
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
      fontSize: 13.5,
      fontWeight: "600",
      color: colors.text,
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
      marginTop: -8,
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
    publishBtn: {
      flex: 1.5,
      flexDirection: "row",
      gap: 6,
      backgroundColor: colors.primary,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    publishBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13.5,
      letterSpacing: 0.15,
    },
  });