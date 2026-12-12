import { useMemo } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors, radius, spacing } from "../theme";

export function LanguagePickerModal() {
  const { showFirstLaunchPicker, completeFirstLaunchLanguage } = useLanguage();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={showFirstLaunchPicker}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => completeFirstLaunchLanguage("en")}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="language" size={28} color={colors.primary} />
          </View>

          <Text style={styles.title}>Select Your Language</Text>
          <Text style={styles.guTitle}>તમારી ભાષા પસંદ કરો</Text>

          <Text style={styles.subtitle}>
            Welcome to Krishna Parivaar • You can change this anytime in Profile
            & Settings.
          </Text>

          <View style={styles.optionsCol}>
            <TouchableOpacity
              style={styles.langBtn}
              activeOpacity={0.85}
              onPress={() => completeFirstLaunchLanguage("gu")}
            >
              <View style={styles.langBadge}>
                <Text style={styles.langBadgeText}>અ</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.langPrimary}>ગુજરાતી (Gujarati)</Text>
                <Text style={styles.langSecondary}>
                  ગુજરાતી ભાષામાં એપ વાપરો
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.langBtn}
              activeOpacity={0.85}
              onPress={() => completeFirstLaunchLanguage("en")}
            >
              <View style={styles.langBadge}>
                <Text style={styles.langBadgeText}>A</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.langPrimary}>English</Text>
                <Text style={styles.langSecondary}>Continue in English</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.primary}
              />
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
      backgroundColor: "rgba(15, 23, 42, 0.72)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    card: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 22,
      alignItems: "center",
      elevation: 14,
    },
    iconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    title: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    guTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.primary,
      textAlign: "center",
      marginTop: 2,
    },
    subtitle: {
      fontSize: 13.5,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 19,
      marginTop: 8,
      marginBottom: 18,
    },
    optionsCol: {
      width: "100%",
      gap: spacing.sm,
    },
    langBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    langBadge: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    langBadgeText: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.primary,
    },
    langPrimary: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    langSecondary: {
      fontSize: 12.5,
      color: colors.muted,
      marginTop: 1,
    },
  });
