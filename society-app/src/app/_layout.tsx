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
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { AppInput } from "../components/AppInput";
import { PlotLoginModal } from "../components/PlotLoginModal";
import { colors, spacing, radius } from "../theme";

function AppTabs() {
  const {
    isAdmin,
    unlockAdmin,
    lockAdmin,
    isResidentLoggedIn,
    residentPlotNo,
    openLoginModal,
  } = useAuth();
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
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.accent,
          headerRight: () => (
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={openLoginModal}
                style={[
                  styles.pillBtn,
                  isResidentLoggedIn && styles.plotPillActive,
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
                    isResidentLoggedIn && styles.plotTextActive,
                  ]}
                >
                  {isResidentLoggedIn ? residentPlotNo : "Login"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleTogglePress}
                style={styles.pillBtn}
              >
                <Ionicons
                  name={isAdmin ? "lock-open" : "lock-closed"}
                  size={15}
                  color={isAdmin ? colors.success : colors.muted}
                />
                <Text
                  style={[styles.pillText, isAdmin && styles.adminTextActive]}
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
          <View style={styles.card}>
            <Text style={styles.title}>Committee Admin Access</Text>
            <Text style={styles.subtitle}>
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
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.unlockBtn}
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
    </>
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
    <AuthProvider>
      <AppTabs />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginRight: 12,
  },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.bg,
  },
  plotPillActive: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  plotTextActive: {
    color: colors.accent,
    fontWeight: "700",
  },
  adminTextActive: {
    color: colors.success,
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
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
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
    color: colors.textSecondary,
    fontWeight: "600",
  },
  unlockBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.md,
  },
  unlockText: {
    color: colors.card,
    fontWeight: "600",
  },
});
