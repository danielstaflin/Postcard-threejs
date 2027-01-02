import { Directory, File, Paths } from 'expo-file-system';

import type { Draft } from '@/state/draft';
import { withFiles } from '@/lib/draftFiles';

/**
 * The card being made, kept on this phone so it survives the app being closed.
 * Its pictures and voices are copied in beside it: where they come from is
 * cleared out now and then. They're noted by name, because the app's own
 * folder gets a new address with every update.
 */
const MARK = 'keep:';
const dir = () => {
  const d = new Directory(Paths.document, 'draft');
  if (!d.exists) d.create();
  return d;
};
const note = () => new File(Paths.document, 'draft.json');
const names = new Map<string, string>();

const nameIn = (uri: string, d: Directory) => (uri.startsWith(d.uri) ? uri.slice(d.uri.length).replace(/^\//, '') : names.get(uri));

async function adopt(uri: string, d: Directory): Promise<string> {
  // From the card being answered: it stays where it is.
  if (/^https?:/.test(uri)) return uri;
  let name = nameIn(uri, d);
  if (!name) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const data = /^data:image\/(\w+);base64,/.exec(uri);
    name = `${id}.${data ? data[1] : (/\.(\w{2,4})(\?|$)/.exec(uri)?.[1] ?? 'bin')}`;
    const to = new File(d, name);
    if (data) await to.write(uri.slice(data[0].length), { encoding: 'base64' });
    else await new File(uri).copy(to);
    names.set(uri, name);
  }
  return MARK + name;
}

// One at a time, and only the newest waits: an older card must not land on top of a newer one.
let busy: Promise<void> = Promise.resolve();
let next: Draft | null = null;
export function keepDraft(draft: Draft) {
  next = draft;
  busy = busy.then(async () => {
    const one = next;
    next = null;
    if (!one) return;
    const d = dir();
    const kept = await withFiles(one, (uri) => adopt(uri, d));
    const text = JSON.stringify(kept);
    await note().write(text);
    for (const f of d.list()) if (f instanceof File && !text.includes(MARK + f.name)) f.delete();
  }).catch(() => {});
}

export function keptDraft(): Draft | null {
  try {
    const f = note();
    if (!f.exists) return null;
    const at = `${dir().uri.replace(/\/$/, '')}/`;
    return JSON.parse(f.textSync().replaceAll(`"${MARK}`, `"${at}`)) as Draft;
  } catch {
    return null;
  }
}

export function dropDraft() {
  next = null;
  busy = busy.then(() => {
    names.clear();
    if (note().exists) note().delete();
    dir().delete();
  }).catch(() => {});
}

/** The signature, written once and put on every card. */
export type Signature = { paths: string[]; box: number[] };
const pen = () => new File(Paths.document, 'signature.json');
export function keepSignature(s: Signature) {
  pen().write(JSON.stringify(s)).catch(() => {});
}
export function keptSignature(): Signature | null {
  try {
    return pen().exists ? (JSON.parse(pen().textSync()) as Signature) : null;
  } catch {
    return null;
  }
}

/** Counts one more reading of a card, on this phone only. */
const counts = () => new File(Paths.document, 'reads.json');
export function countRead(code: string): number {
  try {
    const all = counts().exists ? (JSON.parse(counts().textSync()) as Record<string, number>) : {};
    all[code] = (all[code] ?? 0) + 1;
    counts().writeSync(JSON.stringify(all));
    return all[code];
  } catch {
    return 1;
  }
}

/** The signature and the counts go when someone deletes their data. */
export function forgetKept() {
  for (const f of [pen(), counts()]) if (f.exists) f.delete();
}
