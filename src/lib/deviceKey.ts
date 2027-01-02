import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const KEY = 'postling.deviceKey.v1';
let cached: Promise<string> | null = null;

/**
 * This phone's secret key. It stands in for an account until email sign-in
 * exists: cards you send and cards you claim are tied to it, and a claimed
 * link opens on no other phone. It never leaves the phone except to Convex.
 */
export function deviceKey(): Promise<string> {
  cached ??= (async () => {
    const found = await SecureStore.getItemAsync(KEY);
    if (found) return found;
    const fresh = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
    await SecureStore.setItemAsync(KEY, fresh);
    return fresh;
  })();
  return cached;
}
