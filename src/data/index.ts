import { config } from '@/config';
import { prefs } from '@/lib/prefs';
import { createConvexService } from './convex';
import { createMockService } from './mock';
import type { PostlingService } from './service';

const SAMPLES = 'postling.sampleCards.v1';

const real = config.convexUrl ? createConvexService(config.convexUrl) : null;
let mock: PostlingService | null = null;
// Test builds can flip to the sample cards and back; real builds never show them.
let samples = !real || (__DEV__ && prefs.get(SAMPLES) === '1');

const current = (): PostlingService => (samples || !real ? (mock ??= createMockService()) : real);

/** True while the app shows sample cards instead of the real backend. */
export const usingSamples = () => samples || !real;
/** Whether this build can switch between sample cards and the real backend. */
export const canSwitchSamples = __DEV__ && !!real;
export function setUsingSamples(on: boolean) {
  if (!real) return;
  samples = on;
  prefs.set(SAMPLES, on ? '1' : '0');
}

/**
 * The app's one data service: the real Convex backend when
 * EXPO_PUBLIC_CONVEX_URL is set, otherwise (or when switched in a test
 * build) the sample cards.
 */
export const service = new Proxy({} as PostlingService, {
  get: (_, k: keyof PostlingService) => current()[k],
});

export * from './types';
export * from './journey';
