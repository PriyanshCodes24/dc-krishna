import { View, type ViewProps } from "react-native";
import { ThemeColors } from "../theme";
import { useTheme } from "../context/ThemeContext";

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: keyof ThemeColors;
};

export function ThemedView({
  style,
  lightColor,
  darkColor,
  type,
  ...otherProps
}: ThemedViewProps) {
  const { isDark, colors } = useTheme();

  const backgroundColor =
    (isDark ? darkColor : lightColor) ?? colors[type ?? "background"];

  return <View style={[{ backgroundColor }, style]} {...otherProps} />;
}