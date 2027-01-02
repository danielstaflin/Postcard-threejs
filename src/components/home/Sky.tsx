import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Pigeon } from '@/components/Pigeon';
import { arrivalWords, journeyProgress, type BoxEntry } from '@/data';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, minTap } from '@/theme/tokens';

const HOUR = 3_600_000;

/** The top of home: the land your next card is flying over, with the dove as far along as it really is. */
export function Sky({ next, onPress, onAbout }: { next?: BoxEntry; onPress: () => void; onAbout: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!next) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [next]);

  const left = next ? Date.parse(next.arrivesAt) - now : 0;
  const soon = left < HOUR;
  const height = insets.top + 300 + Math.max(0, fontScale - 1) * 90;
  const at = next ? journeyProgress(next.sentAt, next.arrivesAt, new Date(now)) : 0;
  return (
    <View style={[styles.sky, { height }]}>
      <View style={styles.land}>
        <Svg width="100%" height={230} viewBox="0 0 390 230" preserveAspectRatio="none">
          <Path d="M0 70Q70 20 150 58T300 40T390 62V230H0Z" fill="#C69A4E" />
          <Path d="M0 120Q90 70 190 112T390 88V230H0Z" fill="#9C9148" />
          <Path d="M0 178Q120 130 230 168T390 148V230H0Z" fill="#7B863F" />
          <Path d="M34 150v-30l20-17 20 17v30z" fill="#F3EEE6" />
          <Path d="M29 122l25-21 25 21z" fill="#7A4A2A" />
          <Path d="M310 138v-30l20-17 20 17v30z" fill="#F3EEE6" />
          <Path d="M305 110l25-21 25 21z" fill="#B5532F" />
          <Rect x={324} y={114} width={12} height={12} fill="#E0A526" />
        </Svg>
      </View>
      {next && (
        // From the one roof to the other, over the hills.
        <View style={[styles.dove, { left: 6 + at * (width - 116), bottom: 112 + Math.sin(at * Math.PI) * 26 }]} pointerEvents="none">
          <Pigeon size={92} body="#FFFDF8" envelope={envelopes[next.look.envelope].base} />
        </View>
      )}
      <Pressable
        onPress={onPress}
        disabled={!next}
        style={[styles.words, { paddingTop: insets.top + 14 }]}
        accessibilityRole={next ? 'button' : undefined}
        accessibilityHint={next ? 'Shows where it is' : undefined}>
        <Text style={styles.h1}>{!next ? 'Nothing else lands today' : soon ? `${next.senderName}’s card is almost here` : `${next.senderName}’s card is on its way`}</Text>
        <Text style={styles.when}>{!next ? 'A quiet sky is fine too.' : soon ? countdown(left) : `Lands ${arrivalWords(next.arrivesAt, new Date(now))}`}</Text>
      </Pressable>
      <Pressable onPress={onAbout} style={[styles.about, { top: insets.top + 4 }]} accessibilityRole="button">
        <Text style={styles.aboutText}>About</Text>
      </Pressable>
    </View>
  );
}

function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s === 0 ? 'Landing now' : s < 60 ? `Lands in ${s} seconds` : `Lands in ${Math.floor(s / 60)} min ${s % 60} s`;
}

const styles = StyleSheet.create({
  sky: { backgroundColor: '#E9B07C', overflow: 'hidden' },
  land: { position: 'absolute', left: 0, right: 0, bottom: -52 },
  words: { flex: 1, paddingLeft: 24, paddingRight: 92 },
  h1: { fontFamily: fonts.serif, fontSize: 33, lineHeight: 39, color: colors.ink },
  when: { fontFamily: fonts.uiMedium, fontSize: 18, color: colors.ink, marginTop: 8, fontVariant: ['tabular-nums'] },
  about: { position: 'absolute', right: 14, minHeight: minTap, paddingHorizontal: 10, justifyContent: 'center' },
  aboutText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  dove: { position: 'absolute' },
});
