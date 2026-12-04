import { useEffect, useState, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PlotCheckResult, useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { AppInput } from "./AppInput";
import { ThemeColors, spacing, radius } from "../theme";

export function PlotLoginModal() {
  const {
    isResidentLoggedIn,
    residentPlotNo,
    residentOwnerName,
    checkPlot,
    setupPlotPassword,
    loginPlot,
    logoutPlot,
    loginModalVisible,
    closeLoginModal,
  } = useAuth();

  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [step, setStep] = useState<"plot" | "auth">("plot");
  const [plotInput, setPlotInput] = useState("");
  const [plotInfo, setPlotInfo] = useState<PlotCheckResult | null>(null);
  const [phoneLast4, setPhoneLast4] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Add state inside PlotLoginModal:
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (loginModalVisible) {
      setStep("plot");
      setPlotInput("");
      setPlotInfo(null);
      setPhoneLast4("");
      setPassword("");
    }
  }, [loginModalVisible]);

  const handleCheckPlot = async () => {
    if (!plotInput.trim()) {
      Alert.alert(
        "House Number Needed",
        "Please type your house number, like B113 or A5.",
      );
      return;
    }
    setLoading(true);
    try {
      const info = await checkPlot(plotInput);
      setPlotInfo(info);
      setStep("auth");
    } catch (err: any) {
      Alert.alert("House Not Found", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAuth = async () => {
    if (!plotInfo) return;
    if (password.trim().length < 4) {
      Alert.alert(
        "Too Short",
        "Please enter at least 4 characters or numbers for your password.",
      );
      return;
    }

    setLoading(true);
    try {
      if (plotInfo.hasPassword) {
        await loginPlot(plotInfo.plotNo, password);
      } else {
        if (phoneLast4.replace(/\D/g, "").length !== 4) {
          Alert.alert(
            "Check Mobile Digits",
            "Please enter the last 4 digits of your mobile number registered with the society.",
          );
          setLoading(false);
          return;
        }
        await setupPlotPassword(plotInfo.plotNo, phoneLast4, password);
      }
      // closeLoginModal();
      // Alert.alert("Login", `Welcome, House ${plotInfo.plotNo}!`);
      closeLoginModal();
      setNotice({
        title: "Signed In",
        message: `Welcome, House ${plotInfo.plotNo}!`,
      });
    } catch (err: any) {
      Alert.alert("Could Not Login", err.message);
    } finally {
      setLoading(false);
    }
  };

  // const handleLogout = async () => {
  //   await logoutPlot();
  //   closeLoginModal();
  //   Alert.alert("Signed Out", "You have signed out of your house account.");
  // };
  const handleLogout = async () => {
    await logoutPlot();
    closeLoginModal();
    setNotice({
      title: "Signed Out",
      message: "You have signed out of your house account.",
    });
  };

  return (
    <>
      <Modal
        visible={loginModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeLoginModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.overlay}
        >
          <View style={styles.card}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <View style={styles.headerRow}>
                <Text style={styles.title}>
                  {isResidentLoggedIn ? "My House" : "Login to My House"}
                </Text>
                <TouchableOpacity
                  onPress={closeLoginModal}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={26} color={colors.muted} />
                </TouchableOpacity>
              </View>

              {!isResidentLoggedIn && (
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressSegment, styles.progressActive]}
                  />
                  <View
                    style={[
                      styles.progressSegment,
                      step === "auth" && styles.progressActive,
                    ]}
                  />
                </View>
              )}

              {isResidentLoggedIn ? (
                <View>
                  <View style={styles.profileBox}>
                    <Text style={styles.plotBadge}>HOUSE {residentPlotNo}</Text>
                    <Text style={styles.ownerName}>{residentOwnerName}</Text>
                    <Text style={styles.hint}>
                      You are signed in. You can vote on society decisions, send
                      private messages to the committee, and reply to invites.
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.logoutBtn}
                    onPress={handleLogout}
                  >
                    <Ionicons
                      name="log-out-outline"
                      size={20}
                      color={colors.danger}
                    />
                    <Text style={styles.logoutText}>Sign Out</Text>
                  </TouchableOpacity>
                </View>
              ) : step === "plot" ? (
                <View>
                  <Text style={styles.subtitle}>
                    Type your Krishna wing house number below (for example: B113
                    or A5).
                  </Text>

                  <Text style={styles.fieldLabel}>Your House Number</Text>
                  <AppInput
                    placeholder="Example: B113"
                    autoCapitalize="characters"
                    style={styles.largeInput}
                    value={plotInput}
                    onChangeText={setPlotInput}
                  />

                  <TouchableOpacity
                    style={styles.fullPrimaryBtn}
                    onPress={handleCheckPlot}
                    disabled={loading}
                  >
                    <Text style={styles.fullPrimaryText}>
                      {loading ? "Checking..." : "Next"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.fullSecondaryBtn}
                    onPress={closeLoginModal}
                  >
                    <Text style={styles.fullSecondaryText}>Close</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <View style={styles.verifiedBanner}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.verifiedPlot}>
                        House {plotInfo?.plotNo}
                      </Text>
                      <Text style={styles.verifiedOwner}>
                        {plotInfo?.ownerName}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.changeBtn}
                      onPress={() => setStep("plot")}
                    >
                      <Text style={styles.changeLink}>Change</Text>
                    </TouchableOpacity>
                  </View>

                  {!plotInfo?.hasPassword ? (
                    <>
                      <Text style={styles.subtitle}>
                        First time here? Confirm your mobile number and choose a
                        simple password you will remember.
                      </Text>

                      <Text style={styles.fieldLabel}>
                        Last 4 Digits of Registered Mobile
                      </Text>
                      <AppInput
                        placeholder="Example: 4821"
                        keyboardType="number-pad"
                        maxLength={4}
                        style={styles.largeInput}
                        value={phoneLast4}
                        onChangeText={setPhoneLast4}
                      />

                      <Text style={styles.fieldLabel}>
                        Create Your Password (at least 4 letters/numbers)
                      </Text>
                      <AppInput
                        placeholder="Type a password"
                        secureTextEntry
                        style={styles.largeInput}
                        value={password}
                        onChangeText={setPassword}
                      />
                    </>
                  ) : (
                    <>
                      <Text style={styles.subtitle}>
                        Enter your house password to Login.
                      </Text>

                      <Text style={styles.fieldLabel}>Your Password</Text>
                      <AppInput
                        placeholder="Type your password"
                        secureTextEntry
                        style={styles.largeInput}
                        value={password}
                        onChangeText={setPassword}
                      />
                    </>
                  )}

                  <TouchableOpacity
                    style={styles.fullPrimaryBtn}
                    onPress={handleSubmitAuth}
                    disabled={loading}
                  >
                    <Text style={styles.fullPrimaryText}>
                      {loading
                        ? "Please wait..."
                        : plotInfo?.hasPassword
                          ? "Sign In"
                          : "Save & Sign In"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.fullSecondaryBtn}
                    onPress={() => setStep("plot")}
                  >
                    <Text style={styles.fullSecondaryText}>Back</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={Boolean(notice)}
        transparent
        animationType="fade"
        onRequestClose={() => setNotice(null)}
      >
        <View style={styles.overlay}>
          <View style={[styles.card, { maxWidth: 340, alignItems: "center" }]}>
            <Ionicons
              name="checkmark-circle"
              size={36}
              color={colors.success}
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.title}>{notice?.title}</Text>
            <Text
              style={[
                styles.subtitle,
                { textAlign: "center", marginTop: 6, marginBottom: 16 },
              ]}
            >
              {notice?.message}
            </Text>
            <TouchableOpacity
              style={[styles.fullPrimaryBtn, { width: "100%", marginTop: 0 }]}
              onPress={() => setNotice(null)}
            >
              <Text style={styles.fullPrimaryText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(15, 23, 42, 0.65)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 18,
    },
    card: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 22,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.sm,
    },
    title: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },
    progressTrack: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 14,
    },
    progressSegment: {
      flex: 1,
      height: 6,
      borderRadius: radius.full,
      backgroundColor: colors.border,
    },
    progressActive: {
      backgroundColor: colors.accent,
    },
    subtitle: {
      fontSize: 15,
      color: colors.textSecondary,
      marginBottom: 16,
      lineHeight: 22,
    },
    fieldLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },
    largeInput: {
      fontSize: 17,
      paddingVertical: 13,
    },
    verifiedBanner: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: radius.md,
      marginBottom: 14,
    },
    verifiedPlot: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    verifiedOwner: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 2,
    },
    changeBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    changeLink: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accent,
    },
    profileBox: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: 16,
      marginTop: 8,
      marginBottom: 16,
    },
    plotBadge: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.accent,
      marginBottom: 4,
    },
    ownerName: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 8,
    },
    hint: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    fullPrimaryBtn: {
      backgroundColor: colors.accent,
      paddingVertical: 14,
      borderRadius: radius.md,
      alignItems: "center",
      marginTop: 8,
    },
    fullPrimaryText: {
      color: "#ffffff",
      fontSize: 16,
      fontWeight: "700",
    },
    fullSecondaryBtn: {
      paddingVertical: 12,
      borderRadius: radius.md,
      alignItems: "center",
      marginTop: 6,
    },
    fullSecondaryText: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: "600",
    },
    logoutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.danger,
    },
    logoutText: {
      color: colors.danger,
      fontWeight: "700",
      fontSize: 16,
    },
  });
