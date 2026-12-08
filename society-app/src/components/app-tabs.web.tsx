import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from "expo-router/ui";
import { Pressable, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemedText } from "./themed-text";
import { ThemedView } from "./themed-view";
import { radius, spacing } from "../theme";

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: "100%" }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Plots</TabButton>
          </TabTrigger>
          <TabTrigger name="contacts" href="/contacts" asChild>
            <TabButton>Contacts</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  isFocused,
  style,
  ...props
}: TabTriggerSlotProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      {...(props as any)}
      style={({ pressed }) => [style as any, pressed && styles.pressed]}
    >
      <ThemedView
        type={isFocused ? "primaryLight" : "inputBg"}
        style={[
          styles.tabButtonView,
          isFocused && { borderColor: colors.accent, borderWidth: 1 },
        ]}
      >
        <ThemedText
          type="small"
          themeColor={isFocused ? "primary" : "textSecondary"}
        >
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const { colors } = useTheme();

  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView
        type="card"
        style={[styles.innerContainer, { borderColor: colors.border }]}
      >
        <ThemedText type="smallBold" style={styles.brandText}>
          DC Krishna
        </ThemedText>

        {props.children}

        <View style={styles.badgeWrap}>
          <Ionicons name="home-outline" size={14} color={colors.muted} />
        </View>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: "absolute",
    width: "100%",
    padding: spacing.md,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  innerContainer: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    flexGrow: 1,
    gap: spacing.sm,
    maxWidth: 480,
  },
  brandText: {
    marginRight: "auto",
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  badgeWrap: {
    justifyContent: "center",
    alignItems: "center",
    marginLeft: spacing.xs,
  },
});