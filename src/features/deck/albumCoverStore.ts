import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { cardImageUploadResize } from '@services/cards/cardImageUploadPlan';
import { albumCoverRef } from './albumCloudData';
import { resolveAlbumCoverUri } from './albumCoverResolution';

const DOCUMENT_DIR = FileSystem.documentDirectory || '';

export const albumCoverFileUri = (ref: string) => `${DOCUMENT_DIR}${ref}`;

export async function ensureAlbumCoverDir(): Promise<void> {
  await FileSystem.makeDirectoryAsync(albumCoverFileUri('album-covers/'), {
    intermediates: true,
  }).catch(() => undefined);
}

export async function albumCoverExists(ref: string): Promise<boolean> {
  return (await FileSystem.getInfoAsync(albumCoverFileUri(ref))).exists;
}

/** Copies a photo into album-covers under its fingerprint; null when it is gone. */
export async function storeAlbumCover(uri: string): Promise<string | null> {
  const source = resolveAlbumCoverUri(uri) || uri;
  const info = await FileSystem.getInfoAsync(source, { md5: true });
  if (!info.exists || !info.md5) return null;
  const ref = albumCoverRef(info.md5);
  if (!(await albumCoverExists(ref))) {
    await ensureAlbumCoverDir();
    await FileSystem.copyAsync({ from: source, to: albumCoverFileUri(ref) });
  }
  return ref;
}

/** Keeps a picked cover on the phone and returns its file URI. */
export async function persistAlbumCoverImage(sourceUri: string): Promise<string> {
  const ref = await storeAlbumCover(sourceUri);
  return ref ? albumCoverFileUri(ref) : sourceUri;
}

/** The reduced cloud copy; the full-size photo stays on the phone. */
export async function compressAlbumCover(ref: string): Promise<ArrayBuffer> {
  const uri = albumCoverFileUri(ref);
  const probe = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const reduced = await ImageManipulator.manipulateAsync(
    probe.uri,
    cardImageUploadResize(probe.width, probe.height),
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
  );
  const base64 = await FileSystem.readAsStringAsync(reduced.uri, { encoding: 'base64' });
  const response = await fetch(`data:image/jpeg;base64,${base64}`);
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength) throw new Error('Album cover has no uploadable data');
  return bytes;
}
