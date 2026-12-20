/**
 * What a sender can customise on their letter: curated sets that all sit
 * inside the Ochre & rust look. Copied from the prototype's "Make it yours"
 * step (postcard-v2-prototype/index.html, `LK`). The 3D scene reads the
 * same keys, so keep them in sync with `scene/`.
 */
type Swatch = { label: string; base: string; light: string; dark: string; onColor: string };

/** Lighter and darker steps of a colour, for folds and shading. */
function shadeHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}
const env = (label: string, base: string, onColor: string): Swatch => ({ label, base, light: shadeHex(base, 1.12), dark: shadeHex(base, 0.84), onColor });

export const envelopes = {
  rust: { label: 'Rust', base: '#B5532F', light: '#C9683F', dark: '#9A4526', onColor: '#FBEFE6' },
  terracotta: env('Terracotta', '#C77B58', '#FBF1EA'),
  ochre: env('Ochre', '#C8922E', '#2A2623'),
  sand: { label: 'Sand', base: '#CDB48E', light: '#D9C4A3', dark: '#BFA67E', onColor: '#2A2623' },
  cream: env('Cream', '#EAE0CC', '#2A2623'),
  sage: env('Sage', '#9AAA86', '#22281C'),
  olive: { label: 'Olive', base: '#5C6E3F', light: '#6F8350', dark: '#4C5C33', onColor: '#F1EEE4' },
  forest: env('Forest', '#34503F', '#EEF2EA'),
  tobacco: { label: 'Tobacco', base: '#7A4A2A', light: '#8E5A36', dark: '#653B20', onColor: '#F5EFE6' },
  slate: env('Slate', '#5E7080', '#F0F3F5'),
  inkBlue: { label: 'Ink blue', base: '#2F3E55', light: '#3E506B', dark: '#243145', onColor: '#EEF0F3' },
  plum: { label: 'Plum', base: '#5E3A4A', light: '#73495B', dark: '#4B2E3B', onColor: '#F6ECEF' },
  charcoal: { label: 'Charcoal', base: '#34302C', light: '#45403B', dark: '#2A2623', onColor: '#F3EEE6' },
} satisfies Record<string, Swatch>;

/** A print across the envelope paper. Even all over, so it reads the same on every fold. */
export const envelopePatterns = {
  plain: 'Plain',
  pinstripe: 'Pinstripe',
  dots: 'Dots',
  grid: 'Grid',
  speckle: 'Speckle',
  linen: 'Linen',
} as const;

/**
 * Seal marks. Drawn ones are 24×24 SVG paths (the 3D scene gets the same
 * path); `initial` and `time` are lettering, `sun` and `wave` are strokes.
 */
export const sealMarks = {
  initial: 'Initial',
  time: 'Time',
  sun: 'Sun',
  moon: 'Moon',
  star: 'Star',
  leaf: 'Leaf',
  flower: 'Flower',
  mountain: 'Mountain',
  wave: 'Wave',
  dove: 'Dove',
  anchor: 'Anchor',
  home: 'Home',
} as const;

export const sealMarkPaths: Partial<Record<keyof typeof sealMarks, string>> = {
  star: 'M12 2l2.6 6.9L22 9.6l-5.7 4.8 1.9 7.4L12 17.8 5.8 21.8l1.9-7.4L2 9.6l7.4-.7z',
  leaf: 'M4 20C4 10 10 4 20 4c0 10-6 16-16 16z',
  moon: 'M14.5 3A9 9 0 1 0 21 17.6 7.5 7.5 0 0 1 14.5 3z',
  mountain: 'M1.5 19.5 8.5 7l4 6.6L15.6 9l6.9 10.5z',
  flower:
    'M12 2.5a3.2 3.2 0 0 1 3.1 4 3.2 3.2 0 0 1 4.5 3.4 3.2 3.2 0 0 1-.6 5.5 3.2 3.2 0 0 1-3.6 4.2 3.2 3.2 0 0 1-6.8 0 3.2 3.2 0 0 1-3.6-4.2 3.2 3.2 0 0 1-.6-5.5 3.2 3.2 0 0 1 4.5-3.4A3.2 3.2 0 0 1 12 2.5zm0 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  dove: 'M2.5 14.5c2.6.3 4.6-.4 6.4-2.3 1.4-1.6 2.6-3.9 5.1-4.4 1.2-.2 2.2.1 3 .8l3.5-.9-2.1 2.6c.3 4.8-3.3 9.2-9.5 9.2-2.3 0-4.2-.7-5.6-1.9l2.6-.6c-1.4-.5-2.6-1.3-3.4-2.5z',
  anchor:
    'M12 2.5a2.3 2.3 0 0 1 1 4.4V9h3v2h-3v8.4c2.7-.4 4.8-2.3 5.4-4.8l-2 .4L20 11l2.3 4.6-1.9-.3C19.5 18.9 16.1 21.5 12 21.5s-7.5-2.6-8.4-6.2l-1.9.3L4 11l3.6 4-2-.4c.6 2.5 2.7 4.4 5.4 4.8V11H8V9h3V6.9a2.3 2.3 0 0 1 1-4.4z',
  home: 'M12 3 2 11.2h3V21h5.2v-6h3.6v6H19v-9.8h3z',
};

