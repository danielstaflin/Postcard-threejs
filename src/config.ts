/**
 * Public settings, read from EXPO_PUBLIC_* variables (see .env.example).
 * The domain isn't cleared yet, so the link base is a setting, not a constant.
 */
const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL ?? '';

export const config = {
  /** The Convex deployment, e.g. https://limitless-canary-778.convex.cloud. Empty = sample data. */
  convexUrl,
  /** Where card links point. Until there's a domain, Convex serves a small page that opens the app. */
  linkBase: process.env.EXPO_PUBLIC_LINK_BASE ?? (convexUrl ? convexUrl.replace('.convex.cloud', '.convex.site') : 'https://postling.app'),
} as const;

/** Without a Convex deployment the app runs on sample data. */
export const mockDataEnabled = !convexUrl;
