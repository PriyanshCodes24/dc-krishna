import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

const TRACK_WIDTH = 54;
const TRACK_HEIGHT = 28;
const TRACK_PAD = 3;
const THUMB_SIZE = TRACK_HEIGHT - TRACK_PAD * 2; // 22px
const TRAVEL_X = TRACK_WIDTH - TRACK_PAD * 2 - THUMB_SIZE; // 26px

const THUMB_SPRING = {
  damping: 16,
  stiffness: 260,
  mass: 0.85,
};

export const ThemeSwitch: React.FC = () => {
  const { isDark, colors, toggleTheme } = useTheme();

  // 0 = Light mode (left, Sun), 1 = Dark mode (right, Moon)
  const progress = useSharedValue(isDark ? 1 : 0);
  const pressScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring(isDark ? 1 : 0, THUMB_SPRING);
    haloOpacity.value = withTiming(0.28, { duration: 140 }, () => {
      haloOpacity.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.quad),
      });
    });
  }, [isDark, progress, haloOpacity]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["#e0ecff", "#1e293b"],
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      ["#bfdbfe", "#475569"],
    ),
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [0, TRAVEL_X]) },
      { scale: interpolate(haloOpacity.value, [0, 0.28], [1, 1.35]) },
    ],
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["#f59e0b", "#60a5fa"],
    ),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [0, TRAVEL_X]) },
      { scale: pressScale.value },
    ],
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["#ffffff", "#3b82f6"],
    ),
  }));

  const sunStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.45, 1], [1, 0.1, 0]),
    transform: [
      { rotate: `${interpolate(progress.value, [0, 1], [0, 75])}deg` },
      { scale: interpolate(progress.value, [0, 0.5, 1], [1, 0.7, 0.5]) },
    ],
  }));

  const moonStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.55, 1], [0, 0.1, 1]),
    transform: [
      { rotate: `${interpolate(progress.value, [0, 1], [-75, 0])}deg` },
      { scale: interpolate(progress.value, [0, 0.5, 1], [0.5, 0.7, 1]) },
    ],
  }));

  return (
    <Pressable
      onPress={toggleTheme}
      onPressIn={() => {
        pressScale.value = withSpring(0.86, { damping: 14, stiffness: 360 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 280 });
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
      style={styles.hitArea}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        {/* Subtle track side indicators */}
        <View style={styles.hintRow} pointerEvents="none">
          <Ionicons
            name="sunny"
            size={11}
            color="#d97706"
            style={{ opacity: isDark ? 0.45 : 0 }}
          />
          <Ionicons
            name="moon"
            size={11}
            color={colors.textSecondary}
            style={{ opacity: isDark ? 0 : 0.45 }}
          />
        </View>

        {/* Soft glow pulse behind thumb during transition */}
        <Animated.View
          pointerEvents="none"
          style={[styles.halo, haloStyle]}
        />

        {/* Sliding thumb with Sun / Moon */}
        <Animated.View style={[styles.thumb, thumbStyle]}>
          <Animated.View style={[styles.iconCenter, sunStyle]}>
            <Ionicons name="sunny" size={13} color="#d97706" />
          </Animated.View>
          <Animated.View style={[styles.iconCenter, moonStyle]}>
            <Ionicons name="moon" size={12.5} color="#ffffff" />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  hitArea: {
    justifyContent: "center",
    alignItems: "center",
    marginRight: 4,
  },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    padding: TRACK_PAD,
    borderWidth: 1,
    justifyContent: "center",
    overflow: "visible",
  },
  hintRow: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 7,
  },
  halo: {
    position: "absolute",
    left: TRACK_PAD,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2.5,
  },
  iconCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});