import { mapFiles } from '@/hand/model';
import type { ImageRef } from '@/data/types';
import type { Draft } from '@/state/draft';

/** The same unfinished card with every file's address swapped. */
export async function withFiles(draft: Draft, swap: (uri: string) => Promise<string>): Promise<Draft> {
  const image = async (i: ImageRef) => ({ ...i, uri: await swap(i.uri) });
  return {
    ...draft,
    front: draft.front && (await image(draft.front)),
    hand: await mapFiles(draft.hand, { image, video: async (v) => ({ ...v, uri: await swap(v.uri), poster: await image(v.poster) }), audio: swap }),
  };
}
