const KEY = 'postling.deviceKey.v1';

/** On the web the key lives in this browser's storage. See deviceKey.ts. */
export async function deviceKey(): Promise<string> {
  const found = localStorage.getItem(KEY);
  if (found) return found;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const fresh = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(KEY, fresh);
  return fresh;
}
