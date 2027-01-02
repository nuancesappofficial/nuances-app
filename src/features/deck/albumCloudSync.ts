import {
  albumCoverRefs,
  albumCoverUris,
  comparableAlbumData,
  isBlankAlbumData,
  keepUnsentCovers,
  mapAlbumCovers,
  needsCoverRef,
  planAlbumSync,
  portableCoverRef,
  sameAlbumData,
  toCloudAlbumData,
  type AlbumCloudRow,
  type AlbumSyncMeta,
} from './albumCloudData';
import type { DeckAlbumPreferences } from './albums';

const PREFS_KEY = 'deck_album_preferences_v1';
const META_KEY = 'deck_album_cloud_sync_v1';
const MAX_ROUNDS = 3;

export type AlbumCloudSyncDeps = {
  storage: {
    getItem(key: string): Promise<string | null>;
    multiSet(entries: [string, string][]): Promise<void>;
  };
  cloud: {
    /** Null only when the server confirmed there is no row; throws otherwise. */
    read(userId: string): Promise<{ data: unknown; updatedAt: string } | null>;
    /** Saves over `expected` only. Null when another phone saved first. */
    write(
      userId: string,
      data: DeckAlbumPreferences,
      updatedAt: string,
      expected: string | null
    ): Promise<string | null>;
    uploadCover(userId: string, ref: string, bytes: ArrayBuffer): Promise<void>;
    downloadCover(userId: string, ref: string): Promise<void>;
    deleteCovers(userId: string, refs: string[]): Promise<void>;
  };
  covers: {
    exists(ref: string): Promise<boolean>;
    /** Copies a cover to its content-based name; null when the file is gone. */
    store(uri: string): Promise<string | null>;
    /** The reduced JPEG for the cloud. Throws when the photo cannot be read. */
    compress(ref: string): Promise<ArrayBuffer>;
  };
  activeUserId(): Promise<string | null>;
  now(): number;
  /** Called after sync replaced the settings on this phone. */
  onLocalReplaced(userId: string): Promise<void>;
  /** A cover that could not be backed up; it stays on this phone. */
  onCoverSkipped?(userId: string, stage: 'name' | 'compress', error: unknown): void;
};

const union = (...lists: string[][]) => [...new Set(lists.flat())];
const without = (list: string[], removed: string[]) =>
  list.filter((item) => !removed.includes(item));

