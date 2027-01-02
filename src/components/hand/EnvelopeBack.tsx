import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { EnvelopePattern } from '@/components/EnvelopePreview';
import { WaxSeal } from '@/components/hand/WaxSeal';
import { waxOf } from '@/hand/wax';
import { envelopes, type LetterLook } from '@/theme/letterLook';

/** A closed envelope with its seal, small: how a card looks in a list before it's opened. */
export function EnvelopeBack({ look, from, width }: { look: LetterLook; from: string; width: number }) {
  const e = envelopes[look.envelope];
  const pattern = look.pattern ?? 'plain';
  const id = `back-${look.envelope}-${pattern}`;
  const height = width * 0.66;
  return (
    <View style={{ width, height }} aria-hidden>
      <Svg width={width} height={height} viewBox="0 0 120 79.2">
        <Defs>
          <ClipPath id={`${id}-c`}>
            <Rect width={120} height={79.2} rx={3} />
          </ClipPath>
          <EnvelopePattern id={id} pattern={pattern} color={e.onColor} />
        </Defs>
        <Rect width={120} height={79.2} rx={3} fill={e.base} />
        {pattern !== 'plain' && <Rect width={120} height={79.2} fill={`url(#${id})`} clipPath={`url(#${id}-c)`} />}
        <Path d="M1 78L50 38M119 78L70 38" stroke={e.dark} strokeWidth={1.4} />
        <Path d="M1 2L56 45Q60 48 64 45L119 2Z" fill={e.light} stroke={e.dark} strokeWidth={1} strokeLinejoin="round" />
      </Svg>
      <View style={[styles.seal, { left: width * 0.37, top: height * 0.38 }]}>
        <WaxSeal wax={waxOf({}, look, from)} size={width * 0.26} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ seal: { position: 'absolute' } });
