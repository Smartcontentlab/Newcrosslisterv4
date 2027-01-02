/**
 * Picks listing photos from a multi-file chooser, a folder, a drop, or a paste.
 * Pure helpers so the studio can accept a whole set at once and tests can check the rules.
 */

export const LISTING_PHOTO_LIMIT = 16; // Poshmark allows 16; Depop uses the first 8.
export const LISTING_PHOTO_MAX_BYTES = 12 * 1024 * 1024;
const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
const IMAGE_TYPE = /^(image\/(jpeg|png|webp|heic|heif)|)$/i;

export type PickedPhotoFile = { name: string; type: string; size: number };

export function isListingPhoto(file: PickedPhotoFile): boolean {
  if (file.size <= 0 || file.size > LISTING_PHOTO_MAX_BYTES) return false;
  if (IMAGE_EXT.test(file.name)) return true;
  return Boolean(file.type) && IMAGE_TYPE.test(file.type) && file.type.startsWith('image/');
}

export function photoSkipReason(file: PickedPhotoFile): string | null {
  if (file.size > LISTING_PHOTO_MAX_BYTES) return `${file.name} is over 12 MB`;
  if (!isListingPhoto(file)) return `${file.name} is not a JPG, PNG, WEBP, or HEIC photo`;
  return null;
}

/** Keep file-name order so a folder of 01, 02, 03 stays in shooting order. */
export function sortPhotoFiles<T extends { name: string }>(files: T[]): T[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
}

export function takeListingPhotos<T extends PickedPhotoFile>(files: T[], alreadyHave: number, limit = LISTING_PHOTO_LIMIT): { accepted: T[]; skipped: string[]; leftover: number } {
  const skipped: string[] = [];
  const usable: T[] = [];
  for (const file of sortPhotoFiles(files)) {
    const reason = photoSkipReason(file);
    if (reason) skipped.push(reason);
    else usable.push(file);
  }
  const room = Math.max(0, limit - alreadyHave);
  return { accepted: usable.slice(0, room), skipped, leftover: Math.max(0, usable.length - room) };
}

export function movePhoto<T>(photos: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= photos.length || to >= photos.length) return photos;
  const next = [...photos];
  const [picked] = next.splice(from, 1);
  next.splice(to, 0, picked);
  return next;
}
