import { papers, sealMarkPaths, seals, type LetterLook } from '../theme/letterLook';
import {
  ADDRESS,
  addressWords,
  aroundRing,
  CROSS_OUT,
  crossBox,
  envelopePen,
  heightOf,
  inkHex,
  layoutWords,
  lineHex,
  PEN_WIDTH,
  PHOTO_EDGE,
  POSTMARK,
  POSTMARK_WAVES,
  STAMP,
  TAPE,
  VOICE,
  waveBars,
  type Item,
} from './layout';
import { inOrder, type HandOf, type Line, type Wax } from './model';

/**
 * Draws a handmade card on a canvas: the back of the card, the front of its
 * envelope and a P.S. The 3D scene paints its paper with this, and the browser
 * letter shows it as it is. The app draws the same with its own views in
 * src/components/hand: change both together.
 *
 * Everything is drawn in hundredths of the width, so scale the canvas first.
 * Fonts go by the names the app has them under (YoungSerif_400Regular).
 */
type Ctx = CanvasRenderingContext2D;
export type Pic = { uri: string; width: number; height: number };
export type Clip = { uri: string; poster: Pic };
export type PaintHand = HandOf<Pic, Clip, unknown>;
/** Loaded pictures by address; one that failed is left out and its place stays paper. */
export type Pictures = Map<string, CanvasImageSource & { width: number; height: number }>;

/** Loads every picture a card needs. One that won't load doesn't hold up the rest. */
export async function loadPictures(uris: string[]): Promise<Pictures> {
  const found: Pictures = new Map();
  await Promise.all(
    [...new Set(uris.filter(Boolean))].map(
      (uri) =>
        new Promise<void>((done) => {
          const i = new Image();
          i.onload = () => (found.set(uri, i), done());
          i.onerror = () => done();
          i.src = uri;
        }),
    ),
  );
  return found;
}
export const picturesOn = (h: PaintHand) => [
  ...h.items.flatMap((i) => (i.kind === 'video' ? [i.video.poster.uri] : 'image' in i ? [i.image.uri] : [])),
  ...(h.stamp ? [h.stamp.uri] : []),
];

function cover(x: Ctx, pics: Pictures, p: Pic, a: number, b: number, w: number, h: number) {
  const i = pics.get(p.uri);
  x.fillStyle = '#EAE2D6';
  x.fillRect(a, b, w, h);
  if (!i) return;
  const s = Math.max(w / i.width, h / i.height);
  const sw = w / s;
  const sh = h / s;
  x.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, a, b, w, h);
}

function strokes(x: Ctx, lines: Line[], look: LetterLook, width = PEN_WIDTH, hex?: string) {
  x.save();
  x.lineCap = x.lineJoin = 'round';
  x.lineWidth = width;
  for (const l of lines) {
    x.strokeStyle = hex ?? lineHex(l, look);
    x.stroke(new Path2D(l.d));
  }
  x.restore();
}

/** The print on ruled, squared and dotted paper. */
function print(x: Ctx, look: LetterLook, h: number) {
  const lines = (papers[look.paper] as { lines?: string }).lines;
  if (!lines) return;
  const step = 8.6;
  x.save();
  x.fillStyle = x.strokeStyle = inkHex(look);
  x.lineWidth = 0.28;
  x.globalAlpha = lines === 'dots' ? 0.24 : 0.13;
  for (let y = step; y < h; y += step) {
    if (lines !== 'dots') x.stroke(new Path2D(`M0 ${y}H100`));
    else
      for (let a = step / 2; a < 100; a += step) {
        x.beginPath();
        x.arc(a, y - step / 2, 0.36, 0, 7);
        x.fill();
      }
  }
  if (lines === 'grid') for (let a = step; a < 100; a += step) x.stroke(new Path2D(`M${a} 0V${h}`));
  x.restore();
}

export const waxOf = (i: { wax?: Wax }, look: LetterLook, from: string): Wax => i.wax ?? { seal: look.seal, mark: look.sealMark, initial: (from.trim()[0] ?? 'P').toUpperCase() };

