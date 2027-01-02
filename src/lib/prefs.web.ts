/** Small settings kept in this browser. */
export const prefs = {
  get: (k: string): string | null => (typeof localStorage === 'undefined' ? null : localStorage.getItem(k)),
  set: (k: string, v: string) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
  },
};
