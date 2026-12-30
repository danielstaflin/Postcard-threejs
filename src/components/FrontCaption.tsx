import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { fonts } from '@/theme/tokens';

/** "From Daniel to Mor" across the bottom of the front photo, like the address line on a postcard. */
export function FrontCaption({ from, to }: { from: string; to: string }) {
  const f = from.trim();
  const t = to.trim();
  if (!f && !t) return null;
  return (
    <View style={styles.wrap} pointerEvents="none" accessibilityLabel={`From ${f || 'you'} to ${t || 'them'}`}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fc" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#140A05" stopOpacity="0" />
            <Stop offset="1" stopColor="#140A05" stopOpacity="0.78" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fc)" />
      </Svg>
      <Text style={styles.line} maxFontSizeMultiplier={1.5} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {f ? <Text style={styles.label}>FROM </Text> : null}
        {f ? <Text style={styles.name}>{f}</Text> : null}
        {f && t ? '   ' : ''}
        {t ? <Text style={styles.label}>TO </Text> : null}
        {t ? <Text style={styles.name}>{t}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 110, justifyContent: 'flex-end', paddingHorizontal: 18, paddingBottom: 16 },
  line: { color: '#FBF1E2' },
  label: { fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1.2, color: '#FBF1E2' },
  name: { fontFamily: fonts.serif, fontSize: 24, color: '#FBF1E2' },
});
