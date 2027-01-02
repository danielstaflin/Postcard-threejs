import { envelopes, inks, papers, storyTypes, type LetterLook } from '../theme/letterLook';
import { METRICS } from './metrics.generated';
import { CARD_H, ENVELOPE_H, PENS, type HandItem, type HandOf, type Line } from './model';

/** Where everything on a handmade card goes. The app, the 3D scene and the browser all draw from these numbers. */

type Sized = { width: number; height: number };
/** Any item, as long as its pictures have a size. */
export type Item = HandItem<Sized, { poster: Sized }, unknown>;
type Hand = HandOf<Sized, { poster: Sized }, unknown>;

/* ---------- words ---------- */

const widths = new Map<string, Map<string, number>>();
function charWidth(font: string, ch: string): number {
  let m = widths.get(font);
  if (!m) {
    m = new Map();
    for (const [w, chars] of Object.entries(METRICS[font]?.w ?? {})) for (const c of chars) m.set(c, Number(w) / 1000);
    widths.set(font, m);
  }
  const known = m.get(ch);
  if (known !== undefined) return known;
  const code = ch.codePointAt(0)!;
  // Joiners and accents take no room; emoji and East Asian writing are as wide as they're tall; the rest is a guess.
  if ((code >= 0x300 && code < 0x370) || code === 0x200d || (code >= 0xfe00 && code <= 0xfe0f)) return 0;
  return code >= 0x1100 ? 1.1 : 0.6;
}
/** How wide a piece of text is at font size 1. */
export const textWidth = (font: string, text: string) => [...text].reduce((n, c) => n + charWidth(font, c), 0);

/** The lettering by its key; one this version doesn't know is set in serif. */
const typeOf = (key: string) => storyTypes[key as keyof typeof storyTypes] ?? storyTypes.serif;
export const fontSizeOf = (type: string, size: number) => (size * typeOf(type).size) / 22;

/** `n` counts the words, so one can be crossed out; `y` is the line they stand on. */
export type Word = { t: string; n: number; x: number; y: number; w: number };

export function layoutWords(text: string, type: string, size: number, w: number) {
  const font = typeOf(type).font;
  const fs = fontSizeOf(type, size);
  const lineHeight = fs * 1.38;
  const m = METRICS[font];
  const base = (lineHeight - ((m.up + m.down) / 1000) * fs) / 2 + (m.up / 1000) * fs;
  const space = charWidth(font, ' ') * fs;
  const words: Word[] = [];
  let n = -1;
  let line = 0;
  let x = 0;
  text.split('\n').forEach((para, i) => {
    if (i) {
      line++;
      x = 0;
    }
    for (const t of para.split(/\s+/).filter(Boolean)) {
      n++;
      const ww = textWidth(font, t) * fs;
      if (x > 0 && x + ww > w) {
        line++;
        x = 0;
      }
      if (ww <= w) {
        words.push({ t, n, x, y: line * lineHeight + base, w: ww });
        x += ww + space;
        continue;
      }
      // A word wider than the paper it's on breaks wherever it must.
      let piece = '';
      let pw = 0;
      for (const c of t) {
        const cw = charWidth(font, c) * fs;
        if (piece && pw + cw > w) {
          words.push({ t: piece, n, x: 0, y: line * lineHeight + base, w: pw });
          line++;
          piece = '';
          pw = 0;
        }
        piece += c;
        pw += cw;
      }
      words.push({ t: piece, n, x: 0, y: line * lineHeight + base, w: pw });
      x = pw + space;
    }
  });
  return { words, fs, font, lineHeight, h: (line + 1) * lineHeight };
}

/** Which word a point is on, seen from the words' own corner (see `toLocal`). */
export function wordAt(i: Extract<Item, { kind: 'words' }>, x: number, y: number): number | null {
  const l = layoutWords(i.text, i.type, i.size, i.w);
  const near = (w: Word) => x >= w.x - l.fs * 0.15 && x <= w.x + w.w + l.fs * 0.15 && y >= w.y - l.fs && y <= w.y + l.lineHeight - l.fs;
  return l.words.find(near)?.n ?? null;
}

/** The stroke through a word that was changed: drawn in a 100 by 30 box laid over the word. */
export const CROSS_OUT = 'M1 17Q30 9 98 12Q50 15 4 22Q50 16 96 18';
export const crossBox = (w: Word, fs: number) => ({ x: w.x - w.w * 0.04, y: w.y - fs * 0.72, w: w.w * 1.08, h: fs * 0.9 });

/* ---------- sizes ---------- */

