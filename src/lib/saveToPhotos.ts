import { Directory, File, Paths } from 'expo-file-system';
import { Asset as LibraryAsset, requestPermissionsAsync } from 'expo-media-library/next';

/** Puts a photo or video from a card with the person's own photos. */
export async function saveToPhotos(uri: string, ext: 'jpg' | 'mp4') {
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) throw new Error('Postling needs permission to add to your photos.');
  let local = uri;
  if (/^https?:/.test(local)) {
    const dir = new Directory(Paths.cache, 'saved');
    if (!dir.exists) dir.create();
    local = (await File.downloadFileAsync(local, new File(dir, `postling-${Date.now()}.${ext}`))).uri;
  }
  await LibraryAsset.create(local);
}
