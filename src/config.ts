/**
 * Public settings, read from EXPO_PUBLIC_* variables (see .env.example).
 * The domain isn't cleared yet, so the link base is a setting, not a constant.
 */
export const config = {
  linkBase: process.env.EXPO_PUBLIC_LINK_BASE ?? 'https://postling.app',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
} as const;

/** Until Supabase is set up the app runs on the mock service. */
export const mockDataEnabled = !config.supabaseUrl;
