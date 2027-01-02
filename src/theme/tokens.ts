/**
 * Ochre & rust: the one Postling look (chosen 2026-12-15).
 * App chrome always uses these. Senders customise their letter
 * (envelope, seal, paper, ink) from curated sets in `letterLook.ts`.
 */
export const colors = {
  bg: '#F3EEE6', // bone
  bg2: '#EAE2D6',
  card: '#FFFFFF',
  ink: '#2A2623', // charcoal
  mute: '#6B6159',
  line: '#E2D9CC',
  rust: '#B5532F',
  rustInk: '#FFF9F5', // on rust: 4.7:1, so button labels read well
  rustText: '#A34725', // rust for words on bone or white: 5:1 or better
  ochre: '#E0A526',
  ochreDark: '#B9861A',
  sage: '#CFE0BE',
  olive: '#66783C', // cards in the air
  onOlive: '#FFFFFF',
  wood: '#B98555', // the shelf's board
  desk: '#E7D3B4', // where a card is made
  table: '#C69A6B', // where its envelope lies
} as const;

export const fonts = {
  /** Headings and the story text. */
  serif: 'YoungSerif_400Regular',
  /** UI text. */
  ui: 'InstrumentSans_400Regular',
  uiMedium: 'InstrumentSans_500Medium',
  uiSemiBold: 'InstrumentSans_600SemiBold',
  uiBold: 'InstrumentSans_700Bold',
  /** The "postling" wordmark only. */
  wordmark: 'BagelFatOne_400Regular',
} as const;

export const radius = { sm: 10, md: 16, lg: 22 } as const;

export const space = (n: number) => n * 8;

/** Grandparent-friendly floor: never smaller type or tap targets than this. */
export const minTap = 48;
export const minBodySize = 17;