/** White paper around a printed photo. */
export const PHOTO_EDGE = 1.5;
export const TAPE = { w: 17, h: 5, up: 2.7 };
export const VOICE = { w: 50, seal: 17, gap: 2.5 };

/** Height over width, with very tall pictures cropped so one can't cover the card. */
const aspect = (i: Sized, tallest: number) => Math.min(tallest, i.height / i.width || 0.75);

export function heightOf(i: Item): number {
  switch (i.kind) {
    case 'photo':
      return (i.w - PHOTO_EDGE * 2) * aspect(i.image, 1.3) + PHOTO_EDGE * 2;
    case 'video':
      return (i.w - PHOTO_EDGE * 2) * aspect(i.video.poster, 1.3) + PHOTO_EDGE * 2;
    case 'drawing':
    case 'writing':
      return i.w * aspect(i.image, 4);
    case 'words':
      return layoutWords(i.text, i.type, i.size, i.w).h;
    case 'voice':
      return (i.w / VOICE.w) * VOICE.seal;
    case 'sign':
      return (i.w * i.box[3]) / i.box[2];
  }
}

/** A point on the card, seen from a thing that lies on it: from its own top left corner, before it was turned. */
export function toLocal(i: Item, px: number, py: number) {
  const h = heightOf(i);
  const a = (-i.r * Math.PI) / 180;
  const dx = px - (i.x + i.w / 2);
  const dy = py - (i.y + h / 2);
  return { x: dx * Math.cos(a) - dy * Math.sin(a) + i.w / 2, y: dx * Math.sin(a) + dy * Math.cos(a) + h / 2, h };
}

export function isOn(i: Item, px: number, py: number, slack = 0) {
  const p = toLocal(i, px, py);
  return p.x >= -slack && p.y >= -slack && p.x <= i.w + slack && p.y <= p.h + slack;
}

/** Makes a thing bigger or smaller around its middle. */
export function resized<T extends Item>(i: T, to: number): T {
  const w = Math.max(12, Math.min(110, to));
  const before = heightOf(i);
  const next = { ...i, w, ...(i.kind === 'words' ? { size: (i.size * w) / i.w } : {}) } as T;
  return { ...next, x: i.x - (w - i.w) / 2, y: i.y - (heightOf(next) - before) / 2 };
}

/** Keeps enough of a thing on the card to take hold of it again. */
export const kept = (x: number, y: number, w: number, cardH: number) => ({
  x: Math.max(-w * 0.6, Math.min(100 - w * 0.4, x)),
  y: Math.max(-20, Math.min(cardH - 6, y)),
});

/* ---------- pen ---------- */

