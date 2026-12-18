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
  /** Returns the full card only to its recipient (after arrival) or its sender. */
  open(code: string): Promise<OpenCard | null>;
  heart(cardId: string): Promise<void>;
  box(): Promise<BoxEntry[]>;
  send(draft: CardDraft): Promise<SentCard>;
}
