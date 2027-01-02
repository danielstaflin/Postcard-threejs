import { videoType } from './videoType';

/** On the web any image address (blob:, data:, http) can be fetched and posted as is. */
export async function uploadImage(uri: string, uploadUrl: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return post(blob, uploadUrl, blob.type || 'image/jpeg');
}

/** Browsers don't report how far a fetch has come, so progress only says when it's done. */
export async function uploadVideo(uri: string, uploadUrl: string, onProgress: (progress: number) => void): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  onProgress(0);
  const id = await post(blob, uploadUrl, videoType(blob.type));
  onProgress(1);
  return id;
}

export async function uploadAudio(uri: string, uploadUrl: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return post(blob, uploadUrl, blob.type.split(';')[0] || 'audio/webm');
}

async function post(blob: Blob, uploadUrl: string, type: string): Promise<string> {
  const res = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': type }, body: blob });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return ((await res.json()) as { storageId: string }).storageId;
}
