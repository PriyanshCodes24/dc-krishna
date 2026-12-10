import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  lightColors,
  darkColors,
  ThemeColors,
  createSharedStyles,
} from "../theme";

const THEME_STORAGE_KEY = "@dc_krishna_theme";

interface ThemeContextType {
  isDark: boolean;
  colors: ThemeColors;
  sharedStyles: ReturnType<typeof createSharedStyles>;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: false,
  colors: lightColors,
  sharedStyles: createSharedStyles(lightColors),
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "dark") setIsDark(true);
      })
      .catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      AsyncStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light").catch(
        () => {},
      );
      return next;
    });
  }, []);

  const activeColors = isDark ? darkColors : lightColors;
  const activeSharedStyles = useMemo(
    () => createSharedStyles(activeColors),
    [activeColors],
  );

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        colors: activeColors,
        sharedStyles: activeSharedStyles,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);