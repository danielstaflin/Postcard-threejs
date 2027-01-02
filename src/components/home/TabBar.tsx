import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';

export type Tab = 'letters' | 'kept';
const icons = {
  letters: 'M4 6h16v12H4zM4 7l8 6 8-6',
  write: 'M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM13.5 7l3.5 3.5',
  kept: 'M3 20h18M3 11.5h18M6 11.5V5h5v6.5M14 11.5V7h4v4.5M6 20v-5h7v5',
};

const Icon = ({ d, color, size = 26 }: { d: string; color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <Path d={d} />
  </Svg>
);

/** Letters, Write a card, Keepsakes: floating over the bottom of home. */
export function TabBar({ tab, waiting, onTab, onWrite }: { tab: Tab; waiting: number; onTab: (t: Tab) => void; onWrite: () => void }) {
  const insets = useSafeAreaInsets();
  const item = (t: Tab, label: string) => (
    <Pressable onPress={() => onTab(t)} style={styles.item} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} accessibilityLabel={t === 'letters' && waiting ? `${label}, ${waiting} waiting` : label}>
      <View>
        <Icon d={icons[t]} color={tab === t ? colors.ink : colors.mute} />
        {t === 'letters' && waiting > 0 && <Text style={styles.badge} maxFontSizeMultiplier={1}>{waiting}</Text>}
      </View>
      <Text style={[styles.label, tab === t && styles.on]} maxFontSizeMultiplier={1.3} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={[styles.bar, { bottom: Math.max(14, insets.bottom) }]} accessibilityRole="tablist">
      {item('letters', 'Letters')}
      <Pressable onPress={onWrite} style={({ pressed }) => [styles.write, pressed && { backgroundColor: '#9A4526' }]} accessibilityRole="button">
        <Icon d={icons.write} color={colors.rustInk} size={21} />
        <Text style={styles.writeText} maxFontSizeMultiplier={1.3} numberOfLines={1}>Write a card</Text>
      </Pressable>
      {item('kept', 'Keepsakes')}
    </View>
  );
}

/** What a page leaves free at its end, so the bar doesn't cover it. */
export const TAB_ROOM = 120;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    minHeight: 68,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 34,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: '#2A2623',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  item: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.mute },
  on: { fontFamily: fonts.uiBold, color: colors.ink },
  badge: { position: 'absolute', right: -11, top: -5, minWidth: 19, height: 19, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.rust, color: colors.rustInk, fontFamily: fonts.uiBold, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  write: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingHorizontal: 20, borderRadius: 28, backgroundColor: colors.rust },
  writeText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.rustInk },
});
