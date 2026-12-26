import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { ImageRef, StoryBlock } from '@/data/types';
import { firstPhoto } from '@/scene/protocol';

/** Longest side we keep. Big enough for full screen, small enough to send quickly. */
const MAX_SIDE = 2048;

async function shrink(uri: string, width: number, height: number, maxSide = MAX_SIDE, base64 = false) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const ctx = ImageManipulator.manipulate(uri);
  if (scale < 1) ctx.resize({ width: Math.round(width * scale), height: Math.round(height * scale) });
  const ref = await ctx.renderAsync();
  return ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64 });
}

/**
 * Lets the person pick photos and returns them already shrunk for sending.
 * Shrinking takes a moment, so `onPicked` says how many are coming as soon
 * as the picker closes, for placeholders.
 */
export async function pickPhotos(opts: { multiple?: boolean; onPicked?: (count: number) => void } = {}): Promise<ImageRef[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: !!opts.multiple,
    selectionLimit: opts.multiple ? 10 : 1,
    quality: 1,
  });
  if (res.canceled) return [];
  opts.onPicked?.(res.assets.length);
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

/**
 * A photo of handwriting on paper, from the camera or the library, as a data
 * URI ready for lifting the ink. Returns null if the person backs out.
 */
export async function pickPaperPhoto(from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Postling needs the camera to photograph your writing. You can allow it in Settings.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const out = await shrink(a.uri, a.width, a.height, 1600, true);
  return `data:image/jpeg;base64,${out.base64}`;
}

/** The front photo and the story's first photo, both ready for the 3D scene. */
export async function sceneImages(front: ImageRef, story: StoryBlock[]): Promise<{ frontSrc: string; backSrc: string }> {
  const first = firstPhoto(story);
  const [frontSrc, backSrc] = await Promise.all([forScene(front), first ? forScene(first).catch(() => '') : Promise.resolve('')]);
  return { frontSrc, backSrc };
}
