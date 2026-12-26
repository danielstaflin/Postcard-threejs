/** On the web any image address (blob:, data:, http) can be fetched and posted as is. */
export async function uploadImage(uri: string, uploadUrl: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const res = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return ((await res.json()) as { storageId: string }).storageId;
}
