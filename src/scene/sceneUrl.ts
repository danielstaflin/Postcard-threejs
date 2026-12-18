import Constants from 'expo-constants';

import { config } from '@/config';

/**
 * Where the scene page lives. In development it's served by the Expo dev
 * server from `public/scene/`; in builds, from the hosted web app.
 */
export function sceneUrl(opts: { fps?: boolean } = {}): string {
  const host = Constants.expoConfig?.hostUri;
  const base = config.sceneUrl || (host ? `http://${host}/scene/index.html` : `${config.linkBase}/scene/index.html`);
  return `${base}?embed${opts.fps ? '&fps' : ''}`;
}
