import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { CardItem, Hand, ImageRef, StoryBlock } from '@/data/types';
import { firstPhoto } from '@/scene/protocol';

/** Longest side we keep. Big enough for full screen, small enough to send quickly. */
const MAX_SIDE = 2048;

async function shrink(uri: string, width: number, height: number, maxSide = MAX_SIDE, base64 = false, format = SaveFormat.JPEG) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const ctx = ImageManipulator.manipulate(uri);
  if (scale < 1) ctx.resize({ width: Math.round(width * scale), height: Math.round(height * scale) });
  const ref = await ctx.renderAsync();
  return ref.saveAsync({ format, compress: 0.85, base64 });
}

/**
 * Lets the person pick photos and returns them already shrunk for sending.
 * Shrinking takes a moment, so `onPicked` says how many are coming as soon
 * as the picker closes, for placeholders.
 */
export async function pickPhotos(opts: { from?: 'camera' | 'library'; max?: number; onPicked?: (count: number) => void } = {}): Promise<ImageRef[]> {
  const max = opts.max ?? 1;
  if (opts.from === 'camera') await allowCamera();
  const res =
    opts.from === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max, quality: 1 });
  if (res.canceled) return [];
  opts.onPicked?.(res.assets.length);
  return Promise.all(
    res.assets.map(async (a) => {
      const out = await shrink(a.uri, a.width, a.height);
      return { uri: out.uri, width: out.width, height: out.height };
    }),
  );
}

async function allowCamera() {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Postling needs the camera for that. You can allow it in Settings.');
}

/**
 * The 3D scene runs in a web view with no files and no server of its own, so
 * photos are handed over as small data URIs (a photo from another address
 * couldn't be drawn in 3D). On the web the scene shares the page's address,
 * so web addresses pass as is there. `seeThrough` is for what was lifted
 * off paper, which would get its paper back as a JPEG.
 */
export async function forScene(image: ImageRef, seeThrough = false): Promise<string> {
  if (image.uri.startsWith('data:')) return image.uri;
  const remote = /^https?:/.test(image.uri);
  if (remote && Platform.OS === 'web') return image.uri;
  let uri = image.uri;
  if (remote) {
    const dir = new Directory(Paths.cache, 'scene');
    if (!dir.exists) dir.create();
    uri = (await File.downloadFileAsync(uri, new File(dir, `front-${Date.now()}-${Math.random().toString(36).slice(2)}`))).uri;
  }
  const out = await shrink(uri, image.width, image.height, 1024, true, seeThrough ? SaveFormat.PNG : SaveFormat.JPEG);
  return `data:image/${seeThrough ? 'png' : 'jpeg'};base64,${out.base64}`;
}

/** Every picture on a handmade card, ready for the 3D scene. One that can't be fetched leaves its white paper; films and voices stay behind. */
export async function handForScene(hand: Hand): Promise<Hand> {
  const ready = async (i: ImageRef, seeThrough = false) => ({ ...i, uri: await forScene(i, seeThrough).catch(() => '') });
  const items = await Promise.all(
    hand.items.map(async (i): Promise<CardItem> => {
      if (i.kind === 'photo') return { ...i, image: await ready(i.image) };
      if (i.kind === 'drawing' || i.kind === 'writing') return { ...i, image: await ready(i.image, true) };
      if (i.kind === 'video') return { ...i, video: { ...i.video, uri: '', poster: await ready(i.video.poster) } };
      return i.kind === 'voice' ? { ...i, audio: '' } : i;
    }),
  );
  return { ...hand, items, ...(hand.stamp ? { stamp: await ready(hand.stamp) } : {}) };
}

/**
 * A photo of handwriting on paper, from the camera or the library, as a data
 * URI ready for lifting the ink. Returns null if the person backs out.
 */
export async function pickPaperPhoto(from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera') await allowCamera();
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const out = await shrink(a.uri, a.width, a.height, 1600, true);
  return `data:image/jpeg;base64,${out.base64}`;
}

/** The pictures of a card, ready for the 3D scene: its front, and its back, handmade or from before that. */
export async function sceneImages(c: { front: ImageRef; story?: StoryBlock[]; hand?: Hand }): Promise<{ frontSrc: string; backSrc: string; hand?: Hand }> {
  const first = c.hand ? undefined : firstPhoto(c.story ?? []);
  const [frontSrc, backSrc, hand] = await Promise.all([
    forScene(c.front),
    first ? forScene(first).catch(() => '') : '',
    c.hand ? handForScene(c.hand) : undefined,
  ]);
  return { frontSrc, backSrc, ...(hand ? { hand } : {}) };
}
