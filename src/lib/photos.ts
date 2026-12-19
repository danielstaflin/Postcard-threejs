import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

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
 * The 3D scene runs in a web view with no files and no server of its own, so
 * photos are handed over as small data URIs (a photo from another address
 * couldn't be drawn in 3D). On the web the scene shares the page's address,
 * so web addresses pass as is there.
 */
export async function forScene(image: ImageRef): Promise<string> {
  if (image.uri.startsWith('data:')) return image.uri;
  const remote = /^https?:/.test(image.uri);
  if (remote && Platform.OS === 'web') return image.uri;
  let uri = image.uri;
  if (remote) {
    const dir = new Directory(Paths.cache, 'scene');
    if (!dir.exists) dir.create();
    uri = (await File.downloadFileAsync(uri, new File(dir, `front-${Date.now()}.jpg`))).uri;
  }
  const out = await shrink(uri, image.width, image.height, 1024, true);
  return `data:image/jpeg;base64,${out.base64}`;
}
