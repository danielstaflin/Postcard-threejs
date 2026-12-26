import { useEffect } from 'react';

import type { ImageRef } from '@/data/types';
import { INK_LIFT_JS } from '@/lib/inkLift';

type Props = {
  src: string;
  onDone: (ink: ImageRef) => void;
  onError: (message: string) => void;
};

type Lift = (src: string) => Promise<ImageRef>;
let lift: Lift | null = null;

/** On the web the page has a canvas, so the ink is lifted right here. */
export function InkLifter({ src, onDone, onError }: Props) {
  useEffect(() => {
    let live = true;
    lift ??= new Function(`${INK_LIFT_JS}; return liftInk;`)() as Lift;
    lift(src).then(
      (r) => live && onDone(r),
      (e: unknown) => live && onError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [src, onDone, onError]);
  return null;
}
