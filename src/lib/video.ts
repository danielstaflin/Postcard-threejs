import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { StoryBlock, VideoRef } from '@/data/types';
import { makePoster } from './poster';

/** Long enough for a moment, short enough to send over a phone connection. */
export const MAX_SECONDS = 30;
/** The server refuses more or bigger than this (convex/letter.ts). */
export const MAX_VIDEOS = 3;
const MAX_BYTES = 40 * 1024 * 1024;

/** Something about the chosen video the person can fix, in words to show them. */
export class VideoProblem extends Error {}

export const videoCount = (story: StoryBlock[]) => story.filter((b) => b.kind === 'video').length;

/**
 * Lets the person pick one video. iPhones show their own trimmer for longer
 * ones and convert it to H.264, which plays in every browser.
 */
export async function pickVideo(onPicked: () => void): Promise<VideoRef | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsEditing: Platform.OS === 'ios',
    videoMaxDuration: MAX_SECONDS,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_960x540,
  });
  const a = res.canceled ? undefined : res.assets[0];
  if (!a) return null;
  onPicked();
  const { poster, seconds } = await makePoster(a.uri);
  // A trimmed video can run a few frames over.
  if (seconds > MAX_SECONDS + 1)
    throw new VideoProblem(`Videos can be up to ${MAX_SECONDS} seconds. Trim it in your photos app, then add it again.`);
  const bytes = a.fileSize ?? (Platform.OS === 'web' ? 0 : new File(a.uri).size);
  if (bytes > MAX_BYTES) throw new VideoProblem('That video is too big to send. Try a shorter one.');
  return { uri: a.uri, poster, seconds };
}
