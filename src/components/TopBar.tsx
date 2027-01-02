import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts, minTap, radius } from '@/theme/tokens';

/** Back (or close) on the left, a short title in the middle. */
export function TopBar({ title, close, onBack }: { title?: string; close?: boolean; onBack?: () => void }) {
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={styles.bar}>
      <Pressable onPress={back} style={styles.icon} accessibilityRole="button" accessibilityLabel={close ? 'Close' : 'Back'}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d={close ? 'M6 6l12 12M18 6L6 18' : 'M15 5l-7 7 7 7'} />
        </Svg>
      </Pressable>
      <Text style={styles.title} numberOfLines={2} accessibilityRole={title ? 'header' : undefined}>
        {title}
      </Text>
      <View style={styles.icon} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, gap: 8 },
  icon: {
    width: minTap,
    height: minTap,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
});
