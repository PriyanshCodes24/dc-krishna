import { useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useLanguage, AppLanguage } from "../context/LanguageContext";
import { useAlert } from "../context/AlertContext";
import { ThemeColors, radius, spacing } from "../theme";

interface ProfileSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ProfileSettingsModal({
  visible,
  onClose,
}: ProfileSettingsModalProps) {
  const {
    isResidentLoggedIn,
    residentPlotNo,
    residentOwnerName,
    openLoginModal,
    logoutPlot,
  } = useAuth();
  const { colors } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { showAlert } = useAlert();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleOpenLogin = () => {
    onClose();
    setTimeout(() => {
      openLoginModal();
    }, 150);
  };

  const handleSignOut = async () => {
    await logoutPlot();
    onClose();
    showAlert(t("signedOutTitle"), t("signedOutMessage"));
  };

  const renderLanguageOption = (
    code: AppLanguage,
    nativeLabel: string,
    subLabel: string,
  ) => {
    const active = language === code;
    return (
      <TouchableOpacity
        style={[styles.langCard, active && styles.langCardActive]}
        activeOpacity={0.85}
        onPress={() => setLanguage(code)}
      >
        <View style={styles.langHeaderRow}>
          <Text style={[styles.langTitle, active && styles.langTitleActive]}>
            {nativeLabel}
          </Text>
          <Ionicons
            name={active ? "checkmark-circle" : "ellipse-outline"}
            size={20}
            color={active ? colors.accent : colors.muted}
          />
        </View>
        <Text style={styles.langSub}>{subLabel}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Ionicons
                  name="person-circle"
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View>
                <Text style={styles.title}>{t("profileTitle")}</Text>
                <Text style={styles.subtitle}>{t("profileSubtitle")}</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {/* My House / Account Section */}
            <Text style={styles.sectionLabel}>{t("myHouseSection")}</Text>

            {isResidentLoggedIn ? (
              <View style={styles.accountBox}>
                <View style={styles.plotPill}>
                  <Text style={styles.plotPillText}>
                    {t("houseLabel")} {residentPlotNo}
                  </Text>
                </View>
                <Text style={styles.ownerName}>
                  {residentOwnerName || "Krishna Parivaar Member"}
                </Text>

                <TouchableOpacity
                  style={styles.logoutBtn}
                  activeOpacity={0.85}
                  onPress={handleSignOut}
                >
                  <Ionicons
                    name="log-out-outline"
                    size={18}
                    color={colors.danger}
                  />
                  <Text style={styles.logoutText}>{t("signOutBtn")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.accountBox}>
                <Text style={styles.ownerName}>{t("notSignedInTitle")}</Text>
                <Text style={styles.accountDesc}>{t("notSignedInDesc")}</Text>

                <TouchableOpacity
                  style={styles.loginBtn}
                  activeOpacity={0.85}
                  onPress={handleOpenLogin}
                >
                  <Ionicons name="log-in-outline" size={18} color="#ffffff" />
                  <Text style={styles.loginBtnText}>
                    {t("loginToHouseBtn")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Language Selection Section */}
            <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>
              {t("languageSection")}
            </Text>
            <Text style={styles.sectionHint}>{t("languageHint")}</Text>

            <View style={styles.langRow}>
              {renderLanguageOption("gu", "ગુજરાતી", "Gujarati")}
              {renderLanguageOption("en", "English", "અંગ્રેજી")}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.doneBtn}
              activeOpacity={0.85}
              onPress={onClose}
            >
              <Text style={styles.doneBtnText}>{t("closeBtn")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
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
      maxHeight: "86%",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      overflow: "hidden",
      elevation: 12,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    headerIcon: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 12,
      fontWeight: "500",
      color: colors.muted,
      marginTop: 1,
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },
    body: {
      padding: 18,
    },
    sectionLabel: {
      fontSize: 11.5,
      fontWeight: "800",
      color: colors.muted,
      letterSpacing: 0.6,
      marginBottom: 8,
    },
    sectionHint: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 10,
    },
    accountBox: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: 14,
    },
    plotPill: {
      alignSelf: "flex-start",
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.sm,
      marginBottom: 6,
    },
    plotPillText: {
      fontSize: 12.5,
      fontWeight: "800",
      color: colors.primary,
    },
    ownerName: {
      fontSize: 16.5,
      fontWeight: "700",
      color: colors.text,
    },
    accountDesc: {
      fontSize: 13.5,
      color: colors.textSecondary,
      lineHeight: 19,
      marginTop: 4,
    },
    loginBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.accent,
      paddingVertical: 11,
      borderRadius: radius.md,
      marginTop: 14,
    },
    loginBtnText: {
      color: "#ffffff",
      fontSize: 14,
      fontWeight: "700",
    },
    logoutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1.5,
      borderColor: colors.danger,
      paddingVertical: 10,
      borderRadius: radius.md,
      marginTop: 14,
    },
    logoutText: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: "700",
    },
    langRow: {
      flexDirection: "row",
      gap: 10,
    },
    langCard: {
      flex: 1,
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: 12,
    },
    langCardActive: {
      borderColor: colors.accent,
      backgroundColor: colors.primaryLight,
    },
    langHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 3,
    },
    langTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    langTitleActive: {
      color: colors.primary,
    },
    langSub: {
      fontSize: 12.5,
      color: colors.muted,
    },
    footer: {
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    doneBtn: {
      backgroundColor: colors.primary,
      paddingVertical: 11,
      borderRadius: radius.md,
      alignItems: "center",
    },
    doneBtnText: {
      color: "#ffffff",
      fontSize: 14,
      fontWeight: "700",
    },
  });