/** A finger's path as one soft line. */
export function lineOf(p: number[][]): string {
  const f = (n: number) => String(+n.toFixed(1));
  if (p.length < 2) return `M${f(p[0][0])},${f(p[0][1])}l.1 0`;
  let s = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) s += `Q${f(p[i][0])},${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
  const last = p[p.length - 1];
  return `${s}L${f(last[0])},${f(last[1])}`;
}
export const PEN_WIDTH = 0.85;

const isNight = (look: Pick<LetterLook, 'paper'>) => papers[look.paper].dark;
export const penHex = (c: number, look: Pick<LetterLook, 'paper'>) => inks[PENS[c] ?? PENS[0]][isNight(look) ? 'onNight' : 'color'];
export const lineHex = (l: Line, look: Pick<LetterLook, 'paper'>) => l.hex ?? penHex(l.c, look);
/** The ink words, signatures and lifted writing are in. */
export const inkHex = (look: Pick<LetterLook, 'paper' | 'ink'>) => inks[look.ink][isNight(look) ? 'onNight' : 'color'];

/** What you write with on an envelope: light ink on dark paper, blue-black on light. */
export function envelopePen(look: Pick<LetterLook, 'envelope'>) {
  const n = parseInt(envelopes[look.envelope].base.slice(1), 16);
  const light = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return light < 140 ? '#F8F1E4' : '#24365C';
}

/* ---------- finding room ---------- */

/** Where the next photo lands: a loose pile, never a grid. */
export const photoSlot = (n: number) => [[6, 6, -2.5], [32, 44, 3], [7, 66, -3.5], [38, 10, 4]][n % 4];

/** The box around a pen line. */
export function around(d: string) {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1];
}

/** The emptiest place on the paper for something this wide and high. */
export function roomFor(hand: Hand, w: number, h: number): { x: number; y: number } {
  const taken = hand.items.map((i) => [i.x, i.y, i.w, heightOf(i)]);
  if (!hand.items.some((i) => i.kind === 'sign' && !i.lock)) taken.push([62, hand.h - 16, 34, 14]);
  for (const l of hand.ink) if (!l.d.includes('l')) taken.push(around(l.d));
  let best = [Infinity, 6, 6];
  for (let y = 6; y <= Math.max(6, hand.h - h - 3); y += 3)
    for (const x of [7, (100 - w) / 2, 94 - w]) {
      const over = taken.reduce(
        (n, b) => n + Math.max(0, Math.min(x + w + 2, b[0] + b[2]) - Math.max(x - 2, b[0])) * Math.max(0, Math.min(y + h + 2, b[1] + b[3]) - Math.max(y - 2, b[1])),
        0,
      );
      if (over < best[0] - 0.5) best = [over, x, y];
    }
  return { x: best[1], y: best[2] };
}

/** A signature goes in the bottom right corner, a little uphill. */
export const signSpot = (box: number[], cardH: number = CARD_H) => ({ x: 58, y: cardH - 4 - (34 * box[3]) / box[2], w: 34, w0: 34, r: -4 });

/** Crops a strip of signature paper to what was written on it. */
export function signatureFrom(strokes: number[][][]) {
  const xs = strokes.flatMap((s) => s.map((p) => p[0]));
  const ys = strokes.flatMap((s) => s.map((p) => p[1]));
  const x = Math.min(...xs) - 1;
  const y = Math.min(...ys) - 1;
  const box = [x, y, Math.max(8, Math.max(...xs) - x + 1), Math.max(3, Math.max(...ys) - y + 1)].map((n) => +n.toFixed(1));
  return { paths: strokes.map(lineOf), box };
}

/* ---------- voice ---------- */

const RESTING = [6, 14, 22, 12, 30, 40, 26, 16, 34, 44, 30, 12, 8, 20, 36, 28, 40, 22, 10, 18, 32, 24, 38, 20, 12, 26, 16, 8].map((n) => n / 44);
/** The bars beside a voice: its own loudness when it was measured, otherwise a resting wave. */
export function waveBars(wave: number[]) {
  const from = wave.length ? wave : RESTING;
  return RESTING.map((_, i) => 0.14 + 0.86 * (from[Math.floor((i / RESTING.length) * from.length)] ?? 0));
}

/* ---------- the front of an envelope ---------- */

export const STAMP = { x: 75, y: 5, w: 20, h: 23, r: 2 };
/** Drawn in a 220 by 100 box. */
export const POSTMARK = { x: 42, y: 5, w: 45, h: (45 * 100) / 220, r: -8 };
export const POSTMARK_WAVES = [26, 42, 58, 74].map((y, i) => `M${i % 3 ? 102 : 100} ${y}q15 -9 30 0t30 0t30 0t30 0`);
export const ADDRESS = { x: 9, bottom: ENVELOPE_H - 6, font: 'CourierPrime_400Regular', size: 8.6, small: 4.8 };

/** Letters around the ring of a postmark, each with its own turn. `inside` is the lower half, read left to right. */
export function aroundRing(text: string, size: number, spacing: number, radius: number, inside: boolean) {
  const font = 'InstrumentSans_600SemiBold';
  const cs = [...text];
  const ws = cs.map((c) => textWidth(font, c) * size + spacing);
  const total = ws.reduce((a, b) => a + b, 0) - spacing;
  let at = -total / 2;
  return cs.map((c, i) => {
    const a = (at + (ws[i] - spacing) / 2) / radius;
    at += ws[i];
    const t = inside ? Math.PI / 2 - a : -Math.PI / 2 + a;
    return { c, x: 50 + radius * Math.cos(t), y: 50 + radius * Math.sin(t), r: ((inside ? t - Math.PI / 2 : t + Math.PI / 2) * 180) / Math.PI };
  });
}

/** The address side as words, when nobody wrote on it: the name, and what it's for. */
export function addressWords(to: string, hand: Pick<Hand, 'addr' | 'openWhen'>) {
  const out: { t: string; y: number; size: number }[] = [];
  const fit = (t: string, size: number, room: number) => Math.min(size, room / textWidth(ADDRESS.font, t));
  let y = ADDRESS.bottom;
  if (hand.openWhen) {
    const t = `open ${hand.openWhen}`;
    out.push({ t, y, size: fit(t, ADDRESS.small, 84) });
    y -= 9;
  }
  if (!hand.addr.length && to) out.push({ t: to, y, size: fit(to, ADDRESS.size, 62) });
  return out;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const postmarkDate = (iso: string | number): [string, string] => {
  const d = new Date(iso);
  return [`${d.getDate()} ${MONTHS[d.getMonth()]}`, String(d.getFullYear())];
};
