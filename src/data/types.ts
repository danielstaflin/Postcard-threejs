import type { LetterLook } from '@/theme/letterLook';

/** A photo or handwriting image stored with a card. */
export type ImageRef = { uri: string; width: number; height: number };

/** A short video stored with a card, and the still shown until it's played. */
export type VideoRef = { uri: string; poster: ImageRef; seconds: number };

/** The back of the card is one scroll made of these blocks, in order. */
export type StoryBlock =
  | { kind: 'photo'; image: ImageRef }
  | { kind: 'photoPair'; left: ImageRef; right: ImageRef }
  | { kind: 'text'; text: string }
  | { kind: 'handwriting'; image: ImageRef }
  | { kind: 'video'; video: VideoRef };

/**
 * What anyone holding the link may see before the card is theirs to open:
 * who it's from, who it's for, its look and when it lands. Never content.
 */
export type SealedCard = {
  code: string;
  senderName: string;
  recipientLabel: string;
  look: LetterLook;
  sentAt: string; // ISO
  arrivesAt: string; // ISO
  /** You sent this card. */
  mine: boolean;
  /** Your card's link has been sent to them (always true for cards you received). */
  linkShared: boolean;
  /** Someone has opened your card's link and it's theirs now (always true for cards you received). */
  claimed: boolean;
};

export type OpenCard = SealedCard & {
  id: string;
  front: ImageRef;
  story: StoryBlock[];
  heartedAt: string | null;
  openedAt: string | null;
};

export type ClaimResult = 'claimed' | 'already-yours' | 'not-for-you' | 'own-card' | 'not-found';

export type BoxEntry = SealedCard & {
  id: string;
  direction: 'sent' | 'received';
  arrived: boolean;
  /** The recipient has broken the seal. */
  opened: boolean;
  /** Only present when you may see it: your own cards, or received cards that have arrived. */
  front?: ImageRef;
};

/** When the card should land, as the sender picks it. */
export type ArrivalChoice =
  | { kind: 'tomorrowMorning' } // next 08:00 in the sender's time zone
  | { kind: 'at'; iso: string }
  | { kind: 'birthday'; iso: string }
  | { kind: 'now' };

export type CardDraft = {
  senderName: string;
  recipientLabel: string;
  /** Optional: only this email or phone number can claim the card. */
  recipientContact?: string;
  look: LetterLook;
  front: ImageRef;
  story: StoryBlock[];
  arrival: ArrivalChoice;
};

export type SentCard = { code: string; link: string; arrivesAt: string };
