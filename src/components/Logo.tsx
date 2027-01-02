import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/theme/tokens';
import { Pigeon } from './Pigeon';

/** Pigeon + "postling" in Bagel Fat One, on one line. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <View style={styles.row} accessible role="heading" aria-label="Postling">
      <Pigeon size={size * 1.5} />
      <Text style={[styles.word, { fontSize: size, lineHeight: size * 1.15 }]} allowFontScaling={false} aria-hidden>
        postling
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { fontFamily: fonts.wordmark, color: colors.ink },
});
