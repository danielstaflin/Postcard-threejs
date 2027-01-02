import { Image } from 'expo-image';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { PaperPrint } from '@/components/hand/PaperPrint';
import { WaxSeal } from '@/components/hand/WaxSeal';
import type { CardItem, Hand } from '@/data/types';
import { around, CROSS_OUT, crossBox, heightOf, inkHex, layoutWords, lineHex, PEN_WIDTH, PHOTO_EDGE, TAPE, VOICE, waveBars } from '@/hand/layout';
import { CARD_H, inOrder, type Line } from '@/hand/model';
import { waxOf } from '@/hand/wax';
import { papers, type LetterLook } from '@/theme/letterLook';

/**
 * The back of a handmade card, `width` points wide. src/hand/paint.ts draws
 * the same on a canvas for the 3D table and the browser: change both together.
 */
type Props = {
  hand: Hand;
  look: LetterLook;
  /** Whose initial is on the seals. */
  from: string;
  width: number;
  /** While it's being made: what VoiceOver can do with each thing on the card. */
  edit?: { onAction: (item: CardItem, action: string) => void; selected: CardItem | null };
  /** The voice being listened to, and how far it has come, from 0 to 1. */
  playing?: { item: CardItem; at: number } | null;
  children?: React.ReactNode;
};

const names: Record<CardItem['kind'], string> = {
  photo: 'Photo',
  drawing: 'Drawing',
  video: 'Video',
  words: 'Words',
  writing: 'Handwriting',
  voice: 'Voice',
  sign: 'Signature',
};
const nameOf = (i: CardItem) => (i.kind === 'words' ? i.text : i.kind === 'sign' && i.by ? `Signed by ${i.by}` : names[i.kind]);

const moves = [
  { name: 'activate', label: 'Select' },
  { name: 'up', label: 'Move up' },
  { name: 'down', label: 'Move down' },
  { name: 'left', label: 'Move left' },
  { name: 'right', label: 'Move right' },
  { name: 'remove', label: 'Remove' },
];

export function HandCard({ hand, look, from, width, edit, playing, children }: Props) {
  const u = width / 100;
  return (
    <View style={[styles.lift, { width, height: hand.h * u }]}>
      <View style={[styles.paper, { backgroundColor: papers[look.paper].color }]}>
        <PaperPrint look={look} width={width} height={hand.h * u} />
        {hand.h > CARD_H && <View style={[styles.fold, { top: CARD_H * u }]} />}
        {inOrder(hand.items).map((i, n) => (
          <Laid
            key={`${i.kind}-${i.z}-${n}`}
            item={i}
            look={look}
            from={from}
            u={u}
            at={playing?.item === i ? playing.at : 0}
            selected={edit?.selected === i}
            onAction={edit && !i.lock ? (a) => edit.onAction(i, a) : undefined}
          />
        ))}
        <Strokes lines={hand.ink} look={look} u={u} box={[0, 0, 100, hand.h]} />
      </View>
      {children}
    </View>
  );
}

/** One thing on the card, where it lies. */
function Laid({ item: i, look, from, u, at, selected, onAction }: { item: CardItem; look: LetterLook; from: string; u: number; at: number; selected: boolean; onAction?: (action: string) => void }) {
  const h = heightOf(i);
  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={nameOf(i)}
      accessibilityRole={i.kind === 'photo' || i.kind === 'drawing' || i.kind === 'writing' || i.kind === 'sign' ? 'image' : undefined}
      accessibilityState={onAction ? { selected } : undefined}
      accessibilityActions={onAction ? moves : undefined}
      onAccessibilityAction={onAction && ((e: AccessibilityActionEvent) => onAction(e.nativeEvent.actionName))}
      style={{ position: 'absolute', left: i.x * u, top: i.y * u, width: i.w * u, height: h * u, transform: [{ rotate: `${i.r}deg` }] }}>
      <Thing item={i} look={look} from={from} u={u} h={h} at={at} />
      {!!i.ink?.length && <Strokes lines={i.ink} look={look} u={(u * i.w) / i.w0} />}
    </View>
  );
}

