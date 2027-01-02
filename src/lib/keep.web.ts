import type { Draft } from '@/state/draft';

export type Signature = { paths: string[]; box: number[] };

/** In a browser, where the app only runs for trying it out, a picked picture is gone after a reload, so an unfinished card is too. */
export const keepDraft = (_: Draft) => {};
export const keptDraft = (): Draft | null => null;
export const dropDraft = () => {};

const KEY = 'postling.signature.v1';
export const keepSignature = (s: Signature) => localStorage.setItem(KEY, JSON.stringify(s));
export const keptSignature = (): Signature | null => {
  if (typeof localStorage === 'undefined') return null;
  const s = localStorage.getItem(KEY);
  return s ? (JSON.parse(s) as Signature) : null;
};

export function countRead(code: string): number {
  if (typeof localStorage === 'undefined') return 1;
  const n = Number(localStorage.getItem(`postling.reads.${code}`)) + 1;
  localStorage.setItem(`postling.reads.${code}`, String(n));
  return n;
}

export function forgetKept() {
  for (const k of Object.keys(localStorage)) if (k === KEY || k.startsWith('postling.reads.')) localStorage.removeItem(k);
}
