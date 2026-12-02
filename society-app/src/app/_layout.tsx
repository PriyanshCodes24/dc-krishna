import { useState, useEffect } from "react";
import { Tabs } from "expo-router";
import {
  TouchableOpacity,
  Text,
  Modal,
  View,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  AppState,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { AppInput } from "../components/AppInput";
import { PlotLoginModal } from "../components/PlotLoginModal";
import { spacing, radius } from "../theme";

function AppTabs() {
  const {
    isAdmin,
    unlockAdmin,
    lockAdmin,
    isResidentLoggedIn,
    residentPlotNo,
    openLoginModal,
  } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();

  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [checking, setChecking] = useState(false);

  const handleTogglePress = () => {
    if (isAdmin) {
      lockAdmin();
      Alert.alert("Locked", "Switched back to Resident (read-only) mode.");
    } else {
      setPinInput("");
      setPinModalVisible(true);
    }
  };

  const handleUnlock = async () => {
    if (!pinInput.trim()) return;
    setChecking(true);
    const ok = await unlockAdmin(pinInput.trim());
    setChecking(false);

    if (ok) {
      setPinModalVisible(false);
      setPinInput("");
    } else {
      Alert.alert("Access Denied", "Incorrect Committee PIN.");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? "light" : "dark"} />

      <Tabs
        key={isDark ? "dark" : "light"}
        screenOptions={{
          sceneStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.card },
          headerShadowVisible: false,
          headerTitleStyle: { color: colors.text, fontWeight: "700" },
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          headerRight: () => (
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={toggleTheme}
                accessibilityLabel="Toggle dark or light mode"
                style={[
                  styles.themeBtn,
                  { backgroundColor: colors.background },
                ]}
              >
                <Ionicons
                  name={isDark ? "sunny" : "moon"}
                  size={15}
                  color={isDark ? "#fbbf24" : colors.primary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={openLoginModal}
                style={[
                  styles.pillBtn,
                  { backgroundColor: colors.background },
                  isResidentLoggedIn && {
                    borderWidth: 1,
                    borderColor: colors.accent,
                  },
                ]}
              >
                <Ionicons
                  name={isResidentLoggedIn ? "person" : "person-outline"}
                  size={15}
                  color={isResidentLoggedIn ? colors.accent : colors.muted}
                />
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: isResidentLoggedIn ? colors.accent : colors.muted,
                      fontWeight: isResidentLoggedIn ? "700" : "600",
                    },
                  ]}
                >
                  {isResidentLoggedIn ? residentPlotNo : "Login"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleTogglePress}
                style={[styles.pillBtn, { backgroundColor: colors.background }]}
              >
                <Ionicons
                  name={isAdmin ? "lock-open" : "lock-closed"}
                  size={15}
                  color={isAdmin ? colors.success : colors.muted}
                />
                <Text
                  style={[
                    styles.pillText,
                    { color: isAdmin ? colors.success : colors.muted },
                  ]}
                >
                  {isAdmin ? "Admin" : "PIN"}
                </Text>
              </TouchableOpacity>
            </View>
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Plots",
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="home-outline"
                size={size}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="events"
          options={{
            title: "Invites",
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="calendar-outline"
                size={size}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="receipts"
          options={{
            title: "Receipts",
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="receipt-outline"
                size={size}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="polls"
          options={{
            title: "Polls",
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="bar-chart-outline"
                size={size}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="suggestions"
          options={{
            title: "Suggestions",
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="chatbox-ellipses-outline"
                size={size}
                color={color as string}
              />
            ),
          }}
        />
      </Tabs>

      <PlotLoginModal />

      <Modal
        visible={pinModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPinModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.overlay}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              Committee Admin Access
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Enter the society PIN to add plots, create events, or issue
              receipts.
            </Text>

            <AppInput
              placeholder="Enter PIN"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={pinInput}
              onChangeText={setPinInput}
            />

            <View style={styles.row}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPinModalVisible(false)}
              >
                <Text
                  style={[styles.cancelText, { color: colors.textSecondary }]}
                >
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unlockBtn, { backgroundColor: colors.accent }]}
                onPress={handleUnlock}
                disabled={checking}
              >
                <Text style={styles.unlockText}>
                  {checking ? "Checking..." : "Unlock"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const checkOtaUpdate = async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          Alert.alert(
            "App Update Ready",
            "A newer version of DC-Krishna has been downloaded. Tap Update Now to apply it.",
            [
              { text: "Later", style: "cancel" },
              {
                text: "Update Now",
                onPress: () => Updates.reloadAsync(),
              },
            ],
          );
        }
      } catch (err) {
        console.log("OTA check skipped:", err);
      }
    };

    checkOtaUpdate();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkOtaUpdate();
      }
    });

    return () => sub.remove();
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <AppTabs />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 12,
  },
  themeBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius.lg,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 13,
    marginBottom: 14,
  },
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: spacing.sm,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  cancelText: {
    fontWeight: "600",
  },
  unlockBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.md,
  },
  unlockText: {
    color: "#ffffff",
    fontWeight: "600",
  },
});
