/**
 * The handmade card: things taped, written and drawn on one piece of paper,
 * and what's written on the outside of its envelope.
 *
 * All measures are in hundredths of the card's width, so the same card looks
 * the same on a phone, on the 3D table and in a browser. Positions are the
 * top left corner before turning; `r` turns a thing around its middle.
 *
 * Everything in src/hand is plain TypeScript without React or the app, because
 * the server, the 3D scene and the browser letter use it too. Pictures and
 * sounds are generic: files on a phone, file ids on the server.
 */
/** One stroke of the pen. `c` is a pen (see PENS); `hex` fixes the colour, for lines from someone else's card. */
export type Line = { c: number; d: string; hex?: string };

/** The seal a voice sits under (keys of `seals` and `sealMarks`), kept when the card is written back on by someone with another seal. */
export type Wax = { seal: string; mark: string; initial: string };

type Base = {
  x: number;
  y: number;
  w: number;
  /** The width when its ink was drawn: a line drawn across a photo grows with it. */
  w0: number;
  r: number;
  z: number;
  ink?: Line[];
  /** From the card this one answers: it stays where it was. */
  lock?: boolean;
};

export type HandItem<I, V, A> = Base &
  (
    | { kind: 'photo'; image: I }
    /** Lifted off paper with its colours. */
    | { kind: 'drawing'; image: I }
    | { kind: 'video'; video: V }
    | { kind: 'words'; text: string; size: number; /** A key of `storyTypes`. */ type: string; crossed: number[]; hex?: string }
    /** Handwriting lifted off paper, drawn in the card's ink. */
    | { kind: 'writing'; image: I; hex?: string }
    | { kind: 'voice'; audio: A; seconds: number; wave: number[]; hex?: string; wax?: Wax }
    /** `by` is set when someone else signed the card before it was sealed. */
    | { kind: 'sign'; paths: string[]; box: number[]; hex?: string; by?: string }
  );

export type HandOf<I, V, A> = {
  /** 114, or 150 once more paper is folded out. */
  h: number;
  items: HandItem<I, V, A>[];
  ink: Line[];
  /** Written on the front of the envelope, in a 100 by 66 box. */
  addr: Line[];
  /** A P.S. on the back of it, in a 100 by 74.4 box. */
  ps: Line[];
  stamp?: I;
  place?: string;
  weather?: string;
  /** "when you miss home": it has landed, and waits for its day. */
  openWhen?: string;
  /** An answer written on a card that was received. */
  reply?: boolean;
};

export const CARD_H = 114;
export const UNFOLDED_H = 150;
export const ENVELOPE_H = 66;
export const PS_H = 74.4;

/** The pens in the pot: keys of `inks`. */
export const PENS = ['blueBlack', 'charcoal', 'rust', 'green', 'plum'] as const;

export const LIMITS = {
  items: 40,
  words: 220,
  place: 14,
  weather: 20,
  openWhen: 34,
  voices: 3,
  voiceSeconds: 20,
  voiceBytes: 2 * 1024 * 1024,
  wave: 28,
  /** Characters of pen on one card, and on its envelope. */
  ink: 200_000,
  envelopeInk: 20_000,
};

export const emptyHand = (): HandOf<never, never, never> => ({ h: CARD_H, items: [], ink: [], addr: [], ps: [] });

/** Every line of pen on the card itself. */
const penOf = (h: HandOf<unknown, unknown, unknown>) => [
  ...h.ink.map((l) => l.d),
  ...h.items.flatMap((i) => [...(i.ink ?? []).map((l) => l.d), ...(i.kind === 'sign' ? i.paths : [])]),
];

/** All text a person typed on the card or its envelope. */
export const textsOf = (h: HandOf<unknown, unknown, unknown>): string[] =>
  [...h.items.flatMap((i) => (i.kind === 'words' ? [i.text] : i.kind === 'sign' && i.by ? [i.by] : [])), h.place ?? '', h.weather ?? '', h.openWhen ?? ''].filter(Boolean);

/** Nothing of the sender's own on it yet; a signature alone doesn't count. */
export const isBlank = (h: HandOf<unknown, unknown, unknown>) =>
  !h.ink.length && !h.items.some((i) => !i.lock && i.kind !== 'sign') && !h.items.some((i) => i.ink?.some((l) => !l.hex));

/** What's written on the outside of the envelope. The server keeps it with the card, and the rest in a place of its own. */
export const outsideOf = <I, V, A>({ addr, ps, stamp, place, weather, openWhen, reply }: HandOf<I, V, A>) => ({ addr, ps, stamp, place, weather, openWhen, reply });

/** Strips others sign on: this wide and high, and how many fit on the paper that's folded out for them. */
export const SIGN_STRIP = { w: 100, h: 24, max: 6, ink: 12_000 };
export const signStripSpot = (n: number) => ({ x: n % 2 ? 51 : 3, y: CARD_H + 1 + Math.floor(n / 2) * 11.5, w: 46, w0: 46, r: n % 2 ? 1 : -1 });

