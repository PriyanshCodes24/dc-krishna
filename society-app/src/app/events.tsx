import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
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

export default function EventsScreen() {
  const { colors, sharedStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [events, setEvents] = useState<SocietyEvent[]>([]);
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

  const fetchEvents = async () => {
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      setEvents(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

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
      Alert.alert("Missing Info", "Title and Description are required.");
      return;
    }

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

      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || data.message || "Failed to create event");

      setTitle("");
      setDescription("");
      setEventDate(new Date());
      fetchEvents();
    } catch (err: any) {
      Alert.alert("Error", err.message);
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

    try {
      const res = await fetch(`${API_URL}/${eventId}/rsvp`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${residentToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert("Could Not Update", data.error || "Please try again.");
        return;
      }
      fetchEvents();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screenContainer}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.header}>Meetings & Invites</Text>

        {isAdmin && (
          <View style={sharedStyles.card}>
            <View style={styles.row}>
              {(["Meeting", "Event"] as const).map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[styles.pill, type === item && styles.pillActive]}
                  onPress={() => setType(item)}
                >
                  <Text
                    style={[
                      styles.pillText,
                      type === item && styles.pillTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Title</Text>
            <AppInput
              placeholder="e.g. Monthly Committee Meeting"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Agenda / Description</Text>
            <AppInput
              placeholder="e.g. Discuss water tank cleaning & security"
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Venue</Text>
            <AppInput
              placeholder="e.g. Society Common Plot"
              value={venue}
              onChangeText={setVenue}
            />

            <Text style={styles.label}>Date & Time</Text>
            <View style={styles.row}>
              <TouchableOpacity
                style={styles.pickerBtn}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={styles.pickerText}>
                  📅{" "}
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
                <Text style={styles.pickerText}>
                  ⏰{" "}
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

            <TouchableOpacity
              style={sharedStyles.primaryBtn}
              onPress={handleCreateEvent}
            >
              <Text style={sharedStyles.primaryBtnText}>Publish Invite</Text>
            </TouchableOpacity>
          </View>
        )}

        <FlatList
          data={events}
          scrollEnabled={false}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => {
            const dt = new Date(item.eventDate);
            const isAttending =
              Boolean(residentPlotNo) &&
              item.attendingPlots.includes(residentPlotNo!);

            return (
              <View style={sharedStyles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.badge}>{item.type}</Text>
                  <Text style={styles.dateText}>
                    {dt.toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                    })}{" "}
                    •{" "}
                    {dt.toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>

                <Text style={styles.eventTitle}>{item.title}</Text>
                <Text style={styles.venue}>📍 {item.venue}</Text>
                <Text style={styles.desc}>{item.description}</Text>

                <Text style={styles.attendingText}>
                  Attending ({item.attendingPlots.length}):{" "}
                  {item.attendingPlots.length > 0
                    ? item.attendingPlots.join(", ")
                    : "None yet"}
                </Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[
                      styles.rsvpBtn,
                      isAttending && styles.rsvpBtnActive,
                    ]}
                    onPress={() => handleRsvp(item._id)}
                  >
                    <Text
                      style={{
                        color: isAttending ? "#ffffff" : colors.primary,
                        fontWeight: "600",
                      }}
                    >
                      {isAttending
                        ? `✓ Attending (${residentPlotNo})`
                        : "Mark Attending"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.remindBtn}
                    onPress={() =>
                      scheduleEventReminder(
                        item.title,
                        item.venue,
                        item.eventDate,
                      )
                    }
                  >
                    <Text style={styles.remindText}>🔔 Remind Me</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      fontSize: 22,
      fontWeight: "700",
      marginVertical: spacing.md,
      color: colors.text,
    },
    label: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    row: {
      flexDirection: "row",
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    pill: {
      flex: 1,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      alignItems: "center",
    },
    pillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    pillText: {
      fontWeight: "600",
      color: colors.textSecondary,
    },
    pillTextActive: {
      color: "#ffffff",
    },
    pickerBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingVertical: 11,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.inputBg,
      alignItems: "center",
    },
    pickerText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: spacing.xs,
    },
    badge: {
      backgroundColor: colors.primaryLight,
      color: colors.primary,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
      fontSize: 12,
      fontWeight: "700",
    },
    dateText: {
      color: colors.muted,
      fontSize: 13,
      fontWeight: "600",
    },
    eventTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
    },
    venue: {
      fontSize: 13,
      color: colors.muted,
      marginTop: 2,
    },
    desc: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    attendingText: {
      fontSize: 12,
      color: colors.success,
      fontWeight: "600",
      marginTop: spacing.sm,
    },
    actionRow: {
      flexDirection: "row",
      gap: spacing.md,
      marginTop: spacing.md,
    },
    rsvpBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      alignItems: "center",
    },
    rsvpBtnActive: {
      backgroundColor: colors.primary,
    },
    remindBtn: {
      flex: 1,
      backgroundColor: colors.warningLight,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      alignItems: "center",
    },
    remindText: {
      color: colors.warning,
      fontWeight: "600",
    },
  });