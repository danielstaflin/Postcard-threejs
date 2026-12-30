/**
 * Postling's filter for objectionable words (App Review guideline 1.2). It runs
 * in the app before a letter is sealed and again on the server when it is
 * sent, on the names and every line of text. Photos and videos aren't scanned:
 * the person a letter is for can report it and block the sender, and reports
 * are acted on within a day.
 *
 * The list is deliberately short: slurs and the most explicit sexual words.
 * Matching is on whole words, case-insensitive, with common letter swaps
 * undone, so ordinary words that contain these letters still pass.
 */
const BLOCKED = [
  // slurs
  'nigger', 'nigga', 'faggot', 'fag', 'retard', 'tranny', 'kike', 'spic', 'chink', 'wetback', 'gook', 'raghead', 'towelhead',
  // explicit sexual words
  'cunt', 'cock', 'pussy', 'blowjob', 'cumshot', 'porn', 'rape', 'rapist', 'pedo', 'paedo', 'pedophile', 'paedophile',
  // threats
  'kys', 'killyourself',
];

const SWAPS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[013457@$!]/g, (c) => SWAPS[c] ?? c);

const words = (s: string) => normal(s).split(/[^a-z]+/).filter(Boolean);

/** True when this text contains a word Postling doesn't allow. */
export function hasBlockedWord(text: string): boolean {
  const ws = words(text);
  if (ws.some((w) => BLOCKED.includes(w) || BLOCKED.includes(w.replace(/(.)\1+/g, '$1')))) return true;
  // "kill yourself" and the like, written as separate words.
  const joined = ws.join('');
  return joined.includes('killyourself');
}

/** The message shown when a letter is held back. */
export const BLOCKED_MESSAGE =
  'Some words in your letter aren’t allowed on Postling. Change them and try again.';
