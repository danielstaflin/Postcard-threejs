import * as SecureStore from 'expo-secure-store';

/** Small settings kept on this phone. */
export const prefs = {
  get: (k: string): string | null => {
    try {
      return SecureStore.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      SecureStore.setItem(k, v);
    } catch {}
  },
};
