/**
 * iOS can move the app's data folder on every update, so a saved absolute path
 * goes stale even though the file is still there. Only the file name is stable.
 */
export function cardImageFileName(storedPath: string): string {
  const clean = storedPath.trim().split('?')[0] || '';
  return clean.slice(clean.lastIndexOf('/') + 1);
}

/** Card files are named `<cardId>.<ext>`; finds one no longer in the saved map. */
export function findCardImageFileName(
  fileNames: readonly string[],
  cardId: string
): string | null {
  return fileNames.find((name) => name.startsWith(`${cardId}.`)) ?? null;
}