/** The blob of a wax seal in a 100 by 100 box, the same outline the app draws. */
export const WAX_BLOB = 'M50 6C68 5 86 17 90 34C97 50 92 70 77 82C62 96 38 96 24 84C8 72 3 50 11 33C17 15 33 6 50 6Z';
function wax(x: Ctx, k: Wax) {
  const s = seals[k.seal as keyof typeof seals] ?? seals.ochre;
  x.fillStyle = s.shade;
  x.fill(new Path2D(WAX_BLOB));
  x.fillStyle = s.wax;
  x.beginPath();
  x.arc(50, 49, 36, 0, 7);
  x.fill();
  x.globalAlpha *= 0.5;
  x.strokeStyle = s.shade;
  x.lineWidth = 2;
  x.beginPath();
  x.arc(50, 49, 28, 0, 7);
  x.stroke();
  x.globalAlpha *= 2 * 0.8;
  x.fillStyle = x.strokeStyle = s.mark;
  const path = sealMarkPaths[k.mark as LetterLook['sealMark']];
  if (path) {
    x.translate(29, 28);
    x.scale(1.75, 1.75);
    x.fill(new Path2D(path));
  } else if (k.mark === 'sun') {
    x.beginPath();
    x.arc(50, 49, 10, 0, 7);
    x.fill();
    x.lineWidth = 4;
    x.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      x.stroke(new Path2D(`M${50 + Math.cos(a) * 15} ${49 + Math.sin(a) * 15}L${50 + Math.cos(a) * 22} ${49 + Math.sin(a) * 22}`));
    }
  } else if (k.mark === 'wave') {
    x.lineWidth = 4;
    x.lineCap = 'round';
    for (const y of [43, 57]) x.stroke(new Path2D(`M28 ${y}q5.500 -9 11 0t11 0t11 0t11 0`));
  } else {
    x.font = `${k.mark === 'time' ? 20 : 38}px ${k.mark === 'time' ? 'Figtree_600SemiBold' : 'YoungSerif_400Regular'}`;
    x.textAlign = 'center';
    x.fillText(k.mark === 'time' ? '08:00' : k.initial, 50, k.mark === 'time' ? 56 : 63);
  }
}

/** Tints lifted handwriting: only its shape is in the picture. */
function tinted(img: CanvasImageSource & { width: number; height: number }, hex: string) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = hex;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

function item(x: Ctx, i: PaintHand['items'][number], look: LetterLook, from: string, pics: Pictures, unit: number) {
  const h = heightOf(i as Item);
  const ink = ('hex' in i && i.hex) || inkHex(look);
  x.save();
  x.translate(i.x + i.w / 2, i.y + h / 2);
  x.rotate((i.r * Math.PI) / 180);
  x.translate(-i.w / 2, -h / 2);
  switch (i.kind) {
    case 'photo':
    case 'video': {
      const e = PHOTO_EDGE;
      x.save();
      x.shadowColor = 'rgba(0,0,0,.28)';
      x.shadowBlur = 1.6 * unit;
      x.shadowOffsetY = 0.5 * unit;
      x.fillStyle = '#fff';
      x.fillRect(0, 0, i.w, h);
      x.restore();
      cover(x, pics, i.kind === 'video' ? i.video.poster : i.image, e, e, i.w - e * 2, h - e * 2);
      if (i.kind === 'video') {
        const r = Math.min(7.5, i.w * 0.13);
        x.fillStyle = '#fffdf8';
        x.beginPath();
        x.arc(i.w / 2, h / 2, r, 0, 7);
        x.fill();
        x.fillStyle = '#2A2623';
        x.fill(new Path2D(`M${i.w / 2 - r * 0.28} ${h / 2 - r * 0.42}l${r * 0.75} ${r * 0.42}l${-r * 0.75} ${r * 0.42}Z`));
      }
      x.save();
      x.translate(i.w / 2, TAPE.h / 2 - TAPE.up);
      x.rotate(0.035);
      x.fillStyle = 'rgba(230,213,156,.8)';
      x.fillRect(-TAPE.w / 2, -TAPE.h / 2, TAPE.w, TAPE.h);
      x.restore();
      break;
    }
    case 'drawing': {
      const p = pics.get(i.image.uri);
      if (p) x.drawImage(p, 0, 0, i.w, h);
      break;
    }
    case 'writing': {
      const p = pics.get(i.image.uri);
      if (p) x.drawImage(tinted(p, ink), 0, 0, i.w, h);
      break;
    }
    case 'words': {
      const l = layoutWords(i.text, i.type, i.size, i.w);
      x.fillStyle = x.strokeStyle = ink;
      x.font = `${l.fs}px ${l.font}`;
      x.textBaseline = 'alphabetic';
      for (const w of l.words) {
        x.fillText(w.t, w.x, w.y);
        if (!i.crossed.includes(w.n)) continue;
        const b = crossBox(w, l.fs);
        x.save();
        x.translate(b.x, b.y);
        x.scale(b.w / 100, b.h / 30);
        x.lineWidth = 3.2;
        x.lineCap = 'round';
        x.stroke(new Path2D(CROSS_OUT));
        x.restore();
      }
      break;
    }
    case 'voice': {
      const k = i.w / VOICE.w;
      x.scale(k, k);
      x.save();
      x.scale(VOICE.seal / 100, VOICE.seal / 100);
      wax(x, waxOf(i, look, from));
      x.restore();
      x.fillStyle = ink;
      x.globalAlpha = 0.34;
      const bars = waveBars(i.wave);
      const from0 = VOICE.seal + VOICE.gap;
      const step = (VOICE.w - from0) / bars.length;
      bars.forEach((b, n) => x.fillRect(from0 + n * step, VOICE.seal / 2 - b * 4.5, step * 0.5, b * 9));
      break;
    }
    case 'sign': {
      const [bx, by, bw] = i.box;
      const k = i.w / bw;
      x.scale(k, k);
      x.translate(-bx, -by);
      strokes(x, i.paths.map((d) => ({ c: 0, d })), look, bw / 52, ink);
      break;
    }
  }
  x.restore();
  if (!i.ink?.length) return;
  x.save();
  x.translate(i.x + i.w / 2, i.y + h / 2);
  x.rotate((i.r * Math.PI) / 180);
  x.translate(-i.w / 2, -h / 2);
  x.scale(i.w / i.w0, i.w / i.w0);
  strokes(x, i.ink, look);
  x.restore();
}

