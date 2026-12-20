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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PlotCheckResult, useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useAlert } from "../context/AlertContext";
import { useLanguage } from "../context/LanguageContext";
import { API_BASE_URL } from "../config/api";
import { AppInput, AppInputRef } from "./AppInput";
import { ThemeColors, spacing, radius } from "../theme";

interface PlotSuggestion {
  _id: string;
  plotNo: string;
  owner?: { name?: string };
}

type FieldErrors = {
  plot?: string;
  setupCode?: string;
  password?: string;
};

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
  const { showAlert } = useAlert();
  const { t } = useLanguage();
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");

  const plotInputRef = useRef<AppInputRef>(null);
  const setupCodeRef = useRef<AppInputRef>(null);
  const passwordRef = useRef<AppInputRef>(null);
  const wasVisibleRef = useRef(false);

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
    const justOpened = loginModalVisible && !wasVisibleRef.current;
    wasVisibleRef.current = loginModalVisible;
    if (justOpened) {
      setDisplayLoggedIn(isResidentLoggedIn);
      setStep("plot");
      setPlotInput("");
      setPlotInfo(null);
      setSetupCode("");
      setPassword("");
      setFieldErrors({});
      setServerError("");

      if (!isResidentLoggedIn) {
        fetch(`${API_BASE_URL}/auth/plot-list?t=${Date.now()}`)
          .then(async (res) => {
            const text = await res.text();
            console.log("plot-list status:", res.status, text.slice(0, 200));
            if (!res.ok) return [];
            return JSON.parse(text);
          })
          .then((data) => {
            if (Array.isArray(data)) {
              setAllPlots(data);
            }
          })
          .catch((err) => console.warn("plot-list error:", err.message));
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

  const handleGoBackToPlot = () => {
    setStep("plot");
    setFieldErrors({});
    setServerError("");
  };

  const handleCheckPlot = async (overridePlotNo?: string) => {
    const targetPlot = (overridePlotNo ?? plotInput).trim();
    setServerError("");

    if (!targetPlot) {
      setFieldErrors({ plot: t("houseNumberNeededMsg") });
      plotInputRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const info = await checkPlot(targetPlot);
      setPlotInput(info.plotNo);
      setPlotInfo(info);
      setFieldErrors({});
      setServerError("");
      setStep("auth");
    } catch (err: any) {
      setFieldErrors({
        plot: err.message || t("houseNotFoundTitle"),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAuth = async () => {
    if (!plotInfo) return;
    setServerError("");

    const errors: FieldErrors = {};
    const cleanCode = setupCode.replace(/\D/g, "");

    if (!plotInfo.hasPassword && cleanCode.length !== 6) {
      errors.setupCode = t("checkSetupCodeMsg");
    }
    if (password.trim().length < 4) {
      errors.password = t("tooShortMsg");
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.setupCode) {
        setupCodeRef.current?.focus();
      } else if (errors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      if (plotInfo.hasPassword) {
        await loginPlot(plotInfo.plotNo, password);
      } else {
        await setupPlotPassword(plotInfo.plotNo, cleanCode, password);
      }
      closeLoginModal();
      showAlert(
        t("signedInTitle"),
        t("welcomeHouseMsg", { plot: plotInfo.plotNo }),
        undefined,
        { variant: "success" },
      );
    } catch (err: any) {
      setServerError(err.message || t("couldNotLoginTitle"));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = () => {
    if (!plotInfo || requestingReset) return;
    setServerError("");

    showAlert(
      t("requestNewCodeTitle"),
      t("requestNewCodeMsg", { plot: plotInfo.plotNo }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("sendRequestBtn"),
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
              showAlert(
                t("requestSentTitle"),
                data.message ||
                  t("requestSentFallbackMsg", { plot: plotInfo.plotNo }),
                undefined,
                { variant: "success" },
              );
            } catch (err: any) {
              setServerError(err.message || t("requestFailedTitle"));
            } finally {
              setRequestingReset(false);
            }
          },
        },
      ],
      { variant: "confirm" },
    );
  };

  const handleLogout = async () => {
    await logoutPlot();
    closeLoginModal();
    showAlert(t("signedOutTitle"), t("signedOutMessage"), undefined, {
      variant: "info",
    });
  };

  return (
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
                {displayLoggedIn ? t("myHouseTitle") : t("loginHouseTitle")}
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
                <View style={[styles.progressSegment, styles.progressActive]} />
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
                  <Text style={styles.plotBadge}>
                    {t("houseLabel").toUpperCase()} {residentPlotNo}
                  </Text>
                  <Text style={styles.ownerName}>{residentOwnerName}</Text>
                  <Text style={styles.hint}>{t("signedInHint")}</Text>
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
                  <Text style={styles.logoutText}>{t("signOutBtn")}</Text>
                </TouchableOpacity>
              </View>
            ) : step === "plot" ? (
              <View>
                <Text style={styles.subtitle}>{t("loginStep1Subtitle")}</Text>

                <Text style={styles.fieldLabel}>
                  {t("houseNumberOrNameLabel")}
                </Text>
                <View style={styles.searchInputWrap}>
                  <AppInput
                    ref={plotInputRef}
                    placeholder={t("houseNumberPlaceholder")}
                    autoCapitalize="characters"
                    returnKeyType="next"
                    onSubmitEditing={() => handleCheckPlot()}
                    style={[
                      styles.largeInput,
                      plotInput.length > 0 && { paddingRight: 38 },
                      fieldErrors.plot && { borderColor: colors.danger },
                    ]}
                    value={plotInput}
                    onChangeText={(text) => {
                      setPlotInput(text);
                      clearFieldError("plot");
                    }}
                  />
                  {plotInput.length > 0 && (
                    <TouchableOpacity
                      onPress={() => {
                        setPlotInput("");
                        clearFieldError("plot");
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

                {fieldErrors.plot ? (
                  <View style={styles.inlineErrorRow}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={14}
                      color={colors.danger}
                    />
                    <Text style={styles.inlineErrorText}>
                      {fieldErrors.plot}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.inlineHintText}>
                    Example: B75, A39, or type owner name
                  </Text>
                )}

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
                        onPress={() => {
                          clearFieldError("plot");
                          handleCheckPlot(item.plotNo);
                        }}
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
                          {item.owner?.name || t("registeredPlotFallback")}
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
                    {loading ? t("checking") : t("next")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.fullSecondaryBtn}
                  onPress={closeLoginModal}
                >
                  <Text style={styles.fullSecondaryText}>{t("closeBtn")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <View style={styles.verifiedBanner}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.verifiedPlot}>
                      {t("houseLabel")} {plotInfo?.plotNo}
                    </Text>
                    <Text style={styles.verifiedOwner}>
                      {plotInfo?.ownerName}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.changeBtn}
                    onPress={handleGoBackToPlot}
                  >
                    <Text style={styles.changeLink}>{t("change")}</Text>
                  </TouchableOpacity>
                </View>

                {!plotInfo?.hasPassword ? (
                  <>
                    <Text style={styles.subtitle}>
                      {t("firstTimeSubtitle")}
                    </Text>

                    <Text style={styles.fieldLabel}>{t("setupCodeLabel")}</Text>
                    <AppInput
                      ref={setupCodeRef}
                      placeholder={t("setupCodePlaceholder")}
                      keyboardType="number-pad"
                      maxLength={6}
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                      style={[
                        styles.largeInput,
                        fieldErrors.setupCode && { borderColor: colors.danger },
                      ]}
                      value={setupCode}
                      onChangeText={(text) => {
                        setSetupCode(text.replace(/\D/g, "").slice(0, 6));
                        clearFieldError("setupCode");
                      }}
                    />
                    {fieldErrors.setupCode ? (
                      <View style={styles.inlineErrorRow}>
                        <Ionicons
                          name="alert-circle-outline"
                          size={14}
                          color={colors.danger}
                        />
                        <Text style={styles.inlineErrorText}>
                          {fieldErrors.setupCode}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.inlineHintText}>
                        Enter the 6-digit code sent on WhatsApp
                      </Text>
                    )}

                    <Text style={styles.fieldLabel}>
                      {t("createPasswordLabel")}
                    </Text>
                    <AppInput
                      ref={passwordRef}
                      placeholder={t("createPasswordPlaceholder")}
                      secureTextEntry
                      returnKeyType="done"
                      onSubmitEditing={handleSubmitAuth}
                      style={[
                        styles.largeInput,
                        fieldErrors.password && { borderColor: colors.danger },
                      ]}
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        clearFieldError("password");
                      }}
                    />
                    {fieldErrors.password ? (
                      <View style={styles.inlineErrorRow}>
                        <Ionicons
                          name="alert-circle-outline"
                          size={14}
                          color={colors.danger}
                        />
                        <Text style={styles.inlineErrorText}>
                          {fieldErrors.password}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.inlineHintText}>
                        Use at least 4 characters
                      </Text>
                    )}

                    <TouchableOpacity
                      style={styles.forgotLinkWrap}
                      onPress={handleRequestReset}
                      disabled={requestingReset}
                    >
                      <Text style={styles.forgotLinkText}>
                        {requestingReset
                          ? t("notifyingCommittee")
                          : t("didntGetCodeLink")}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={styles.subtitle}>
                      {t("returningSubtitle")}
                    </Text>

                    <Text style={styles.fieldLabel}>
                      {t("yourPasswordLabel")}
                    </Text>
                    <AppInput
                      ref={passwordRef}
                      placeholder={t("yourPasswordPlaceholder")}
                      secureTextEntry
                      returnKeyType="done"
                      onSubmitEditing={handleSubmitAuth}
                      style={[
                        styles.largeInput,
                        fieldErrors.password && { borderColor: colors.danger },
                      ]}
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        clearFieldError("password");
                      }}
                    />
                    {fieldErrors.password ? (
                      <View style={styles.inlineErrorRow}>
                        <Ionicons
                          name="alert-circle-outline"
                          size={14}
                          color={colors.danger}
                        />
                        <Text style={styles.inlineErrorText}>
                          {fieldErrors.password}
                        </Text>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      style={styles.forgotLinkWrap}
                      onPress={handleRequestReset}
                      disabled={requestingReset}
                    >
                      <Text style={styles.forgotLinkText}>
                        {requestingReset
                          ? t("sendingRequest")
                          : t("forgotPasswordLink")}
                      </Text>
                    </TouchableOpacity>
                  </>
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

                <TouchableOpacity
                  style={styles.fullPrimaryBtn}
                  onPress={handleSubmitAuth}
                  disabled={loading}
                >
                  <Text style={styles.fullPrimaryText}>
                    {loading
                      ? t("pleaseWait")
                      : plotInfo?.hasPassword
                        ? t("signInBtn")
                        : t("saveAndSignInBtn")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.fullSecondaryBtn}
                  onPress={handleGoBackToPlot}
                >
                  <Text style={styles.fullSecondaryText}>{t("back")}</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
      marginTop: -6,
      marginBottom: 10,
      lineHeight: 15,
    },
    dropdownBox: {
      marginTop: -2,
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
