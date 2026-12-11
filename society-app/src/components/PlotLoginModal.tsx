import { useEffect, useState, useMemo, useRef } from "react";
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
import { API_BASE_URL } from "../config/api";
import { AppInput, AppInputRef } from "./AppInput";
import { ThemeColors, spacing, radius } from "../theme";

interface PlotSuggestion {
  _id: string;
  plotNo: string;
  owner?: { name?: string };
}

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
  const [allPlots, setAllPlots] = useState<PlotSuggestion[]>([]);
  const [plotInfo, setPlotInfo] = useState<PlotCheckResult | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [requestingReset, setRequestingReset] = useState(false);
  const [displayLoggedIn, setDisplayLoggedIn] = useState(isResidentLoggedIn);
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const plotInputRef = useRef<AppInputRef>(null);
  const setupCodeRef = useRef<AppInputRef>(null);
  const passwordRef = useRef<AppInputRef>(null);

  useEffect(() => {
    if (loginModalVisible) {
      setDisplayLoggedIn(isResidentLoggedIn);
      setStep("plot");
      setPlotInput("");
      setPlotInfo(null);
      setSetupCode("");
      setPassword("");

      if (!isResidentLoggedIn) {
        fetch(`${API_BASE_URL}/plots?t=${Date.now()}`)
          .then((res) => (res.ok ? res.json() : []))
          .then((data) => {
            if (Array.isArray(data)) {
              setAllPlots(data);
            }
          })
          .catch(() => {});
      }
    }
  }, [loginModalVisible, isResidentLoggedIn]);

  useEffect(() => {
    if (!loginModalVisible || displayLoggedIn) return;

    const timer = setTimeout(() => {
      if (step === "plot") {
        plotInputRef.current?.focus();
      } else if (step === "auth") {
        if (plotInfo?.hasPassword) {
          passwordRef.current?.focus();
        } else {
          setupCodeRef.current?.focus();
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [loginModalVisible, displayLoggedIn, step, plotInfo]);

  const filteredSuggestions = useMemo(() => {
    const q = plotInput.trim().toLowerCase();
    if (!q) return [];

    return allPlots
      .filter((p) => {
        const plotMatch = p.plotNo.toLowerCase().includes(q);
        const ownerMatch = (p.owner?.name || "").toLowerCase().includes(q);
        return plotMatch || ownerMatch;
      })
      .slice(0, 6);
  }, [allPlots, plotInput]);

  const handleCheckPlot = async (overridePlotNo?: string) => {
    const targetPlot = (overridePlotNo ?? plotInput).trim();
    if (!targetPlot) {
      Alert.alert(
        "House Number Needed",
        "Please type or select your house number, like B113 or A39.",
      );
      return;
    }
    setLoading(true);
    try {
      const info = await checkPlot(targetPlot);
      setPlotInput(info.plotNo);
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
        const cleanCode = setupCode.replace(/\D/g, "");
        if (cleanCode.length !== 6) {
          Alert.alert(
            "Check Setup Code",
            "Please enter the 6-digit activation code sent to you on WhatsApp by the committee.",
          );
          setLoading(false);
          return;
        }
        await setupPlotPassword(plotInfo.plotNo, cleanCode, password);
      }
      closeLoginModal();
      setTimeout(() => {
        setNotice({
          title: "Signed In",
          message: `Welcome, House ${plotInfo.plotNo}!`,
        });
      }, 200);
    } catch (err: any) {
      Alert.alert("Could Not Login", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = () => {
    if (!plotInfo || requestingReset) return;

    Alert.alert(
      "Request New Setup Code?",
      `This will notify Committee Admins to send a fresh 6-digit WhatsApp code for House ${plotInfo.plotNo}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send Request",
          onPress: async () => {
            setRequestingReset(true);
            try {
              const res = await fetch(`${API_BASE_URL}/auth/request-reset`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ plotNo: plotInfo.plotNo }),
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Could not send reset request.");
              }
              closeLoginModal();
              setTimeout(() => {
                setNotice({
                  title: "Request Sent",
                  message:
                    data.message ||
                    `Reset request sent for House ${plotInfo.plotNo}. A Committee Admin will send your code on WhatsApp shortly.`,
                });
              }, 200);
            } catch (err: any) {
              Alert.alert("Request Failed", err.message);
            } finally {
              setRequestingReset(false);
            }
          },
        },
      ],
    );
  };

  const handleLogout = async () => {
    await logoutPlot();
    closeLoginModal();
    setTimeout(() => {
      setNotice({
        title: "Signed Out",
        message: "You have signed out of your house account.",
      });
    }, 200);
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
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.headerRow}>
                <Text style={styles.title}>
                  {displayLoggedIn ? "My House" : "Login to My House"}
                </Text>
                <TouchableOpacity
                  onPress={closeLoginModal}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={26} color={colors.muted} />
                </TouchableOpacity>
              </View>

              {!displayLoggedIn && (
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

              {displayLoggedIn ? (
                <View>
                  <View style={styles.profileBox}>
                    <Text style={styles.plotBadge}>HOUSE {residentPlotNo}</Text>
                    <Text style={styles.ownerName}>{residentOwnerName}</Text>
                    <Text style={styles.hint}>
                      You are signed in. You can vote on society decisions, send
                      private messages to the committee, view receipts, and
                      reply to invites.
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
                    Type your house number or owner name below (for example:
                    B113 or A39).
                  </Text>

                  <Text style={styles.fieldLabel}>House Number or Name</Text>
                  <View style={styles.searchInputWrap}>
                    <AppInput
                      ref={plotInputRef}
                      placeholder="Example: B113 or A39"
                      autoCapitalize="characters"
                      returnKeyType="next"
                      onSubmitEditing={() => handleCheckPlot()}
                      style={[
                        styles.largeInput,
                        plotInput.length > 0 && { paddingRight: 38 },
                      ]}
                      value={plotInput}
                      onChangeText={setPlotInput}
                    />
                    {plotInput.length > 0 && (
                      <TouchableOpacity
                        onPress={() => {
                          setPlotInput("");
                          plotInputRef.current?.focus();
                        }}
                        style={styles.clearInputBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={19}
                          color={colors.muted}
                        />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Live Search Dropdown */}
                  {filteredSuggestions.length > 0 && (
                    <View style={styles.dropdownBox}>
                      {filteredSuggestions.map((item, index) => (
                        <TouchableOpacity
                          key={item._id}
                          style={[
                            styles.dropdownItem,
                            index === filteredSuggestions.length - 1 && {
                              borderBottomWidth: 0,
                            },
                          ]}
                          activeOpacity={0.75}
                          disabled={loading}
                          onPress={() => handleCheckPlot(item.plotNo)}
                        >
                          <View style={styles.dropdownPlotPill}>
                            <Text style={styles.dropdownPlotText}>
                              {item.plotNo}
                            </Text>
                          </View>
                          <Text
                            style={styles.dropdownOwnerText}
                            numberOfLines={1}
                          >
                            {item.owner?.name || "Registered Plot"}
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={colors.muted}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.fullPrimaryBtn}
                    onPress={() => handleCheckPlot()}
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
                        First time here? Enter the 6-digit activation code sent
                        to you on WhatsApp and create your password.
                      </Text>

                      <Text style={styles.fieldLabel}>
                        6-Digit Committee Setup Code
                      </Text>
                      <AppInput
                        ref={setupCodeRef}
                        placeholder="Example: 482910"
                        keyboardType="number-pad"
                        maxLength={6}
                        returnKeyType="next"
                        onSubmitEditing={() => passwordRef.current?.focus()}
                        style={styles.largeInput}
                        value={setupCode}
                        onChangeText={setSetupCode}
                      />

                      <Text style={styles.fieldLabel}>
                        Create Your Password (at least 4 letters/numbers)
                      </Text>
                      <AppInput
                        ref={passwordRef}
                        placeholder="Type a password"
                        secureTextEntry
                        returnKeyType="done"
                        onSubmitEditing={handleSubmitAuth}
                        style={styles.largeInput}
                        value={password}
                        onChangeText={setPassword}
                      />

                      <TouchableOpacity
                        style={styles.forgotLinkWrap}
                        onPress={handleRequestReset}
                        disabled={requestingReset}
                      >
                        <Text style={styles.forgotLinkText}>
                          {requestingReset
                            ? "Notifying Committee..."
                            : "Didn't get a WhatsApp code? Request from Committee"}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={styles.subtitle}>
                        Enter your house password to Login.
                      </Text>

                      <Text style={styles.fieldLabel}>Your Password</Text>
                      <AppInput
                        ref={passwordRef}
                        placeholder="Type your password"
                        secureTextEntry
                        returnKeyType="done"
                        onSubmitEditing={handleSubmitAuth}
                        style={styles.largeInput}
                        value={password}
                        onChangeText={setPassword}
                      />

                      <TouchableOpacity
                        style={styles.forgotLinkWrap}
                        onPress={handleRequestReset}
                        disabled={requestingReset}
                      >
                        <Text style={styles.forgotLinkText}>
                          {requestingReset
                            ? "Sending Request..."
                            : "Forgot Password / Mobile Number Changed?"}
                        </Text>
                      </TouchableOpacity>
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
      maxHeight: "88%",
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
    searchInputWrap: {
      position: "relative",
      justifyContent: "center",
    },
    clearInputBtn: {
      position: "absolute",
      right: 12,
      top: 15,
    },
    largeInput: {
      fontSize: 17,
      paddingVertical: 13,
    },
    dropdownBox: {
      marginTop: -4,
      marginBottom: 12,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    dropdownPlotPill: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
      minWidth: 52,
      alignItems: "center",
    },
    dropdownPlotText: {
      fontSize: 12.5,
      fontWeight: "800",
      color: colors.primary,
    },
    dropdownOwnerText: {
      flex: 1,
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    forgotLinkWrap: {
      alignSelf: "flex-end",
      marginTop: -4,
      marginBottom: 10,
      paddingVertical: 4,
    },
    forgotLinkText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accent,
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
