import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';

import type { ImageRef } from '@/data/types';

/** The still a video shows until it's played, and how long the video is. */
export async function makePoster(uri: string): Promise<{ poster: ImageRef; seconds: number }> {
  const player = createVideoPlayer(uri);
  try {
    await ready(player);
    const seconds = player.duration;
    // A little way in: the very first frame is often blurred or black.
    const [still] = await player.generateThumbnailsAsync([Math.min(0.5, seconds / 3)], { maxWidth: 1280, maxHeight: 1280 });
    const image = await ImageManipulator.manipulate(still).renderAsync();
    const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    return { poster: { uri: out.uri, width: out.width, height: out.height }, seconds };
  } finally {
    player.release();
  }
}

function ready(player: VideoPlayer): Promise<void> {
  if (player.status === 'readyToPlay') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const settle = (error?: Error) => {
      clearTimeout(timer);
      sub.remove();
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => settle(new Error('The video took too long to load')), 20_000);
    const sub = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') settle();
      if (status === 'error') settle(new Error(error?.message ?? 'Unreadable video'));
    });
  });
}
