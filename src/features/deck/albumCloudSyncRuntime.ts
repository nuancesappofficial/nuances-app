import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { getCurrentSessionUserId } from '@services/auth/userIdentity';
import { logDiagnosticEvent } from '@services/logging/diagnosticsLog';
import { supabase } from '@services/supabase/client';
import { createAlbumCloudSync } from './albumCloudSync';
import {
  albumCoverExists,
  albumCoverFileUri,
  compressAlbumCover,
  ensureAlbumCoverDir,
  storeAlbumCover,
} from './albumCoverStore';

const TABLE = 'album_preferences';
const BUCKET = 'cached-images';
const UPLOAD_DELAY_MS = 1500;

let notifyReplaced: (userId: string) => Promise<void> = async () => undefined;
export function setAlbumPreferencesReplacedHandler(handler: typeof notifyReplaced): void {
  notifyReplaced = handler;
}

const reportedCoverSkips = new Set<string>();

export const albumCloudSync = createAlbumCloudSync({
  storage: {
    getItem: (key) => AsyncStorage.getItem(key),
    multiSet: (entries) => AsyncStorage.multiSet(entries),
  },
  cloud: {
    async read(userId) {
      const { data, error } = await supabase
        .from(TABLE)
        .select('data, updated_at')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data ? { data: data.data, updatedAt: data.updated_at } : null;
    },
    async write(userId, data, updatedAt, expected) {
      if (expected === null) {
        const { data: row, error } = await supabase
          .from(TABLE)
          .insert({ user_id: userId, data, updated_at: updatedAt })
          .select('updated_at')
          .single();
        if (error?.code === '23505') return null;
        if (error) throw error;
        return row.updated_at;
      }
      const { data: rows, error } = await supabase
        .from(TABLE)
        .update({ data, updated_at: updatedAt })
        .eq('user_id', userId)
        .eq('updated_at', expected)
        .select('updated_at');
      if (error) throw error;
      return rows[0]?.updated_at ?? null;
    },
    async uploadCover(userId, ref, bytes) {
      const { error } = await supabase.storage.from(BUCKET).upload(`${userId}/${ref}`, bytes, {
        cacheControl: '3600',
        contentType: 'image/jpeg',
        upsert: true,
      });
      if (error) throw error;
    },
    async downloadCover(userId, ref) {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(`${userId}/${ref}`, 600);
      if (error) throw error;
      await ensureAlbumCoverDir();
      const target = albumCoverFileUri(ref);
      const partial = `${target}.part`;
      const result = await FileSystem.downloadAsync(data.signedUrl, partial);
      if (result.status !== 200) {
        await FileSystem.deleteAsync(partial, { idempotent: true });
        throw new Error(`Album cover download returned ${result.status}`);
      }
      await FileSystem.moveAsync({ from: partial, to: target });
    },
    async deleteCovers(userId, refs) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .remove(refs.map((ref) => `${userId}/${ref}`));
      if (error) throw error;
    },
  },
  covers: {
    exists: albumCoverExists,
    store: storeAlbumCover,
    compress: compressAlbumCover,
  },
  activeUserId: getCurrentSessionUserId,
  now: () => Date.now(),
  onLocalReplaced: (userId) => notifyReplaced(userId),
  onCoverSkipped: (userId, stage, error) => {
    const message = error instanceof Error ? error.message : String(error);
    // Retried on every foreground; one report per launch is enough.
    const report = `${userId}:${stage}:${message}`;
    if (reportedCoverSkips.has(report)) return;
    reportedCoverSkips.add(report);
    void logDiagnosticEvent({
      severity: 'warn',
      category: 'sync',
      event: 'album_cover_backup_skipped',
      message,
      context: { stage },
      userId,
    });
  },
});

/** Never rejects: a failed sync stays pending for the next save, launch or foreground. */
export async function syncAlbumPreferences(userId: string): Promise<void> {
  try {
    await albumCloudSync.sync(userId);
  } catch (error) {
    console.warn('[AlbumCloudSync] sync remains pending:', error);
  }
}

const uploadTimers = new Map<string, ReturnType<typeof setTimeout>>();
export function scheduleAlbumPreferencesSync(userId: string): void {
  clearTimeout(uploadTimers.get(userId));
  uploadTimers.set(
    userId,
    setTimeout(() => {
      uploadTimers.delete(userId);
      void syncAlbumPreferences(userId);
    }, UPLOAD_DELAY_MS)
  );
}
