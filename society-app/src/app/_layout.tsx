import { useState, useEffect, useRef } from "react";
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
  Pressable,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { AppInput, AppInputRef } from "../components/AppInput";
import { PlotLoginModal } from "../components/PlotLoginModal";
import { spacing, radius } from "../theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function AnimatedHeaderPill({
  onPress,
  style,
  accessibilityLabel,
  children,
}: {
  onPress: () => void;
  style?: any;
  accessibilityLabel?: string;
  children: React.ReactNode;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        scale.value = withSpring(0.92, { damping: 15, stiffness: 300 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 14, stiffness: 260 });
      }}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

function AnimatedTabIcon({
  focused,
  activeName,
  inactiveName,
  color,
  size,
}: {
  focused: boolean;
  activeName: keyof typeof Ionicons.glyphMap;
  inactiveName: keyof typeof Ionicons.glyphMap;
  color: string;
  size: number;
}) {
  const scale = useSharedValue(focused ? 1.12 : 1);
  const translateY = useSharedValue(focused ? -2 : 0);

  useEffect(() => {
    scale.value = withSpring(focused ? 1.12 : 1, {
      damping: 12,
      stiffness: 240,
    });
    translateY.value = withSpring(focused ? -2 : 0, {
      damping: 14,
      stiffness: 240,
    });
  }, [focused, scale, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Ionicons
        name={focused ? activeName : inactiveName}
        size={size}
        color={color}
      />
    </Animated.View>
  );
}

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
  const pinInputRef = useRef<AppInputRef>(null);

  useEffect(() => {
    if (!pinModalVisible) return;
    const timer = setTimeout(() => {
      pinInputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [pinModalVisible]);

  const themeRotate = useSharedValue(isDark ? 180 : 0);

  useEffect(() => {
    themeRotate.value = withSpring(isDark ? 180 : 0, {
      damping: 14,
      stiffness: 180,
    });
  }, [isDark, themeRotate]);

  const themeIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${themeRotate.value}deg` }],
  }));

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
          animation: "shift",
          sceneStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.card },
          headerShadowVisible: false,
          headerTitleStyle: {
            color: colors.text,
            fontSize: 18,
            fontWeight: "800",
            letterSpacing: -0.25,
          },
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 0.1,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          headerRight: () => (
            <View style={styles.headerActions}>
              <AnimatedHeaderPill
                onPress={toggleTheme}
                accessibilityLabel="Toggle dark or light mode"
                style={[
                  styles.themeBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Animated.View style={themeIconStyle}>
                  <Ionicons
                    name={isDark ? "sunny" : "moon"}
                    size={15}
                    color={isDark ? "#fbbf24" : colors.primary}
                  />
                </Animated.View>
              </AnimatedHeaderPill>

              <AnimatedHeaderPill
                onPress={openLoginModal}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: isResidentLoggedIn
                      ? colors.accent
                      : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={isResidentLoggedIn ? "person" : "person-outline"}
                  size={14}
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
              </AnimatedHeaderPill>

              <AnimatedHeaderPill
                onPress={handleTogglePress}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: isAdmin ? colors.success : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={isAdmin ? "lock-open" : "lock-closed"}
                  size={14}
                  color={isAdmin ? colors.success : colors.muted}
                />
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: isAdmin ? colors.success : colors.muted,
                      fontWeight: isAdmin ? "700" : "600",
                    },
                  ]}
                >
                  {isAdmin ? "Admin" : "PIN"}
                </Text>
              </AnimatedHeaderPill>
            </View>
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Plots",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="home"
                inactiveName="home-outline"
                color={color as string}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="events"
          options={{
            title: "Invites",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="calendar"
                inactiveName="calendar-outline"
                color={color as string}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="receipts"
          options={{
            title: "Receipts",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="receipt"
                inactiveName="receipt-outline"
                color={color as string}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="polls"
          options={{
            title: "Polls",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="bar-chart"
                inactiveName="bar-chart-outline"
                color={color as string}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="suggestions"
          options={{
            title: "Suggestions",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="chatbox-ellipses"
                inactiveName="chatbox-ellipses-outline"
                color={color as string}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="contacts"
          options={{
            title: "Contacts",
            tabBarIcon: ({ focused, color, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="call"
                inactiveName="call-outline"
                color={color as string}
                size={size}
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
        <View style={styles.overlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.centeredWrap}
          >
            <Animated.View
              entering={FadeIn.duration(160)}
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View
                    style={[
                      styles.modalIconWrap,
                      { backgroundColor: colors.primaryLight },
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View>
                    <Text style={[styles.title, { color: colors.text }]}>
                      Committee Admin
                    </Text>
                    <Text style={[styles.subtitle, { color: colors.muted }]}>
                      Krishna Vibhag Management
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setPinModalVisible(false)}
                  style={[
                    styles.closeBtn,
                    { backgroundColor: colors.background },
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="close"
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>

              <Text
                style={[styles.helperText, { color: colors.textSecondary }]}
              >
                Enter the society PIN to manage plots, publish invites, issue
                receipts, or reply to suggestions.
              </Text>

              <AppInput
                ref={pinInputRef}
                placeholder="Enter 4–6 digit PIN"
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                value={pinInput}
                onChangeText={setPinInput}
                returnKeyType="done"
                onSubmitEditing={handleUnlock}
              />

              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { borderColor: colors.border }]}
                  onPress={() => setPinModalVisible(false)}
                >
                  <Text
                    style={[styles.cancelText, { color: colors.textSecondary }]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.unlockBtn,
                    { backgroundColor: colors.primary },
                    checking && { opacity: 0.7 },
                  ]}
                  onPress={handleUnlock}
                  disabled={checking}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="lock-open-outline"
                    size={16}
                    color="#ffffff"
                  />
                  <Text style={styles.unlockText}>
                    {checking ? "Checking..." : "Unlock Admin"}
                  </Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </KeyboardAvoidingView>
        </View>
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
    width: 30,
    height: 30,
    borderRadius: radius.full,
    borderWidth: 1,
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
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    letterSpacing: 0.1,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  centeredWrap: {
    width: "100%",
    alignItems: "center",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 18,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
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
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  helperText: {
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 14,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    marginTop: spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  unlockBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  unlockText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "700",
    letterSpacing: 0.15,
  },
});
