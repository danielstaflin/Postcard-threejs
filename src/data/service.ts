import type { BoxEntry, CardDraft, ClaimResult, OpenCard, SealedCard, SentCard } from './types';

/**
 * The single seam between screens and the backend. Screens only talk to
 * this interface, so the app runs on mock data until Supabase is wired up
 * (a lesson kept from v1).
 */
export interface PostlingService {
  /** Public: safe to call for any link, signed in or not. */
  getSealed(code: string): Promise<SealedCard | null>;
  /** Binds the card to the signed-in person the first time; refuses everyone else. */
  claim(code: string): Promise<ClaimResult>;
  /** Returns the full card to its sender, or to its recipient once it has arrived. */
  open(code: string): Promise<OpenCard | null>;
  /** The recipient broke the seal: from now on it's a keepsake. */
  markOpened(code: string): Promise<void>;
  heart(cardId: string): Promise<void>;
  box(): Promise<BoxEntry[]>;
  send(draft: CardDraft): Promise<SentCard>;
  /** Whether the signed-in person sent this card. */
  isMine(card: SealedCard): boolean;
  /** Test builds only: make a card land now instead of waiting. */
  landNow?(code: string): Promise<void>;
}
