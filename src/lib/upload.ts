import { Directory, File, Paths } from 'expo-file-system';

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
  const res = await file.upload(uploadUrl, { httpMethod: 'POST', headers: { 'Content-Type': mimeType } });
  if (res.status < 200 || res.status >= 300) throw new Error(`Upload failed (${res.status})`);
  return (JSON.parse(res.body) as { storageId: string }).storageId;
}