/**
 * The back of the card. `unit` is how many canvas pixels one hundredth is,
 * because shadows are measured in pixels. `without` leaves out the voices'
 * seals, for a page that lays real buttons there.
 */
export function paintBack(x: Ctx, hand: PaintHand, look: LetterLook, from: string, pics: Pictures, unit: number) {
  x.fillStyle = papers[look.paper].color;
  x.fillRect(0, 0, 100, hand.h);
  print(x, look, hand.h);
  if (hand.h > 114) {
    x.fillStyle = 'rgba(107,74,46,.2)';
    x.fillRect(0, 114, 100, 0.4);
    x.fillStyle = 'rgba(255,255,255,.6)';
    x.fillRect(0, 114.4, 100, 0.4);
  }
  for (const i of inOrder(hand.items)) item(x, i, look, from, pics, unit);
  strokes(x, hand.ink, look);
}

export type Outside = { to: string; pen: string; postmark: [string, string]; fallbackStamp?: Pic };

/** Stamp, postmark and address, on whatever paper is already there. */
export function paintAddress(x: Ctx, hand: PaintHand, look: LetterLook, o: Outside, pics: Pictures) {
  const s = STAMP;
  x.save();
  x.translate(s.x + s.w / 2, s.y + s.h / 2);
  x.rotate((s.r * Math.PI) / 180);
  x.translate(-s.w / 2, -s.h / 2);
  x.fillStyle = '#fffdf8';
  x.fillRect(1, 1, s.w - 2, s.h - 2);
  for (const [n, across] of [[8, true], [9, false]] as const)
    for (let i = 0; i < n; i++)
      for (const far of [0, 1]) {
        const t = (i + 0.5) / n;
        x.beginPath();
        x.arc(across ? 1 + t * (s.w - 2) : 1 + far * (s.w - 2), across ? 1 + far * (s.h - 2) : 1 + t * (s.h - 2), 0.72, 0, 7);
        x.fill();
      }
  const pic = hand.stamp ?? o.fallbackStamp;
  if (pic) cover(x, pics, pic, 2.2, 2.2, s.w - 4.4, s.h - 4.4);
  x.restore();

  const p = POSTMARK;
  x.save();
  x.translate(p.x + p.w / 2, p.y + p.h / 2);
  x.rotate((p.r * Math.PI) / 180);
  x.translate(-p.w / 2, -p.h / 2);
  x.scale(p.w / 220, p.w / 220);
  x.globalAlpha = 0.8;
  x.strokeStyle = x.fillStyle = o.pen;
  x.lineWidth = 2.2;
  for (const r of [46, 31]) {
    x.beginPath();
    x.arc(50, 50, r, 0, 7);
    x.stroke();
  }
  for (const d of POSTMARK_WAVES) x.stroke(new Path2D(d));
  const ring = (text: string, size: number, spacing: number, radius: number, inside: boolean) => {
    x.font = `${size}px InstrumentSans_600SemiBold`;
    x.textAlign = 'center';
    for (const l of aroundRing(text, size, spacing, radius, inside)) {
      x.save();
      x.translate(l.x, l.y);
      x.rotate((l.r * Math.PI) / 180);
      x.fillText(l.c, 0, 0);
      x.restore();
    }
  };
  ring((hand.place ?? '').toUpperCase(), 11, 1.5, 35, false);
  ring(hand.weather ?? '', 9.5, 0.2, 42.5, true);
  x.font = '14px InstrumentSans_600SemiBold';
  x.textAlign = 'center';
  x.fillText(o.postmark[0], 50, 48);
  x.fillText(o.postmark[1], 50, 63);
  x.restore();

  x.save();
  x.fillStyle = o.pen;
  for (const w of addressWords(o.to, hand)) {
    x.font = `${w.size}px ${ADDRESS.font}`;
    x.fillText(w.t, ADDRESS.x, w.y);
  }
  x.restore();
  strokes(x, hand.addr, look, PEN_WIDTH, o.pen);
}

/** The P.S. on the back of the envelope. */
export const paintPs = (x: Ctx, lines: Line[], look: LetterLook) => strokes(x, lines, look, 1.1, envelopePen(look));

/** Waits for the fonts a card is written in. */
export const loadCardFonts = () =>
  Promise.all(
    ['YoungSerif_400Regular', 'Figtree_600SemiBold', 'Caveat_600SemiBold', 'CourierPrime_400Regular', 'Archivo_800ExtraBold', 'InstrumentSans_600SemiBold'].map((f) =>
      document.fonts.load(`40px ${f}`).catch(() => []),
    ),
  );