export function createAlbumCloudSync(deps: AlbumCloudSyncDeps) {
  const locks = new Map<string, Promise<unknown>>();
  const running = new Map<string, Promise<void>>();
  const queued = new Map<string, Promise<void>>();

  function locked<T>(userId: string, work: () => Promise<T>): Promise<T> {
    const result = (locks.get(userId) ?? Promise.resolve()).then(work, work);
    locks.set(userId, result.catch(() => undefined));
    return result;
  }

  async function assertActiveAccount(userId: string): Promise<void> {
    if ((await deps.activeUserId()) !== userId) {
      throw new Error('Account changed during album sync');
    }
  }

  async function readLocal(userId: string) {
    const raw = await deps.storage.getItem(`${PREFS_KEY}:${userId}`);
    const rawMeta = await deps.storage.getItem(`${META_KEY}:${userId}`);
    const prefs = parseOrNull(raw) as DeckAlbumPreferences | null;
    const savedMeta = parseOrNull(rawMeta) as Partial<AlbumSyncMeta> | null;
    const meta: AlbumSyncMeta = {
      // Settings that are gone or unreadable were not cleared by the user, so
      // this phone starts over and takes the cloud copy.
      syncedRevision: (prefs && savedMeta?.syncedRevision) || null,
      changedAt: (prefs && savedMeta?.changedAt) || null,
      staleCovers: savedMeta?.staleCovers ?? [],
      unsentCovers: savedMeta?.unsentCovers ?? [],
    };
    return { prefs, meta };
  }

  function writeLocal(
    userId: string,
    meta: AlbumSyncMeta,
    prefs?: DeckAlbumPreferences
  ): Promise<void> {
    const entries: [string, string][] = [[`${META_KEY}:${userId}`, JSON.stringify(meta)]];
    if (prefs) entries.push([`${PREFS_KEY}:${userId}`, JSON.stringify(prefs)]);
    return deps.storage.multiSet(entries);
  }

  const patchMeta = (userId: string, patch: (meta: AlbumSyncMeta) => AlbumSyncMeta) =>
    locked(userId, async () => writeLocal(userId, patch((await readLocal(userId)).meta)));

  /** Saves on the phone and marks a real edit as waiting for upload. */
  function saveLocal(
    userId: string,
    payload: DeckAlbumPreferences,
    options: { mayClear: boolean }
  ): Promise<{ saved: boolean; changed: boolean }> {
    return locked(userId, async () => {
      const { prefs, meta } = await readLocal(userId);
      const before = comparableAlbumData(prefs);
      const after = comparableAlbumData(payload);
      const changed = !sameAlbumData(before, after);
      if (changed && isBlankAlbumData(after) && !options.mayClear) {
        return { saved: false, changed: false };
      }
      const previousTimes = [meta.changedAt, meta.syncedRevision].flatMap((time) =>
        time ? [Date.parse(time) + 1] : []
      );
      await writeLocal(
        userId,
        changed
          ? {
              ...meta,
              changedAt: new Date(Math.max(deps.now(), ...previousTimes)).toISOString(),
            }
          : meta,
        payload
      );
      return { saved: true, changed };
    });
  }

  /** Older covers have random names; give them content-based ones. */
  async function nameCoversByContent(userId: string): Promise<void> {
    const { prefs } = await readLocal(userId);
    if (!prefs) return;
    const refs = new Map<string, string>();
    for (const uri of albumCoverUris(normalized(prefs)).filter(needsCoverRef)) {
      try {
        const ref = await deps.covers.store(uri);
        if (ref) refs.set(uri, ref);
        else deps.onCoverSkipped?.(userId, 'name', new Error('Cover file not found'));
      } catch (error) {
        deps.onCoverSkipped?.(userId, 'name', error);
      }
    }
    if (refs.size === 0) return;
    await locked(userId, async () => {
      const current = await readLocal(userId);
      if (!current.prefs) return;
      await writeLocal(
        userId,
        current.meta,
        mapAlbumCovers(normalized(current.prefs), (uri) => refs.get(uri) ?? uri)
      );
    });
    await deps.onLocalReplaced(userId);
  }

  async function downloadMissingCovers(userId: string, refs: string[]): Promise<void> {
    await Promise.all(
      refs.map(async (ref) => {
        try {
          if (!(await deps.covers.exists(ref))) await deps.cloud.downloadCover(userId, ref);
        } catch (error) {
          console.warn('[AlbumCloudSync] cover download will be retried:', error);
        }
      })
    );
  }

  /** Returns the covers the cloud settings may refer to. */
  async function uploadCovers(
    userId: string,
    refs: string[],
    alreadyInCloud: string[]
  ): Promise<string[]> {
    const available = refs.filter((ref) => alreadyInCloud.includes(ref));
    for (const ref of without(refs, alreadyInCloud)) {
      let bytes: ArrayBuffer;
      try {
        bytes = await deps.covers.compress(ref);
      } catch (error) {
        // One unreadable photo must not hold back all album settings.
        console.warn('[AlbumCloudSync] cover left out of the backup:', error);
        deps.onCoverSkipped?.(userId, 'compress', error);
        continue;
      }
      // Remember it first, so a cover whose settings never land is cleaned up.
      await patchMeta(userId, (meta) => ({
        ...meta,
        staleCovers: union(meta.staleCovers, [ref]),
      }));
      await assertActiveAccount(userId);
      await deps.cloud.uploadCover(userId, ref, bytes);
      available.push(ref);
    }
    return available;
  }

  async function deleteStaleCovers(userId: string, inUse: string[]): Promise<void> {
    const { meta } = await readLocal(userId);
    if (meta.staleCovers.length === 0) return;
    const unused = without(meta.staleCovers, inUse);
    if (unused.length > 0) {
      await assertActiveAccount(userId);
      try {
        await deps.cloud.deleteCovers(userId, unused);
      } catch (error) {
        console.warn('[AlbumCloudSync] cover cleanup will be retried:', error);
        return;
      }
    }
    await patchMeta(userId, (current) => ({
      ...current,
      staleCovers: without(current.staleCovers, meta.staleCovers),
    }));
  }

  async function syncOnce(userId: string): Promise<'done' | 'again'> {
    await assertActiveAccount(userId);
    await nameCoversByContent(userId);
    const row = await deps.cloud.read(userId);
    await assertActiveAccount(userId);
    const cloud: AlbumCloudRow | null = row && {
      data: toCloudAlbumData(row.data),
      updatedAt: row.updatedAt,
    };
    const cloudCovers = cloud ? albumCoverRefs(cloud.data) : [];

    const { prefs, meta } = await readLocal(userId);
    const local = toCloudAlbumData(prefs);
    const localBefore = comparableAlbumData(prefs);
    let plan = planAlbumSync(local, meta, cloud);
    const localCovers = albumCoverRefs(local);

    let retried: string[] | null = null;
    if (plan.action === 'none' && cloud && without(localCovers, cloudCovers).length > 0) {
      // Nothing was edited, but an earlier cover upload failed. Try it again.
      retried = await uploadCovers(userId, localCovers, cloudCovers);
      if (without(retried, cloudCovers).length > 0) plan = { action: 'upload', data: local };
    }

    if (plan.action === 'none') {
      await downloadMissingCovers(userId, cloudCovers);
      await deleteStaleCovers(userId, cloudCovers);
      return 'done';
    }

    let finalData = cloud?.data ?? local;
    let revision = cloud?.updatedAt ?? null;
    if (plan.action === 'upload') {
      const available =
        retried ?? (await uploadCovers(userId, albumCoverRefs(plan.data), cloudCovers));
      finalData = mapAlbumCovers(plan.data, (uri) => {
        const ref = portableCoverRef(uri);
        return !ref || available.includes(ref) ? uri : null;
      });
      await assertActiveAccount(userId);
      revision = await deps.cloud.write(
        userId,
        finalData,
        meta.changedAt ?? new Date(deps.now()).toISOString(),
        cloud?.updatedAt ?? null
      );
      if (!revision) return 'again';
    }
    const finalCovers = albumCoverRefs(finalData);
    const replacesLocal =
      plan.action === 'download' || !sameAlbumData(plan.data, local);
    if (replacesLocal) await downloadMissingCovers(userId, finalCovers);
    await assertActiveAccount(userId);

    const outcome = await locked(userId, async () => {
      const current = await readLocal(userId);
      const staleCovers = without(union(current.meta.staleCovers, cloudCovers), finalCovers);
      // An earlier failure, or on a first sync any cover the cloud lacks.
      const unsentCovers = without(
        plan.action === 'upload' ? localCovers : meta.unsentCovers,
        finalCovers
      );
      const editedMeanwhile = !sameAlbumData(comparableAlbumData(current.prefs), localBefore);
      if (replacesLocal && editedMeanwhile) {
        // Do not overwrite the new edit; merge again with it included.
        await writeLocal(userId, { ...current.meta, staleCovers });
        return 'again' as const;
      }
      await writeLocal(
        userId,
        {
          syncedRevision: revision,
          changedAt: editedMeanwhile ? current.meta.changedAt : null,
          staleCovers,
          unsentCovers,
        },
        replacesLocal && current.prefs
          ? keepUnsentCovers(finalData, normalized(current.prefs), unsentCovers)
          : replacesLocal
            ? finalData
            : undefined
      );
      return editedMeanwhile ? ('again' as const) : ('done' as const);
    });
    if (replacesLocal && outcome === 'done') await deps.onLocalReplaced(userId);
    await deleteStaleCovers(userId, finalCovers);
    return outcome;
  }

  async function run(userId: string): Promise<void> {
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      if ((await syncOnce(userId)) === 'done') return;
    }
    throw new Error('Album settings kept changing during sync');
  }

  /** Rejects on failure; anything unsent stays marked and goes out next time. */
  function sync(userId: string): Promise<void> {
    const waiting = queued.get(userId);
    if (waiting) return waiting;
    const start = (): Promise<void> => {
      queued.delete(userId);
      const work = run(userId).finally(() => {
        if (running.get(userId) === work) running.delete(userId);
      });
      running.set(userId, work);
      return work;
    };
    const current = running.get(userId);
    if (!current) return start();
    const next = current.then(start, start);
    queued.set(userId, next);
    return next;
  }

  return { saveLocal, sync };
}

function parseOrNull(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Fills in fields that very old saved settings may lack. */
function normalized(prefs: DeckAlbumPreferences): DeckAlbumPreferences {
  return {
    ...prefs,
    customAlbums: Array.isArray(prefs.customAlbums) ? prefs.customAlbums : [],
    albumNameOverrides: prefs.albumNameOverrides ?? {},
    albumEmojiOverrides: prefs.albumEmojiOverrides ?? {},
    albumColorOverrides: prefs.albumColorOverrides ?? {},
    albumCoverOverrides: prefs.albumCoverOverrides ?? {},
  };
}
