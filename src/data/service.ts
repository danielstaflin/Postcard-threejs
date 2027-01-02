import type { BoxEntry, CardDraft, ClaimResult, OpenCard, SealedCard, SentCard, Signature } from './types';

/**
 * The single seam between screens and the backend. Screens only talk to
 * this interface, so the app runs on mock data until the Convex backend is set (EXPO_PUBLIC_CONVEX_URL)
 * (a lesson kept from v1).
 */
export interface PostlingService {
  /** Public: safe to call for any link, signed in or not. */
  getSealed(code: string): Promise<SealedCard | null>;
  /** Binds the card to the signed-in person the first time; refuses everyone else. */
  claim(code: string): Promise<ClaimResult>;
  /** Opens a card you already have on another device, with the pass from its private link. */
  redeem(code: string, pass: string): Promise<ClaimResult>;
  /** Your own card: forget who opened the link, so it works once more. */
  release(code: string): Promise<void>;
  /** Returns the full card to its sender, or to its recipient once it has arrived. */
  open(code: string): Promise<OpenCard | null>;
  /** The recipient broke the seal: from now on it's a keepsake. */
  markOpened(code: string): Promise<void>;
  heart(code: string): Promise<void>;
  /** The sender passed the link on. */
  markShared(code: string): Promise<void>;
  box(): Promise<BoxEntry[]>;
  /** `onVideo` follows the videos going up, from 0 to 1; it's never called for a card without any. */
  send(draft: CardDraft, onVideo?: (progress: number) => void): Promise<SentCard>;
  /**
   * "Let others sign it first": a link to pass round before the card is
   * sealed. Everyone with it adds a line on a strip of the card's paper.
   * Starting a new round ends the one before.
   */
  startSigning(from: string, to: string, paper: string): Promise<{ code: string; link: string }>;
  /** The lines so far, or null once the round is over. */
  signatures(code: string): Promise<Signature[] | null>;
  /** The card is back with its sender: the link stops working. */
  endSigning(code: string): Promise<void>;
  /** Whether the signed-in person sent this card. */
  isMine(card: SealedCard): boolean;
  /** The name your cards are signed with, if you've given one. */
  myName(): Promise<string | null>;
  /** Where to tell this phone that a card has landed. */
  setPushToken(token: string): Promise<void>;
  /** The recipient flags a letter. */
  report(code: string, reason: string): Promise<void>;
  /** The recipient never wants letters from this card's sender again. */
  blockSender(code: string): Promise<void>;
  /** Remove everything this phone has put into Postling. */
  deleteMyData(): Promise<void>;
  /** Test builds only: make a card land now instead of waiting. */
  landNow?(code: string): Promise<void>;
}
