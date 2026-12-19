import { config } from '@/config';
import { createConvexService } from './convex';
import { createMockService } from './mock';
import type { PostlingService } from './service';

/**
 * The app's one data service: the real Convex backend when
 * EXPO_PUBLIC_CONVEX_URL is set, otherwise the sample data.
 */
export const service: PostlingService = config.convexUrl ? createConvexService(config.convexUrl) : createMockService();

export * from './types';
export * from './journey';