const PATH = /^M[MQLl\d., -]*$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const ok = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;
export const okLine = (l: Line) => PATH.test(l.d) && Number.isInteger(l.c) && ok(l.c, 0, PENS.length - 1) && (!l.hex || HEX.test(l.hex));

/** What's wrong with a card, in words for its sender, or null. The server asks before it keeps one. */
export function problemWith(h: HandOf<unknown, unknown, unknown>): string | null {
  const odd = 'Something on this card couldn’t be read. Please try again.';
  if (h.items.length > LIMITS.items) return 'That’s more than one card can hold. Take something off and try again.';
  if (h.h !== CARD_H && h.h !== UNFOLDED_H) return odd;
  const size = (ds: string[]) => ds.reduce((n, d) => n + d.length, 0);
  if (size(penOf(h)) > LIMITS.ink || size([...h.addr, ...h.ps].map((l) => l.d)) > LIMITS.envelopeInk) return 'That’s more ink than one card can hold. Undo a little and try again.';
  if (![...h.ink, ...h.addr, ...h.ps, ...h.items.flatMap((i) => i.ink ?? [])].every(okLine)) return odd;
  if ((h.place?.length ?? 0) > LIMITS.place || (h.weather?.length ?? 0) > LIMITS.weather || (h.openWhen?.length ?? 0) > LIMITS.openWhen) return odd;
  let voices = 0;
  for (const i of h.items) {
    if (!ok(i.x, -120, 120) || !ok(i.y, -60, 170) || !ok(i.w, 4, 120) || !ok(i.w0, 4, 120) || !ok(i.r, -360, 360) || !ok(i.z, 0, 1e6)) return odd;
    if ('hex' in i && i.hex && !HEX.test(i.hex)) return odd;
    if (i.kind === 'words' && (i.text.length > LIMITS.words || !ok(i.size, 1, 30) || i.crossed.length > LIMITS.words)) return odd;
    if (i.kind === 'sign' && (i.box.length !== 4 || !i.box.every((n) => ok(n, -10, 200)) || !i.paths.every((d) => PATH.test(d)))) return odd;
    if (i.kind === 'voice') {
      voices++;
      if (!ok(i.seconds, 0, LIMITS.voiceSeconds + 1) || i.wave.length > LIMITS.wave || !i.wave.every((n) => ok(n, 0, 1)) || (i.wax && i.wax.initial.length > 2)) return odd;
    }
  }
  // An answer carries the voices it was sent along with its own.
  if (voices > LIMITS.voices * 2) return `A card holds up to ${LIMITS.voices} voices.`;
  return null;
}

/** Hands each picture, video and sound on the card to `swap`, one at a time, and returns the card with what came back. */
export async function mapFiles<I, V, A, I2, V2, A2>(
  h: HandOf<I, V, A>,
  swap: { image: (i: I) => I2 | Promise<I2>; video: (v: V) => V2 | Promise<V2>; audio: (a: A) => A2 | Promise<A2> },
): Promise<HandOf<I2, V2, A2>> {
  const items: HandItem<I2, V2, A2>[] = [];
  for (const i of h.items) {
    if (i.kind === 'photo' || i.kind === 'drawing' || i.kind === 'writing') items.push({ ...i, image: await swap.image(i.image) });
    else if (i.kind === 'video') items.push({ ...i, video: await swap.video(i.video) });
    else if (i.kind === 'voice') items.push({ ...i, audio: await swap.audio(i.audio) });
    else items.push(i);
  }
  const { stamp, ...rest } = h;
  return { ...rest, items, ...(stamp ? { stamp: await swap.image(stamp) } : {}) };
}

/** From the back of the pile to the top: pictures lie under everything that's written. */
export const inOrder = <T extends { kind: string; z: number }>(items: T[]): T[] => {
  const low = (i: T) => (i.kind === 'photo' || i.kind === 'drawing' || i.kind === 'video' ? 0 : 1);
  return [...items].sort((a, b) => low(a) - low(b) || a.z - b.z);
};

/** Reading order, for screen readers and for apps from before handmade cards. */
export const inReadingOrder = <T extends { x: number; y: number }>(items: T[]): T[] =>
  [...items].sort((a, b) => Math.round((a.y - b.y) / 12) || a.x - b.x);

/**
 * The card as a plain scroll of photos and words, for apps from before
 * handmade cards. Pen and voices can't be shown there.
 */
export function storyOf<I, V, A>(h: HandOf<I, V, A>) {
  type Block = { kind: 'photo'; image: I } | { kind: 'text'; text: string } | { kind: 'handwriting'; image: I } | { kind: 'video'; video: V };
  return inReadingOrder(h.items).flatMap((i): Block[] => {
    if (i.kind === 'photo' || i.kind === 'drawing') return [{ kind: 'photo', image: i.image }];
    if (i.kind === 'writing') return [{ kind: 'handwriting', image: i.image }];
    if (i.kind === 'words') return [{ kind: 'text', text: i.text }];
    if (i.kind === 'video') return [{ kind: 'video', video: i.video }];
    if (i.kind === 'voice') return [{ kind: 'text', text: 'There’s a voice on this card. Update Postling to hear it.' }];
    return [];
  });
}
