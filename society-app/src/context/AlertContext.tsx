import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./ThemeContext";
import { ThemeColors, radius, spacing } from "../theme";

export type AlertButtonStyle = "default" | "cancel" | "destructive";

export interface AlertButton {
  text: string;
  onPress?: () => void | Promise<void>;
  style?: AlertButtonStyle;
}

export type AlertVariant =
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "confirm";

export interface AlertOptions {
  cancelable?: boolean;
  variant?: AlertVariant;
}

interface AlertPayload {
  title: string;
  message?: string;
  buttons: AlertButton[];
  options: AlertOptions;
}

interface AlertContextValue {
  showAlert: (
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions,
  ) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

function inferVariant(
  title: string,
  buttons: AlertButton[],
  explicit?: AlertVariant,
): AlertVariant {
  if (explicit) return explicit;
  if (buttons.some((b) => b.style === "destructive")) return "danger";

  const lower = title.toLowerCase();
  if (
    lower.includes("delete") ||
    lower.includes("remove") ||
    lower.includes("failed") ||
    lower.includes("error") ||
    lower.includes("could not") ||
    lower.includes("not found") ||
    lower.includes("invalid") ||
    lower.includes("denied")
  ) {
    return "danger";
  }
  if (
    lower.includes("missing") ||
    lower.includes("check") ||
    lower.includes("short") ||
    lower.includes("required") ||
    lower.includes("warning")
  ) {
    return "warning";
  }
  if (
    lower.includes("added") ||
    lower.includes("updated") ||
    lower.includes("saved") ||
    lower.includes("sent") ||
    lower.includes("signed in") ||
    lower.includes("success") ||
    lower.includes("published") ||
    lower.includes("created") ||
    lower.includes("unlocked")
  ) {
    return "success";
  }
  if (buttons.length > 1 || title.trim().endsWith("?")) {
    return "confirm";
  }
  return "info";
}

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [current, setCurrent] = useState<AlertPayload | null>(null);
  const queueRef = useRef<AlertPayload[]>([]);

  const showNext = useCallback(() => {
    const next = queueRef.current.shift() || null;
    setCurrent(next);
  }, []);

  const showAlert = useCallback(
    (
      title: string,
      message?: string,
      buttons?: AlertButton[],
      options?: AlertOptions,
    ) => {
      const normalizedButtons: AlertButton[] =
        buttons && buttons.length > 0 ? buttons : [{ text: "OK" }];

      const payload: AlertPayload = {
        title,
        message,
        buttons: normalizedButtons,
        options: { cancelable: true, ...options },
      };

      setCurrent((prev) => {
        if (prev) {
          queueRef.current.push(payload);
          return prev;
        }
        return payload;
      });
    },
    [],
  );

  const hideAlert = useCallback(() => {
    setCurrent(null);
    setTimeout(showNext, 120);
  }, [showNext]);

  const handleButtonPress = (btn: AlertButton) => {
    setCurrent(null);
    setTimeout(() => {
      btn.onPress?.();
      showNext();
    }, 100);
  };

  const handleBackdropClose = () => {
    if (!current || current.options.cancelable === false) return;
    const cancelBtn = current.buttons.find((b) => b.style === "cancel");
    if (cancelBtn) {
      handleButtonPress(cancelBtn);
    } else if (current.buttons.length === 1) {
      handleButtonPress(current.buttons[0]);
    } else {
      hideAlert();
    }
  };

  const variant: AlertVariant = current
    ? inferVariant(current.title, current.buttons, current.options.variant)
    : "info";

  const badgeMeta = useMemo(() => {
    switch (variant) {
      case "success":
        return {
          icon: "checkmark-circle" as const,
          color: colors.success,
          bg: colors.successLight,
        };
      case "danger":
        return {
          icon: "alert-circle" as const,
          color: colors.danger,
          bg: colors.dangerLight,
        };
      case "warning":
        return {
          icon: "warning" as const,
          color: colors.warning,
          bg: colors.warningLight,
        };
      case "confirm":
        return {
          icon: "help-circle" as const,
          color: colors.accent,
          bg: colors.primaryLight,
        };
      default:
        return {
          icon: "information-circle" as const,
          color: colors.primary,
          bg: colors.primaryLight,
        };
    }
  }, [variant, colors]);

  // Order buttons so Cancel appears on the left in 2-button horizontal rows
  const orderedButtons = useMemo(() => {
    if (!current) return [];
    if (current.buttons.length !== 2) return current.buttons;
    const cancelIdx = current.buttons.findIndex((b) => b.style === "cancel");
    if (cancelIdx === 1) {
      return [current.buttons[1], current.buttons[0]];
    }
    return current.buttons;
  }, [current]);

  const isHorizontal = orderedButtons.length === 2;

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}

      <Modal
        visible={Boolean(current)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={handleBackdropClose}
      >
        <Pressable style={styles.overlay} onPress={handleBackdropClose}>
          <Pressable style={styles.card} onPress={() => {}}>
            <View
              style={[styles.iconCircle, { backgroundColor: badgeMeta.bg }]}
            >
              <Ionicons
                name={badgeMeta.icon}
                size={28}
                color={badgeMeta.color}
              />
            </View>

            <Text style={styles.title}>{current?.title}</Text>

            {Boolean(current?.message) && (
              <Text style={styles.message}>{current?.message}</Text>
            )}

            <View
              style={[
                styles.buttonGroup,
                isHorizontal ? styles.buttonRow : styles.buttonStack,
              ]}
            >
              {orderedButtons.map((btn, idx) => {
                const isCancel = btn.style === "cancel";
                const isDestructive = btn.style === "destructive";

                return (
                  <TouchableOpacity
                    key={`${btn.text}-${idx}`}
                    activeOpacity={0.85}
                    onPress={() => handleButtonPress(btn)}
                    style={[
                      styles.btn,
                      isHorizontal && styles.btnFlex,
                      isCancel
                        ? styles.btnCancel
                        : isDestructive
                          ? styles.btnDestructive
                          : styles.btnPrimary,
                    ]}
                  >
                    <Text
                      style={[
                        styles.btnText,
                        isCancel ? styles.btnCancelText : styles.btnSolidText,
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </AlertContext.Provider>
  );
}

export function useAlert(): AlertContextValue {
  const ctx = useContext(AlertContext);
  if (!ctx) {
    throw new Error("useAlert must be used inside an AlertProvider");
  }
  return ctx;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(15, 23, 42, 0.68)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 22,
    },
    card: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: 22,
      paddingTop: 22,
      paddingBottom: 20,
      alignItems: "center",
      elevation: 14,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.28,
      shadowRadius: 16,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    title: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
      letterSpacing: -0.2,
    },
    message: {
      fontSize: 14.5,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 21,
      marginTop: 8,
    },
    buttonGroup: {
      width: "100%",
      marginTop: 20,
      gap: spacing.sm,
    },
    buttonRow: {
      flexDirection: "row",
    },
    buttonStack: {
      flexDirection: "column",
    },
    btn: {
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    btnFlex: {
      flex: 1,
    },
    btnPrimary: {
      backgroundColor: colors.accent,
    },
    btnDestructive: {
      backgroundColor: colors.danger,
    },
    btnCancel: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    btnText: {
      fontSize: 14.5,
      fontWeight: "700",
      letterSpacing: 0.15,
    },
    btnSolidText: {
      color: "#ffffff",
    },
    btnCancelText: {
      color: colors.textSecondary,
    },
  });
