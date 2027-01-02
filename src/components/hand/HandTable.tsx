import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { HandCard } from '@/components/hand/HandCard';
import { PenPad } from '@/components/hand/PenPad';
import type { CardItem, Hand } from '@/data/types';
import { heightOf, inkHex, isOn, kept, lineOf, penHex, resized, roomFor, toLocal, wordAt } from '@/hand/layout';
import { inOrder } from '@/hand/model';
import { topOf } from '@/state/draft';
import type { LetterLook } from '@/theme/letterLook';
import { colors, fonts } from '@/theme/tokens';

type Props = {
  hand: Hand;
  look: LetterLook;
  from: string;
  width: number;
  /** Which thing is picked up, by its place in `hand.items`. */
  sel: number;
  onSelect: (i: number) => void;
  /** The pen in hand, or null. */
  pen: number | null;
  /** A change worth an undo. */
  onChange: (hand: Hand) => void;
  onSign: () => void;
  nudge: string | null;
};

type Grip = { i: number; from: CardItem; x: number; y: number; moved: boolean; was: boolean; mode: 'move' | 'turn' | 'pinch' | 'done'; d: number; a: number; cx: number; cy: number };

/** How far a finger can be off and still get hold of something, in points. */
const REACH = 24;
const withItem = (h: Hand, i: number, item: CardItem): Hand => ({ ...h, items: h.items.map((x, n) => (n === i ? item : x)) });
const corner = (i: CardItem) => {
  const h = heightOf(i);
  const a = (i.r * Math.PI) / 180;
  return { x: i.x + i.w / 2 + (i.w / 2) * Math.cos(a) - (h / 2) * Math.sin(a), y: i.y + h / 2 + (i.w / 2) * Math.sin(a) + (h / 2) * Math.cos(a) };
};