export const seals = {
  ochre: { label: 'Ochre', wax: '#E0A526', mark: '#2A2623', shade: '#A9680C' },
  brass: { label: 'Brass', wax: '#C9A25B', mark: '#2A2623', shade: '#7E5E24' },
  copper: { label: 'Copper', wax: '#B8693B', mark: '#FBEFE6', shade: '#7A3F1C' },
  oxblood: { label: 'Oxblood', wax: '#7E2A24', mark: '#F3E3D6', shade: '#4E1713' },
  sage: { label: 'Sage', wax: '#A9B88E', mark: '#2A2623', shade: '#4F6338' },
  forest: { label: 'Forest', wax: '#365A3E', mark: '#EAF0E4', shade: '#1F3624' },
  navy: { label: 'Navy', wax: '#2C3B58', mark: '#E6EBF3', shade: '#18213A' },
  bone: { label: 'Bone', wax: '#EFE6D6', mark: '#2A2623', shade: '#A39478' },
  black: { label: 'Black', wax: '#26231F', mark: '#D9B866', shade: '#0E0C0A' },
} as const;

/** `lines` is printed on the paper: ruled, squared or dotted. */
type Paper = { label: string; color: string; dark: boolean; lines?: 'ruled' | 'grid' | 'dots' };
export const papers = {
  bone: { label: 'Bone', color: '#F3EEE6', dark: false },
  white: { label: 'White', color: '#FFFFFF', dark: false },
  oat: { label: 'Oat', color: '#ECE1CC', dark: false },
  kraft: { label: 'Kraft', color: '#D8C3A0', dark: false },
  mist: { label: 'Mist', color: '#E4E8DF', dark: false },
  ruled: { label: 'Ruled', color: '#F7F3EA', dark: false, lines: 'ruled' },
  grid: { label: 'Squared', color: '#F7F4EC', dark: false, lines: 'grid' },
  dotted: { label: 'Dotted', color: '#F5F0E6', dark: false, lines: 'dots' },
  night: { label: 'Night', color: '#2A2623', dark: true },
} satisfies Record<string, Paper>;

export const storyTypes = {
  serif: { label: 'Serif', font: 'YoungSerif_400Regular', size: 22 },
  clean: { label: 'Clean', font: 'Figtree_600SemiBold', size: 22 },
  hand: { label: 'Hand', font: 'Caveat_600SemiBold', size: 30 },
  typewriter: { label: 'Typewriter', font: 'CourierPrime_400Regular', size: 20 },
  bold: { label: 'Bold', font: 'Archivo_800ExtraBold', size: 22 },
} as const;

/** Ink for handwriting and typed lines; `onNight` is used on Night paper. */
export const inks = {
  charcoal: { label: 'Charcoal', color: '#2A2623', onNight: '#F3EEE6' },
  blueBlack: { label: 'Blue-black', color: '#24365C', onNight: '#B9C8E8' },
  slate: { label: 'Slate', color: '#46525E', onNight: '#C9D2DA' },
  teal: { label: 'Teal', color: '#1F5858', onNight: '#9FD0CC' },
  green: { label: 'Green', color: '#3E5A2E', onNight: '#B9D3A3' },
  sepia: { label: 'Sepia', color: '#6B4A2E', onNight: '#E2C3A0' },
  rust: { label: 'Rust', color: '#9A4526', onNight: '#F0A27C' },
  plum: { label: 'Plum', color: '#5A2E45', onNight: '#DDB2C6' },
} as const;

export type LetterLook = {
  envelope: keyof typeof envelopes;
  /** Optional so cards sent before patterns existed still read. */
  pattern?: keyof typeof envelopePatterns;
  sealMark: keyof typeof sealMarks;
  seal: keyof typeof seals;
  paper: keyof typeof papers;
  storyType: keyof typeof storyTypes;
  ink: keyof typeof inks;
};

export const defaultLook: LetterLook = {
  envelope: 'rust',
  pattern: 'plain',
  sealMark: 'initial',
  seal: 'ochre',
  paper: 'bone',
  storyType: 'serif',
  ink: 'charcoal',
};

/**
 * A look read from anywhere (the server, an old card): any key this version
 * doesn't know falls back to the default, so nothing breaks on a missing colour.
 */
export function resolveLook(raw: Partial<Record<keyof LetterLook, string>>): LetterLook {
  const pick = <T extends object>(set: T, k: string | undefined, d: keyof T): keyof T => (k && k in set ? (k as keyof T) : d);
  return {
    envelope: pick(envelopes, raw.envelope, defaultLook.envelope),
    pattern: pick(envelopePatterns, raw.pattern, 'plain'),
    sealMark: pick(sealMarks, raw.sealMark, defaultLook.sealMark),
    seal: pick(seals, raw.seal, defaultLook.seal),
    paper: pick(papers, raw.paper, defaultLook.paper),
    storyType: pick(storyTypes, raw.storyType, defaultLook.storyType),
    ink: pick(inks, raw.ink, defaultLook.ink),
  };
}
