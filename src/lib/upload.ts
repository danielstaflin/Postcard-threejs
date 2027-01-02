import { Directory, File, Paths } from 'expo-file-system';

import { videoType } from './videoType';

/**
 * Uploads one local image (a file, or a data URI such as lifted handwriting)
 * to a Convex upload URL and returns its storage id.
 */
export async function uploadImage(uri: string, uploadUrl: string): Promise<string> {
  let file: File;
  let mimeType = 'image/jpeg';
  if (uri.startsWith('data:')) {
    const m = /^data:([^;,]+);base64,(.*)$/.exec(uri);
    if (!m) throw new Error('Unreadable image');
    mimeType = m[1];
    const dir = new Directory(Paths.cache, 'upload');
    if (!dir.exists) dir.create();
    file = new File(dir, `img-${Date.now()}-${Math.random().toString(36).slice(2)}.${mimeType === 'image/png' ? 'png' : 'jpg'}`);
    file.write(m[2], { encoding: 'base64' });
  } else if (/^https?:/.test(uri)) {
    const dir = new Directory(Paths.cache, 'upload');
    if (!dir.exists) dir.create();
    file = await File.downloadFileAsync(uri, new File(dir, `img-${Date.now()}.jpg`));
  } else {
    file = new File(uri);
    if (uri.toLowerCase().endsWith('.png')) mimeType = 'image/png';
  }
  return post(file, uploadUrl, mimeType);
}

/** Uploads one video file and returns its storage id. */
export async function uploadVideo(uri: string, uploadUrl: string, onProgress: (progress: number) => void): Promise<string> {
  if (/^https?:/.test(uri)) {
    const dir = new Directory(Paths.cache, 'upload');
    if (!dir.exists) dir.create();
    const file = await File.downloadFileAsync(uri, new File(dir, `video-${Date.now()}.mp4`));
    return post(file, uploadUrl, 'video/mp4', onProgress);
  }
  return post(new File(uri), uploadUrl, videoType(uri), onProgress);
}

/** Uploads one recorded voice. Recordings are m4a; one from a browser keeps its own type. */
export async function uploadAudio(uri: string, uploadUrl: string): Promise<string> {
  if (!/^https?:/.test(uri)) return post(new File(uri), uploadUrl, 'audio/mp4');
  // Already on a card: an answer takes the voices it replies to along.
  const dir = new Directory(Paths.cache, 'upload');
  if (!dir.exists) dir.create();
  const file = await File.downloadFileAsync(uri, new File(dir, `voice-${Date.now()}.m4a`));
  return post(file, uploadUrl, 'audio/mp4');
}

async function post(file: File, uploadUrl: string, mimeType: string, onProgress?: (progress: number) => void): Promise<string> {
  const res = await file.upload(uploadUrl, {
    httpMethod: 'POST',
    headers: { 'Content-Type': mimeType },
    onProgress: onProgress && (({ bytesSent, totalBytes }) => totalBytes > 0 && onProgress(Math.min(1, bytesSent / totalBytes))),
  });
  if (res.status < 200 || res.status >= 300) throw new Error(`Upload failed (${res.status})`);
  return (JSON.parse(res.body) as { storageId: string }).storageId;
}
