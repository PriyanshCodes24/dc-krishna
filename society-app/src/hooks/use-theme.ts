import { useTheme as useAppTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme";

export function useTheme(): ThemeColors {
  const { colors } = useAppTheme();
  return colors;
}