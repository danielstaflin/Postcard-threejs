import type { LetterLook } from '../theme/letterLook';
import type { Wax } from './model';

/** The seal over a voice: the one it was kept with, or the sender's own. */
export const waxOf = (i: { wax?: Wax }, look: LetterLook, from: string): Wax => i.wax ?? { seal: look.seal, mark: look.sealMark, initial: (from.trim()[0] ?? 'P').toUpperCase() };
