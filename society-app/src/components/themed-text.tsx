import { Platform, StyleSheet, Text, type TextProps } from "react-native";
import { ThemeColors } from "../theme";
import { useTheme } from "../context/ThemeContext";

export type ThemedTextProps = TextProps & {
  type?:
    | "default"
    | "title"
    | "small"
    | "smallBold"
    | "subtitle"
    | "link"
    | "linkPrimary"
    | "code";
  themeColor?: keyof ThemeColors;
};

export function ThemedText({
  style,
  type = "default",
  themeColor,
  ...rest
}: ThemedTextProps) {
  const { colors } = useTheme();

  return (
    <Text
      style={[
        { color: colors[themeColor ?? "text"] },
        styles[type],
        type === "linkPrimary" && { color: colors.primary },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
  },
  link: {
    lineHeight: 24,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 24,
    fontSize: 14,
    fontWeight: "600",
  },
  code: {
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }),
    fontWeight: Platform.select({ android: "700" }) ?? "500",
    fontSize: 12,
  },
});