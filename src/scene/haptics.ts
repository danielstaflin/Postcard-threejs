import * as Haptics from 'expo-haptics';

/**
 * The scene asks for vibration patterns in milliseconds (navigator.vibrate
 * style). iOS has no vibrate API in web views, so the app plays the nearest
 * native haptic instead.
 */
export function playHaptic(p: number | number[]) {
  const ms = Array.isArray(p) ? Math.max(0, ...p.filter((_, i) => i % 2 === 0)) : p;
  const style =
    ms >= 40 ? Haptics.ImpactFeedbackStyle.Heavy : ms >= 15 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}
