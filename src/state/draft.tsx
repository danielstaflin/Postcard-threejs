import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { ArrivalChoice, ImageRef, StoryBlock } from '@/data/types';
import { defaultLook, type LetterLook } from '@/theme/letterLook';

export type Draft = {
  recipientLabel: string;
  front: ImageRef | null;
  story: StoryBlock[];
  look: LetterLook;
  arrival: ArrivalChoice;
};

const empty = (): Draft => ({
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
      reset: () => setDraft(empty()),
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
