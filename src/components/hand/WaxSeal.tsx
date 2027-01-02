import Svg, { Circle, Path } from 'react-native-svg';

import { SealMark } from '@/components/EnvelopePreview';
import type { Wax } from '@/hand/model';
import { seals, type LetterLook } from '@/theme/letterLook';

const BLOB = 'M50 6C68 5 86 17 90 34C97 50 92 70 77 82C62 96 38 96 24 84C8 72 3 50 11 33C17 15 33 6 50 6Z';

/** A wax seal seen from above: on envelopes, and over every voice. */
export function WaxSeal({ wax, size }: { wax: Wax; size: number }) {
  const s = seals[wax.seal as keyof typeof seals] ?? seals.ochre;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={BLOB} fill={s.shade} />
      <Circle cx={50} cy={49} r={36} fill={s.wax} />
      <Circle cx={50} cy={49} r={28} fill="none" stroke={s.shade} strokeWidth={2} opacity={0.5} />
      <SealMark mark={wax.mark as LetterLook['sealMark']} color={s.mark} initial={wax.initial} cx={50} cy={49} size={1.62} />
    </Svg>
  );
}
