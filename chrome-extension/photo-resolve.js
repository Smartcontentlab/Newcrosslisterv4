/** Turns stored https photo URLs (and leftover data URLs) into JPEG/PNG data URLs the form filler can attach. */

const MAX_PHOTOS = 16;
const MAX_EDGE = 1600;

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read a listing photo.'));
    reader.readAsDataURL(blob);
  });
}

async function shrinkIfPossible(dataUrl) {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') return dataUrl;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const bitmap = await createImageBitmap(blob);
    const longest = Math.max(bitmap.width, bitmap.height) || 1;
    const scale = Math.min(1, MAX_EDGE / longest);
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    const context = canvas.getContext('2d');
    if (!context) return dataUrl;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const out = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
    return blobToDataUrl(out);
  } catch {
    return dataUrl;
  }
}

async function resolveOne(photo) {
  if (typeof photo !== 'string' || !photo) return null;
  if (photo.startsWith('data:image/')) return photo;
  if (!/^https:\/\//i.test(photo)) return null;
  const response = await fetch(photo);
  if (!response.ok) throw new Error(`A stored photo answered ${response.status}.`);
  const blob = await response.blob();
  if (!/^image\//.test(blob.type) && blob.type !== 'application/octet-stream') throw new Error('A stored photo was not an image.');
  return shrinkIfPossible(await blobToDataUrl(blob));
}

/**
 * Resolves every photo. Failed photos are listed instead of being dropped quietly.
 * Returns { photos, failed, skipped }.
 */
export async function resolvePhotos(sources) {
  const list = Array.isArray(sources) ? sources.filter((photo) => typeof photo === 'string' && photo) : [];
  const considered = list.slice(0, MAX_PHOTOS);
  const photos = [];
  const failed = [];
  for (const [index, source] of considered.entries()) {
    try {
      const resolved = await resolveOne(source);
      if (resolved) photos.push(resolved);
      else failed.push(`photo ${index + 1}`);
    } catch (error) {
      failed.push(`photo ${index + 1}${error instanceof Error ? ` (${error.message})` : ''}`);
    }
  }
  return { photos, failed, skipped: Math.max(0, list.length - considered.length) };
}
