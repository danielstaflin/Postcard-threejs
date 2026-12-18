import { createMockService } from './mock';
import type { PostlingService } from './service';

/**
 * The app's one data service. It is the mock until the Supabase service is
 * written (milestones 3 and 4); then this picks it when `mockDataEnabled`
 * in `@/config` is false.
 */
export const service: PostlingService = createMockService();

export * from './types';
export * from './journey';
