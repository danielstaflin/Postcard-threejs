import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { EnvelopePattern } from '@/components/EnvelopePreview';
import { Strokes } from '@/components/hand/HandCard';
import type { ImageRef, Outside } from '@/data/types';
import { ADDRESS, addressWords, aroundRing, envelopePen, POSTMARK, POSTMARK_WAVES, postmarkDate, STAMP } from '@/hand/layout';
import { ENVELOPE_H } from '@/hand/model';
import { envelopes, type LetterLook } from '@/theme/letterLook';

const RING = 'InstrumentSans_600SemiBold';
const PERFORATION = [8, 9].flatMap((n, side) =>
  Array.from({ length: n }, (_, i) => (i + 0.5) / n).flatMap((t) =>
    [0, 1].map((far) => (side ? [1 + far * (STAMP.w - 2), 1 + t * (STAMP.h - 2)] : [1 + t * (STAMP.w - 2), 1 + far * (STAMP.h - 2)])),
  ),
);

/**
 * The front of an envelope, `width` points wide: stamp, postmark, and the
 * address or whatever was written there. Same numbers as paintAddress in src/hand/paint.ts.
 */
export function EnvelopeFront({ look, to, sentAt, outside, stamp, width, children }: {
  look: LetterLook;
  to: string;
  sentAt: string | number;
  outside?: Outside;
  /** For a card without a stamp of its own: its front photo. */
  stamp?: ImageRef;
  width: number;
  children?: React.ReactNode;
}) {
  const u = width / 100;
  const env = envelopes[look.envelope];
  const pen = envelopePen(look);
  const o: Outside = outside ?? { addr: [], ps: [] };
  const pic = o.stamp ?? stamp;
  const [day, year] = postmarkDate(sentAt);
  const ring = (text: string, size: number, spacing: number, radius: number, inside: boolean) =>
    aroundRing(text, size, spacing, radius, inside).map((l, i) => (
      <SvgText key={`${inside}${i}`} transform={`translate(${l.x} ${l.y}) rotate(${l.r})`} fontSize={size} fontFamily={RING} fill={pen} textAnchor="middle">
        {l.c}
      </SvgText>
    ));
  const id = `front-${look.envelope}-${look.pattern ?? 'plain'}`;
  return (
    <View
      style={[styles.env, { width, height: ENVELOPE_H * u, backgroundColor: env.base, borderRadius: 1.4 * u }]}
      accessible={!children}
      accessibilityRole={children ? undefined : 'image'}
      accessibilityLabel={`Envelope to ${to || 'them'}${o.openWhen ? `, open ${o.openWhen}` : ''}${o.place ? `, postmarked ${o.place}` : ''}`}>
      <View style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: 1.4 * u }]}>
        <Svg width={width} height={ENVELOPE_H * u}>
          <Defs>
            <EnvelopePattern id={id} pattern={look.pattern ?? 'plain'} color={env.onColor} />
          </Defs>
          {(look.pattern ?? 'plain') !== 'plain' && <Rect width={width} height={ENVELOPE_H * u} fill={`url(#${id})`} />}
        </Svg>
      </View>
      <View style={{ position: 'absolute', left: STAMP.x * u, top: STAMP.y * u, width: STAMP.w * u, height: STAMP.h * u, transform: [{ rotate: `${STAMP.r}deg` }] }}>
        <Svg width={STAMP.w * u} height={STAMP.h * u} viewBox={`0 0 ${STAMP.w} ${STAMP.h}`}>
          <Rect x={1} y={1} width={STAMP.w - 2} height={STAMP.h - 2} fill="#FFFDF8" />
          {PERFORATION.map(([x, y], i) => (
            <Circle key={i} cx={x} cy={y} r={0.72} fill="#FFFDF8" />
          ))}
        </Svg>
        {pic && <Image source={{ uri: pic.uri }} contentFit="cover" style={{ position: 'absolute', left: 2.2 * u, top: 2.2 * u, width: (STAMP.w - 4.4) * u, height: (STAMP.h - 4.4) * u }} />}
      </View>
      <View style={{ position: 'absolute', left: POSTMARK.x * u, top: POSTMARK.y * u, opacity: 0.8, transform: [{ rotate: `${POSTMARK.r}deg` }] }}>
        <Svg width={POSTMARK.w * u} height={POSTMARK.h * u} viewBox="0 0 220 100">
          <G stroke={pen} strokeWidth={2.2} fill="none">
            <Circle cx={50} cy={50} r={46} />
            <Circle cx={50} cy={50} r={31} />
            {POSTMARK_WAVES.map((d) => (
              <Path key={d} d={d} />
            ))}
          </G>
          {ring((o.place ?? '').toUpperCase(), 11, 1.5, 35, false)}
          {ring(o.weather ?? '', 9.5, 0.2, 42.5, true)}
          <SvgText x={50} y={48} fontSize={14} fontFamily={RING} fill={pen} textAnchor="middle">{day}</SvgText>
          <SvgText x={50} y={63} fontSize={14} fontFamily={RING} fill={pen} textAnchor="middle">{year}</SvgText>
        </Svg>
      </View>
      <View style={styles.over} pointerEvents="none">
        <Svg width={width} height={ENVELOPE_H * u} viewBox={`0 0 100 ${ENVELOPE_H}`}>
          {addressWords(to, o).map((w) => (
            <SvgText key={w.t} x={ADDRESS.x} y={w.y} fontSize={w.size} fontFamily={ADDRESS.font} fill={pen}>
              {w.t}
            </SvgText>
          ))}
        </Svg>
      </View>
      <Strokes lines={o.addr} look={look} u={u} hex={pen} box={[0, 0, 100, ENVELOPE_H]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  env: { shadowColor: '#3A2814', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  clip: { overflow: 'hidden' },
  over: { position: 'absolute', left: 0, top: 0 },
});
