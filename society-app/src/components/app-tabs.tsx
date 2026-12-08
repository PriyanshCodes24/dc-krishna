import { NativeTabs } from "expo-router/native-tabs";
import { useTheme } from "../context/ThemeContext";

export default function AppTabs() {
  const { isDark, colors } = useTheme();

  return (
    <NativeTabs
      key={isDark ? "dark" : "light"}
      backgroundColor={colors.card}
      indicatorColor={colors.primaryLight}
      labelStyle={{ selected: { color: colors.accent } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Plots</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("../assets/images/icon.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="contacts">
        <NativeTabs.Trigger.Label>Contacts</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("../assets/images/icon.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}