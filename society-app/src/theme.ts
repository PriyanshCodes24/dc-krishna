import { StyleSheet } from "react-native";

export const lightColors = {
  background: "#f3f4f6",
  card: "#ffffff",
  primary: "#1e3a8a",
  primaryLight: "#dbeafe",
  accent: "#2563eb",
  success: "#16a34a",
  successLight: "#dcfce7",
  warning: "#d97706",
  warningLight: "#fef3c7",
  danger: "#dc2626",
  dangerLight: "#fee2e2",
  text: "#111827",
  textSecondary: "#374151",
  muted: "#6b7280",
  border: "#d1d5db",
  inputBg: "#f9fafb",
};

export const darkColors: typeof lightColors = {
  background: "#0b1120",
  card: "#162032",
  primary: "#60a5fa",
  primaryLight: "#172554",
  accent: "#3b82f6",
  success: "#34d399",
  successLight: "#052e16",
  warning: "#fbbf24",
  warningLight: "#451a03",
  danger: "#f87171",
  dangerLight: "#450a0a",
  text: "#f8fafc",
  textSecondary: "#cbd5e1",
  muted: "#94a3b8",
  border: "#293548",
  inputBg: "#0f172a",
};

// Default export kept for backward compatibility with existing static StyleSheets
export const colors = lightColors;

export type ThemeColors = typeof lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  full: 999,
};

export const createSharedStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screenContainer: {
      flex: 1,
      backgroundColor: c.background,
      paddingHorizontal: spacing.md,
    },
    card: {
      backgroundColor: c.card,
      padding: spacing.md,
      borderRadius: radius.lg,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: c.border,
    },
    primaryBtn: {
      backgroundColor: c.primary,
      paddingVertical: 12,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryBtnText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 15,
    },
  });

export const sharedStyles = createSharedStyles(lightColors);

export const typography = {
  screenTitle: {
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.35,
    lineHeight: 28,
  },
  screenSubtitle: {
    fontSize: 12.5,
    fontWeight: "500" as const,
    lineHeight: 17,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
    letterSpacing: -0.2,
  },
  modalSubtitle: {
    fontSize: 12,
    fontWeight: "500" as const,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "800" as const,
    letterSpacing: 0.7,
    textTransform: "uppercase" as const,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: "700" as const,
    letterSpacing: -0.15,
    lineHeight: 22,
  },
  body: {
    fontSize: 14,
    fontWeight: "400" as const,
    lineHeight: 21,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600" as const,
    lineHeight: 17,
  },
  badge: {
    fontSize: 11.5,
    fontWeight: "700" as const,
    letterSpacing: 0.2,
  },
  button: {
    fontSize: 13.5,
    fontWeight: "700" as const,
    letterSpacing: 0.15,
  },
};