function Thing({ item: i, look, from, u, h, at }: { item: CardItem; look: LetterLook; from: string; u: number; h: number; at: number }) {
  const ink = ('hex' in i && i.hex) || inkHex(look);
  const e = PHOTO_EDGE * u;
  switch (i.kind) {
    case 'photo':
    case 'video': {
      const pic = i.kind === 'video' ? i.video.poster : i.image;
      const r = Math.min(7.5, i.w * 0.13) * u;
      return (
        <View style={[styles.print, { padding: e, shadowRadius: 0.8 * u, shadowOffset: { width: 0, height: 0.5 * u } }]}>
          <Image source={{ uri: pic.uri }} style={styles.fill} contentFit="cover" />
          {i.kind === 'video' && (
            <View style={[styles.play, { left: (i.w * u) / 2 - r, top: (h * u) / 2 - r, width: r * 2, height: r * 2, borderRadius: r }]}>
              <Svg width={r} height={r} viewBox="0 0 10 10">
                <Path d="M2.5 1L9 5L2.5 9Z" fill="#2A2623" />
              </Svg>
            </View>
          )}
          <View style={[styles.tape, { width: TAPE.w * u, height: TAPE.h * u, left: ((i.w - TAPE.w) / 2) * u, top: -TAPE.up * u }]} />
        </View>
      );
    }
    case 'drawing':
      return <Image source={{ uri: i.image.uri }} style={styles.fill} contentFit="contain" />;
    case 'writing':
      return <Image source={{ uri: i.image.uri }} tintColor={ink} style={styles.fill} contentFit="contain" />;
    case 'words': {
      const l = layoutWords(i.text, i.type, i.size, i.w);
      return (
        <Svg width={i.w * u} height={h * u}>
          {l.words.map((w, n) => (
            <SvgText key={n} x={w.x * u} y={w.y * u} fontSize={l.fs * u} fontFamily={l.font} fill={ink}>
              {w.t}
            </SvgText>
          ))}
          {l.words
            .filter((w) => i.crossed.includes(w.n))
            .map((w, n) => {
              const b = crossBox(w, l.fs);
              return (
                <G key={`x${n}`} transform={`translate(${b.x * u} ${b.y * u}) scale(${(b.w * u) / 100} ${(b.h * u) / 30})`}>
                  <Path d={CROSS_OUT} stroke={ink} strokeWidth={3.2} strokeLinecap="round" fill="none" />
                </G>
              );
            })}
        </Svg>
      );
    }
    case 'voice': {
      const k = (i.w / VOICE.w) * u;
      const bars = waveBars(i.wave);
      const start = VOICE.seal + VOICE.gap;
      const step = (VOICE.w - start) / bars.length;
      return (
        <View style={{ flexDirection: 'row' }}>
          <WaxSeal wax={waxOf(i, look, from)} size={VOICE.seal * k} />
          <Svg width={(VOICE.w - VOICE.seal) * k} height={VOICE.seal * k}>
            {bars.map((b, n) => (
              <Rect
                key={n}
                x={(VOICE.gap + n * step) * k}
                y={(VOICE.seal / 2 - b * 4.5) * k}
                width={step * 0.5 * k}
                height={b * 9 * k}
                rx={step * 0.25 * k}
                fill={ink}
                opacity={n / bars.length < at ? 1 : 0.34}
              />
            ))}
          </Svg>
        </View>
      );
    }
    case 'sign': {
      const [bx, by, bw] = i.box;
      const k = (i.w * u) / bw;
      return <Strokes lines={i.paths.map((d) => ({ c: 0, d, hex: ink }))} look={look} u={k} width={bw / 52} from={[bx, by]} />;
    }
  }
}

/**
 * Pen lines. Each set is drawn on a surface just big enough for it, because a
 * line that starts on a photo may run off it. `from` is the corner that lies at 0, 0.
 */
export function Strokes({ lines, look, u, width = PEN_WIDTH, hex, box, from = [0, 0] }: { lines: Line[]; look: Pick<LetterLook, 'paper'>; u: number; width?: number; hex?: string; box?: number[]; from?: number[] }) {
  if (!lines.length) return null;
  const bs = box ? [box] : lines.map((l) => around(l.d));
  const x = Math.min(...bs.map((b) => b[0])) - (box ? 0 : 3);
  const y = Math.min(...bs.map((b) => b[1])) - (box ? 0 : 3);
  const w = Math.max(...bs.map((b) => b[0] + b[2])) - x + (box ? 0 : 3);
  const h = Math.max(...bs.map((b) => b[1] + b[3])) - y + (box ? 0 : 3);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (x - from[0]) * u, top: (y - from[1]) * u }} aria-hidden>
      <Svg width={w * u} height={h * u} viewBox={`${x} ${y} ${w} ${h}`}>
        {lines.map((l, n) => (
          <Path key={n} d={l.d} stroke={hex ?? lineHex(l, look)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}

/** The finger's line while it's still being drawn. */
export function LiveLine({ d, hex, u, width = PEN_WIDTH, w, h }: { d: string; hex: string; u: number; width?: number; w: number; h: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <Svg width={w * u} height={h * u} viewBox={`0 0 ${w} ${h}`}>
        <Path d={d} stroke={hex} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* A tap is a dot: some phones don't draw a line of no length. */}
        {d.includes('l') && <Circle cx={Number(d.slice(1).split(',')[0])} cy={parseFloat(d.split(',')[1])} r={width / 2} fill={hex} />}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  lift: { borderRadius: 4, shadowColor: '#3A2814', shadowOpacity: 0.24, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  paper: { flex: 1, borderRadius: 4, overflow: 'hidden' },
  fold: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(107,74,46,.2)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,.6)' },
  fill: { width: '100%', height: '100%' },
  print: { flex: 1, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.28, elevation: 3 },
  play: { position: 'absolute', backgroundColor: '#FFFDF8', alignItems: 'center', justifyContent: 'center' },
  tape: { position: 'absolute', backgroundColor: 'rgba(230,213,156,.8)', transform: [{ rotate: '2deg' }] },
});
