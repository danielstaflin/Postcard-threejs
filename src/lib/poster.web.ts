import type { ImageRef } from '@/data/types';

/** The still a video shows until it's played, and how long the video is. */
export async function makePoster(uri: string): Promise<{ poster: ImageRef; seconds: number }> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const on = (event: string) =>
    new Promise<void>((resolve, reject) => {
      video.addEventListener(event, () => resolve(), { once: true });
      video.addEventListener('error', () => reject(new Error('This browser can’t read that video')), { once: true });
    });
  const loaded = on('loadeddata');
  video.src = uri;
  await loaded;
  const seconds = video.duration;
  const seeked = on('seeked');
  video.currentTime = Math.min(0.5, seconds / 3);
  await seeked;
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  video.removeAttribute('src');
  video.load();
  return { poster: { uri: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height }, seconds };
}
