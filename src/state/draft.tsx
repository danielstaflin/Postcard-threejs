import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { ArrivalChoice, CardItem, Hand, ImageRef, OpenCard } from '@/data/types';
import { inkHex, lineHex, roomFor, signSpot } from '@/hand/layout';
import { emptyHand, isBlank } from '@/hand/model';
import { waxOf } from '@/hand/wax';
import { dropDraft, forgetKept, keepDraft, keepSignature, keptDraft, keptSignature, type Signature } from '@/lib/keep';
import { defaultLook, type LetterLook } from '@/theme/letterLook';

/** When it can be opened. In a couple of minutes is turned into a time at the moment it's sealed. */
export type When = 'morning' | 'soon' | 'now';
export const arrivalOf = (when: When): ArrivalChoice =>
  when === 'morning' ? { kind: 'tomorrowMorning' } : when === 'soon' ? { kind: 'at', iso: new Date(Date.now() + 120_000).toISOString() } : { kind: 'now' };

export type Draft = {
  senderName: string;
  recipientLabel: string;
  front: ImageRef | null;
  hand: Hand;
  look: LetterLook;
  when: When;
  /** Others are signing it: the code of the link that's going round. */
  signing?: { code: string; link: string };
};

/** Adds your signature: in its corner, or on a card that's being answered, where there's room. */
export const signed = (hand: Hand, s: Signature | null): Hand => {
  if (!s) return hand;
  const spot = signSpot(s.box, hand.h);
  return { ...hand, items: [...hand.items, { kind: 'sign', ...s, ...spot, ...(hand.reply ? roomFor(hand, 34, (34 * s.box[3]) / s.box[2]) : {}), z: topOf(hand) + 1 }] };
};

const blank = (senderName: string, signature: Signature | null, recipientLabel = ''): Draft => ({
  senderName,
  recipientLabel,
  front: null,
  hand: signed(emptyHand(), signature),
  look: defaultLook,
  when: 'morning',
});

/** The highest thing on the pile. */
export const topOf = (h: Hand) => h.items.reduce((n, i) => Math.max(n, i.z), 0);

/** A card that came back to be written on: everything on it stays where it is, in the colours it had. */
function answerTo(c: OpenCard, senderName: string, signature: Signature | null): Draft {
  const was = c.hand!;
  const ink = inkHex(c.look);
  const fix = (l: { c: number; d: string; hex?: string }) => ({ ...l, hex: lineHex(l, c.look) });
  const items = was.items.map((i): CardItem => ({
    ...i,
    lock: true,
    ...(i.ink ? { ink: i.ink.map(fix) } : {}),
    ...(i.kind === 'words' || i.kind === 'writing' || i.kind === 'sign' || i.kind === 'voice' ? { hex: i.hex ?? ink } : {}),
    ...(i.kind === 'voice' ? { wax: waxOf(i, c.look, c.senderName) } : {}),
  }));
  return {
    ...blank(senderName, null, c.senderName),
    front: c.front,
    look: c.look,
    hand: signed({ h: was.h, items, ink: was.ink.map(fix), addr: [], ps: [], reply: true }, signature),
  };
}

type Ctx = {
  draft: Draft;
  /** There's something on it worth keeping. */
  started: boolean;
  signature: Signature | null;
  sign: (s: Signature) => void;
  update: (patch: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;
  /** A new card, for someone if given. Keeps your name: it's the same person writing. */
  reset: (to?: string) => void;
  answer: (c: OpenCard) => void;
  /** After "Delete my data": nothing of theirs stays on the phone either. */
  forget: () => void;
};

const DraftContext = createContext<Ctx | null>(null);

/** The card being made. Kept on the phone until it's sent or thrown away. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [signature, setSignature] = useState(keptSignature);
  const [draft, setDraft] = useState<Draft>(() => keptDraft() ?? blank('', signature));
  const started = !draft.hand.reply ? !!draft.front || !isBlank(draft.hand) : !isBlank(draft.hand);

  useEffect(() => {
    if (!started) return;
    const id = setTimeout(() => keepDraft(draft), 700);
    return () => clearTimeout(id);
  }, [draft, started]);

  const value = useMemo<Ctx>(
    () => ({
      draft,
      started,
      signature,
      sign: (s) => {
        setSignature(s);
        keepSignature(s);
      },
      update: (patch) => setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) })),
      reset: (to) => {
        dropDraft();
        setDraft((d) => blank(d.senderName, signature, to));
      },
      answer: (c) => {
        dropDraft();
        setDraft((d) => answerTo(c, d.senderName, signature));
      },
      forget: () => {
        dropDraft();
        forgetKept();
        setSignature(null);
        setDraft(blank('', null));
      },
    }),
    [draft, started, signature],
  );
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft() {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error('useDraft needs DraftProvider');
  return ctx;
}
