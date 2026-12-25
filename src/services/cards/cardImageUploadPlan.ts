/**
 * Shortest edge of the cloud copy, roughly a phone screen's width. Capping the
 * short edge keeps text sharp in tall screenshots while camera photos shrink.
 * The full-size original stays on the device.
 */
export const CARD_IMAGE_UPLOAD_MAX_SHORT_EDGE = 1200;

/** Resize action for expo-image-manipulator, or none when already small enough. */
export function cardImageUploadResize(
  width: number,
  height: number
): { resize: { width: number } | { height: number } }[] {
  if (Math.min(width, height) <= CARD_IMAGE_UPLOAD_MAX_SHORT_EDGE) return [];
  return width <= height
    ? [{ resize: { width: CARD_IMAGE_UPLOAD_MAX_SHORT_EDGE } }]
    : [{ resize: { height: CARD_IMAGE_UPLOAD_MAX_SHORT_EDGE } }];
}

/** Cards made from the same photo share one cloud file, named by its content. */
export function sharedCardImagePath(userId: string, contentMd5: string): string {
  return `${userId}/cards/img-${contentMd5}.jpg`;
}

/** Runs `upload` once per path; a failed upload is not remembered. */
export async function uploadOncePerPath(
  uploadedPaths: Set<string>,
  path: string,
  upload: () => Promise<void>
): Promise<void> {
  if (uploadedPaths.has(path)) return;
  await upload();
  uploadedPaths.add(path);
}