/** The card while it's being made: drag things about, turn them by the corner or with two fingers, and write over all of it. */
export function HandTable({ hand, look, from, width, sel, onSelect, pen, onChange, onSign, nudge }: Props) {
  const u = width / 100;
  const grip = useRef<Grip | null>(null);
  const [live, setLive] = useState<{ i: number; item: CardItem } | null>(null);
  const shown = live ? withItem(hand, live.i, live.item) : hand;
  const item = shown.items[sel];

  const start = (e: GestureResponderEvent) => {
    const px = e.nativeEvent.locationX / u;
    const py = e.nativeEvent.locationY / u;
    const base = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, moved: false, d: 1, a: 0 };
    const now = hand.items[sel];
    if (now) {
      const c = corner(now);
      if (Math.hypot(px - c.x, py - c.y) * u < REACH) {
        // Where its middle is on the screen, seen from the finger.
        const cx = base.x + (now.x + now.w / 2 - px) * u;
        const cy = base.y + (now.y + heightOf(now) / 2 - py) * u;
        grip.current = { ...base, i: sel, from: now, was: true, mode: 'turn', cx, cy, d: Math.hypot(base.x - cx, base.y - cy), a: Math.atan2(base.y - cy, base.x - cx) };
        return;
      }
    }
    const hit = inOrder(hand.items).reverse().find((i) => !i.lock && isOn(i, px, py, 2));
    if (!hit) {
      grip.current = null;
      return onSelect(-1);
    }
    const i = hand.items.indexOf(hit);
    grip.current = { ...base, i, from: hit, was: i === sel, mode: 'move', cx: px, cy: py };
    if (i !== sel) {
      onSelect(i);
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const move = (e: GestureResponderEvent) => {
    const g = grip.current;
    if (!g || g.mode === 'done') return;
    const t = e.nativeEvent.touches;
    if (t.length >= 2) {
      const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
      const a = Math.atan2(t[1].pageY - t[0].pageY, t[1].pageX - t[0].pageX);
      if (g.mode !== 'pinch') Object.assign(g, { mode: 'pinch', from: live?.item ?? g.from, d, a, moved: true });
      return turn(g, d, a);
    }
    if (g.mode === 'pinch') {
      g.mode = 'done';
      return;
    }
    const { pageX, pageY } = e.nativeEvent;
    if (!g.moved && Math.hypot(pageX - g.x, pageY - g.y) < 5) return;
    g.moved = true;
    if (g.mode === 'turn') return turn(g, Math.hypot(pageX - g.cx, pageY - g.cy), Math.atan2(pageY - g.cy, pageX - g.cx));
    setLive({ i: g.i, item: { ...g.from, ...kept(g.from.x + (pageX - g.x) / u, g.from.y + (pageY - g.y) / u, g.from.w, hand.h) } });
  };
  const turn = (g: Grip, d: number, a: number) => {
    let r = g.from.r + ((a - g.a) * 180) / Math.PI;
    r = ((((r + 180) % 360) + 360) % 360) - 180;
    setLive({ i: g.i, item: { ...resized(g.from, (g.from.w * d) / Math.max(1, g.d)), r: Math.abs(r) < 1.5 ? 0 : +r.toFixed(1) } });
  };

  const end = () => {
    const g = grip.current;
    grip.current = null;
    setLive(null);
    if (!g) return;
    if (live) return onChange(withItem(hand, g.i, { ...live.item, z: topOf(hand) + 1 }));
    // A second tap on words crosses one out, or takes the stroke away again.
    const i = g.from;
    if (g.mode !== 'move' || !g.was || i.kind !== 'words') return;
    const p = toLocal(i, g.cx, g.cy);
    const n = wordAt(i, p.x, p.y);
    if (n !== null) onChange(withItem(hand, g.i, { ...i, crossed: i.crossed.includes(n) ? i.crossed.filter((x) => x !== n) : [...i.crossed, n] }));
  };

  const write = (points: number[][]) => {
    const c = pen ?? 0;
    // A line that starts on a picture belongs to it, and moves with it.
    const on = inOrder(hand.items).reverse().find((i) => !i.lock && (i.kind === 'photo' || i.kind === 'drawing' || i.kind === 'video') && isOn(i, points[0][0], points[0][1]));
    if (!on) return onChange({ ...hand, ink: [...hand.ink, { c, d: lineOf(points) }] });
    const k = on.w0 / on.w;
    const d = lineOf(points.map(([x, y]) => toLocal(on, x, y)).map((p) => [p.x * k, p.y * k]));
    onChange(withItem(hand, hand.items.indexOf(on), { ...on, ink: [...(on.ink ?? []), { c, d }] }));
  };

  const act = (i: CardItem, action: string) => {
    const n = hand.items.indexOf(i);
    if (n < 0) return;
    if (action === 'activate') return onSelect(n === sel ? -1 : n);
    if (action === 'remove') {
      onSelect(-1);
      return onChange({ ...hand, items: hand.items.filter((x) => x !== i) });
    }
    const by = { up: [0, -5], down: [0, 5], left: [-5, 0], right: [5, 0] }[action];
    if (by) onChange(withItem(hand, n, { ...i, ...kept(i.x + by[0], i.y + by[1], i.w, hand.h) }));
  };

  const unsigned = !hand.items.some((i) => i.kind === 'sign' && !i.lock && !i.by);
  // On a card that's being answered the corner may be taken.
  const spot = hand.reply && unsigned ? roomFor(hand, 32, 14) : null;
  const signHere = spot ? { left: spot.x * u, top: spot.y * u } : { right: 4 * u, bottom: 4 * u };
  return (
    <HandCard hand={shown} look={look} from={from} width={width} edit={{ onAction: act, selected: item ?? null }}>
      {nudge && pen === null ? (
        <View style={styles.nudge} pointerEvents="none">
          <Text style={[styles.nudgeText, { color: inkHex(look) }]}>{nudge}</Text>
        </View>
      ) : null}
      {pen === null ? (
        <View
          style={[StyleSheet.absoluteFill, styles.pad]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={start}
          onResponderMove={move}
          onResponderRelease={end}
          onResponderTerminate={end}
        />
      ) : (
        <PenPad w={100} h={hand.h} u={u} hex={penHex(pen, look)} label="The card, to write on" onLine={write} />
      )}
      {item && pen === null && <Frame item={item} u={u} />}
      {unsigned && pen === null && (
        <Pressable onPress={onSign} style={[styles.sign, signHere, { borderColor: inkHex(look) }]} accessibilityRole="button">
          <Text style={[styles.signText, { color: inkHex(look) }]}>Sign here</Text>
        </Pressable>
      )}
    </HandCard>
  );
}

/** What's picked up, with the corner to turn it by. */
function Frame({ item: i, u }: { item: CardItem; u: number }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.frame, { left: i.x * u - 5, top: i.y * u - 5, width: i.w * u + 10, height: heightOf(i) * u + 10, transform: [{ rotate: `${i.r}deg` }] }]}>
      <View style={styles.corner} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the things on the card, which lift themselves on Android.
  pad: { zIndex: 5, elevation: 8, userSelect: 'none', touchAction: 'none' } as object,
  nudge: { position: 'absolute', left: '10%', right: '10%', top: '26%' },
  nudgeText: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 29, opacity: 0.6, textAlign: 'center' },
  frame: { position: 'absolute', zIndex: 6, elevation: 9, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rust, borderRadius: 4 },
  corner: { position: 'absolute', right: -13, bottom: -13, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.rust, borderWidth: 3, borderColor: colors.card },
  sign: { position: 'absolute', zIndex: 7, elevation: 9, minHeight: 48, minWidth: 110, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 10 },
  signText: { fontFamily: fonts.uiSemiBold, fontSize: 16 },
});
