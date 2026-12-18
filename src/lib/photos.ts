import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { ImageRef } from '@/data/types';

/** Longest side we keep. Big enough for full screen, small enough to send quickly. */
const MAX_SIDE = 2048;

async function shrink(uri: string, width: number, height: number, maxSide = MAX_SIDE, base64 = false) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const ctx = ImageManipulator.manipulate(uri);
  if (scale < 1) ctx.resize({ width: Math.round(width * scale), height: Math.round(height * scale) });
  const ref = await ctx.renderAsync();
  return ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64 });
}

/** Lets the person pick photos and returns them already shrunk for sending. */
export async function pickPhotos(opts: { multiple?: boolean } = {}): Promise<ImageRef[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: !!opts.multiple,
    selectionLimit: opts.multiple ? 10 : 1,
    quality: 1,
  });
  if (res.canceled) return [];
  return Promise.all(
    res.assets.map(async (a) => {
      const out = await shrink(a.uri, a.width, a.height);
      return { uri: out.uri, width: out.width, height: out.height };
    }),
  );
}

/**
 * The 3D scene runs in a web view that can't read the phone's files, so
 * local photos are handed over as small data URIs. Web addresses pass as is.
 */
export async function forScene(image: ImageRef): Promise<string> {
  if (/^https?:/.test(image.uri) || image.uri.startsWith('data:')) return image.uri;
  const out = await shrink(image.uri, image.width, image.height, 1024, true);
  return `data:image/jpeg;base64,${out.base64}`;
}
