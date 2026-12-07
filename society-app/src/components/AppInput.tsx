import React from "react";
import { TextInput, TextInputProps, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { radius, spacing } from "../theme";

export type AppInputRef = React.ComponentRef<typeof TextInput>;

export const AppInput = React.forwardRef<AppInputRef, TextInputProps>(
  ({ style, ...props }, ref) => {
    const { colors } = useTheme();

    return (
      <TextInput
        ref={ref}
        placeholderTextColor={colors.muted}
        {...props}
        style={[
          styles.input,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.border,
            color: colors.text,
          },
          style,
        ]}
      />
    );
  },
);

AppInput.displayName = "AppInput";

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: spacing.md,
  },
});
