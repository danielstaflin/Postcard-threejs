import { arrivalWords } from '@/data/journey';
import type { Hand, ImageRef, SealedCard, StoryBlock } from '@/data/types';
import type { Line } from '@/hand/model';
import { envelopes, sealMarkPaths, seals, type LetterLook } from '@/theme/letterLook';

/**
 * Messages between the app and the 3D scene (public/scene/index.html).
 * App -> scene: `postcard-play` with a mode and the card to show.
 * Scene -> app: `postcard-scene` events.
 */
export type SceneMode = 'send' | 'open';

export type SceneEvent =
  | { type: 'postcard-scene'; ev: 'ready' }
  | { type: 'postcard-scene'; ev: 'ps'; lines: Line[] } // a P.S. was written on the sealed envelope
  | { type: 'postcard-scene'; ev: 'sent' } // the dove has taken the card
  | { type: 'postcard-scene'; ev: 'story' } // the card is turned over: show the story scroll
  | { type: 'postcard-scene'; ev: 'haptic'; p: number | number[] }
  | { type: 'postcard-scene'; ev: 'fps'; fps: number; worst: number };

/** The card shape the scene's `applyCard` reads. */
export type SceneCard = {
  look: { env: string; ink: string; seal: string; wax: string; mark: string; markPath: string; pattern: string };
  sealTime: string;
  from: string;
  to: string;
  src?: string;
  /** The story's first photo, for the back of the card. Empty when the story has none. */
  backSrc?: string;
  /** Postmark: day and month, year. */
  postmark?: [string, string];
  line: string;
  msg: string;
  count: number;
  when: string;
  /** A handmade card, with pictures the scene can draw (see `handForScene`), and the look it's drawn in. */
  hand?: Hand;
  cardLook?: LetterLook;
  /** Under "Press the wax and hold", and once the dove has it. */
  rule?: string;
  land?: string;
  /** It waited on the shelf for its day, so it's opened right there. */
  shelf?: boolean;
  /** The page around the scene has a way to skip it. */
  noSkip?: boolean;
};

export type ScenePlay = { type: 'postcard-play'; mode: SceneMode; card: SceneCard };

export function toSceneCard(
  card: SealedCard & { front?: ImageRef; story?: StoryBlock[]; hand?: Hand },
  opts: { now?: Date; frontSrc?: string; backSrc?: string; hand?: Hand } = {},
): SceneCard {
  const now = opts.now ?? new Date();
  const env = envelopes[card.look.envelope];
  const seal = seals[card.look.seal];
  const sealed = Date.parse(card.arrivesAt) > now.getTime();
  const story = card.story ?? [];
  const photos = story.reduce((n, b) => n + (b.kind === 'photo' ? 1 : b.kind === 'photoPair' ? 2 : 0), 0);
  const firstText = story.find((b): b is Extract<StoryBlock, { kind: 'text' }> => b.kind === 'text')?.text;
  const at = new Date(card.arrivesAt);
  return {
    look: {
      env: env.base,
      ink: env.onColor,
      seal: seal.wax,
      wax: seal.shade,
      mark: card.look.sealMark,
      markPath: sealMarkPaths[card.look.sealMark] ?? '',
      pattern: card.look.pattern ?? 'plain',
    },
    sealTime: sealed ? at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : 'now',
    from: card.senderName,
    to: card.recipientLabel,
    src: opts.frontSrc ?? card.front?.uri,
    backSrc: opts.backSrc ?? (firstPhoto(story)?.uri || ''),
    postmark: postmark(card.sentAt),
    line: '',
    msg: firstText ?? 'There’s more inside.',
    count: photos || 1,
    when: sealed ? arrivalWords(card.arrivesAt, now) : 'right away',
    ...(card.hand ? handmade(card, opts.hand ?? card.hand, sealed ? arrivalWords(card.arrivesAt, now) : 'right away') : {}),
  };
}

function handmade(card: SealedCard, hand: Hand, when: string): Partial<SceneCard> {
  return {
    hand,
    cardLook: card.look,
    shelf: !card.mine && !!hand.openWhen,
    rule: hand.openWhen ? 'Then it stays shut until they need it' : 'Then nobody opens it until it lands',
    land: hand.openWhen ? `It waits for ${card.recipientLabel} to open it ${hand.openWhen}` : `${card.recipientLabel} can open it ${when}`,
  };
}

export function parseSceneEvent(raw: unknown): SceneEvent | null {
  let d = raw;
  if (typeof d === 'string') {
    try {
      d = JSON.parse(d);
    } catch {
      return null;
    }
  }
  if (d && typeof d === 'object' && (d as { type?: unknown }).type === 'postcard-scene') return d as SceneEvent;
  return null;
}

/** The first photo inside the story, or a video's still, if any. */
export function firstPhoto(story: StoryBlock[]): ImageRef | undefined {
  for (const b of story) {
    if (b.kind === 'photo') return b.image;
    if (b.kind === 'photoPair') return b.left;
    if (b.kind === 'video') return b.video.poster;
  }
  return undefined;
}

export function postmark(iso: string): [string, string] {
  const d = new Date(iso);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return [`${d.getDate()} ${months[d.getMonth()]}`, String(d.getFullYear())];
}
