import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { ArrivalChoice, ImageRef, StoryBlock } from '@/data/types';
import { defaultLook, type LetterLook } from '@/theme/letterLook';

export type Draft = {
  senderName: string;
  recipientLabel: string;
  front: ImageRef | null;
  story: StoryBlock[];
  look: LetterLook;
  arrival: ArrivalChoice;
};

const empty = (senderName = ''): Draft => ({
  senderName,
  recipientLabel: '',
  front: null,
  story: [],
  look: defaultLook,
  arrival: { kind: 'tomorrowMorning' },
});

type Ctx = {
  draft: Draft;
  update: (patch: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;
  reset: () => void;
};

const DraftContext = createContext<Ctx | null>(null);

/** The card being written. Lives in memory until it's sent. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(empty);
  const value = useMemo<Ctx>(
    () => ({
      draft,
      update: (patch) => setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) })),
      // Keep the name: it's the same person writing the next card.
      reset: () => setDraft((d) => empty(d.senderName)),
    }),
    [draft],
  );
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft() {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error('useDraft needs DraftProvider');
  return ctx;
}
