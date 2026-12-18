/**
 * What a sender can customise on their letter: curated sets that all sit
 * inside the Ochre & rust look. Copied from the prototype's "Make it yours"
 * step (postcard-v2-prototype/index.html, `LK`). The 3D scene reads the
 * same keys, so keep them in sync with `scene/`.
 */
type Swatch = { label: string; base: string; light: string; dark: string; onColor: string };

export const envelopes = {
  rust: { label: 'Rust', base: '#B5532F', light: '#C9683F', dark: '#9A4526', onColor: '#FBEFE6' },
  olive: { label: 'Olive', base: '#5C6E3F', light: '#6F8350', dark: '#4C5C33', onColor: '#F1EEE4' },
  tobacco: { label: 'Tobacco', base: '#7A4A2A', light: '#8E5A36', dark: '#653B20', onColor: '#F5EFE6' },
  inkBlue: { label: 'Ink blue', base: '#2F3E55', light: '#3E506B', dark: '#243145', onColor: '#EEF0F3' },
  plum: { label: 'Plum', base: '#5E3A4A', light: '#73495B', dark: '#4B2E3B', onColor: '#F6ECEF' },
  sand: { label: 'Sand', base: '#CDB48E', light: '#D9C4A3', dark: '#BFA67E', onColor: '#2A2623' },
  charcoal: { label: 'Charcoal', base: '#34302C', light: '#45403B', dark: '#2A2623', onColor: '#F3EEE6' },
} satisfies Record<string, Swatch>;

export const sealMarks = {
  initial: 'Initial',
  time: 'Time',
  sun: 'Sun',
  leaf: 'Leaf',
  star: 'Star',
  wave: 'Wave',
} as const;

export const seals = {
  ochre: { label: 'Ochre', wax: '#E0A526', mark: '#2A2623', shade: '#A9680C' },
  brass: { label: 'Brass', wax: '#C9A25B', mark: '#2A2623', shade: '#7E5E24' },
  sage: { label: 'Sage', wax: '#A9B88E', mark: '#2A2623', shade: '#4F6338' },
  bone: { label: 'Bone', wax: '#EFE6D6', mark: '#2A2623', shade: '#A39478' },
} as const;

export const papers = {
  bone: { label: 'Bone', color: '#F3EEE6', dark: false },
  white: { label: 'White', color: '#FFFFFF', dark: false },
  kraft: { label: 'Kraft', color: '#D8C3A0', dark: false },
  night: { label: 'Night', color: '#2A2623', dark: true },
} as const;

export const storyTypes = {
  serif: { label: 'Serif', font: 'YoungSerif_400Regular', size: 24 },
  clean: { label: 'Clean', font: 'Figtree_600SemiBold', size: 24 },
  // Typewriter and Bold need Courier Prime and Archivo; added with the story editor (milestone 2).
  typewriter: { label: 'Typewriter', font: 'CourierPrime_400Regular', size: 21 },
  bold: { label: 'Bold', font: 'Archivo_800ExtraBold', size: 24 },
} as const;

/** Ink for handwriting and typed lines; `onNight` is used on Night paper. */
export const inks = {
  charcoal: { label: 'Charcoal', color: '#2A2623', onNight: '#F3EEE6' },
  blueBlack: { label: 'Blue-black', color: '#24365C', onNight: '#B9C8E8' },
  rust: { label: 'Rust', color: '#9A4526', onNight: '#F0A27C' },
  green: { label: 'Green', color: '#3E5A2E', onNight: '#B9D3A3' },
} as const;

export type LetterLook = {
  envelope: keyof typeof envelopes;
  sealMark: keyof typeof sealMarks;
  seal: keyof typeof seals;
  paper: keyof typeof papers;
  storyType: keyof typeof storyTypes;
  ink: keyof typeof inks;
};

export const defaultLook: LetterLook = {
  envelope: 'rust',
  sealMark: 'initial',
  seal: 'ochre',
  paper: 'bone',
  storyType: 'serif',
  ink: 'charcoal',
};
