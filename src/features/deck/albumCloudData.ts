import type { DeckAlbum } from '../../components/UI/DeckScreenUI/deckTypes';
import type { DeckAlbumPreferences } from './albums';
import { foldCustomAlbumOverrides } from './albumAppearanceSettings';

const COVER_REF = /^album-covers\/[0-9a-f]{32}\.jpg$/;

const isRemoteCover = (uri: string) => /^(https?:\/\/|asset:)/.test(uri);

/** Covers are named by content, so the name is the same on every phone. */
export const albumCoverRef = (contentMd5: string) => `album-covers/${contentMd5}.jpg`;

/** 'album-covers/<fingerprint>.jpg', or null when the cover has no such name yet. */
export function portableCoverRef(uri: string): string | null {
  const start = uri.lastIndexOf('album-covers/');
  const ref = start === -1 ? '' : uri.slice(start);
  return COVER_REF.test(ref) ? ref : null;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

function stringMap(value: unknown): Record<string, string> {
  const entries = Object.entries(asRecord(value)).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  );
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Rewrites every cover; returning null removes that cover. */
export function mapAlbumCovers(
  prefs: DeckAlbumPreferences,
  map: (uri: string) => string | null
): DeckAlbumPreferences {
  return {
    ...prefs,
    customAlbums: prefs.customAlbums.map(({ coverImageUri, ...album }) => {
      const cover = coverImageUri ? map(coverImageUri) : null;
      return cover ? { ...album, coverImageUri: cover } : album;
    }),
    albumCoverOverrides: Object.fromEntries(
      Object.entries(prefs.albumCoverOverrides).flatMap(([id, uri]) => {
        const cover = uri ? map(uri) : null;
        return cover ? [[id, cover]] : [];
      })
    ),
  };
}

export function albumCoverUris(prefs: DeckAlbumPreferences): string[] {
  const uris = [
    ...prefs.customAlbums.map((album) => album.coverImageUri),
    ...Object.values(prefs.albumCoverOverrides),
  ];
  return [...new Set(uris.filter((uri): uri is string => Boolean(uri)))];
}

export const albumCoverRefs = (prefs: DeckAlbumPreferences): string[] => [
  ...new Set(albumCoverUris(prefs).map(portableCoverRef).filter((ref) => ref !== null)),
];

/**
 * Album settings in the one shape used for the cloud and for comparisons: no
 * phone-specific paths, no card previews, stable key order.
 */
export function toCloudAlbumData(
  value: unknown,
  coverWithoutRef: (uri: string) => string | null = () => null
): DeckAlbumPreferences {
  const raw = asRecord(value);
  const customAlbums = (Array.isArray(raw.customAlbums) ? raw.customAlbums : [])
    .map(asRecord)
    .filter((album) => typeof album.id === 'string' && typeof album.name === 'string')
    .map(
      (album): DeckAlbum => ({
        id: album.id as string,
        name: album.name as string,
        emoji: typeof album.emoji === 'string' ? album.emoji : '',
        color: typeof album.color === 'string' ? album.color : '',
        ...(typeof album.coverImageUri === 'string'
          ? { coverImageUri: album.coverImageUri }
          : {}),
        cardIds: [],
        wordCount: 0,
        latestCards: [],
      })
    );
  const { prefs } = foldCustomAlbumOverrides({
    customAlbums,
    albumNameOverrides: stringMap(raw.albumNameOverrides),
    albumEmojiOverrides: stringMap(raw.albumEmojiOverrides),
    albumColorOverrides: stringMap(raw.albumColorOverrides),
    albumCoverOverrides: stringMap(raw.albumCoverOverrides),
    deletedAlbumIds: (Array.isArray(raw.deletedAlbumIds) ? raw.deletedAlbumIds : []).filter(
      (id): id is string => typeof id === 'string'
    ),
  });
  // Rebuild custom albums so folded values keep the same key order too.
  const ordered = prefs.customAlbums.map(
    ({ id, name, emoji, color, coverImageUri }): DeckAlbum => ({
      id,
      name,
      emoji,
      color,
      ...(coverImageUri ? { coverImageUri } : {}),
      cardIds: [],
      wordCount: 0,
      latestCards: [],
    })
  );
  return mapAlbumCovers({ ...prefs, customAlbums: ordered }, (uri) =>
    isRemoteCover(uri) ? uri : (portableCoverRef(uri) ?? coverWithoutRef(uri))
  );
}

/** For spotting real edits; a moved app folder alone is not one. */
export const comparableAlbumData = (value: unknown) =>
  toCloudAlbumData(value, (uri) => uri.slice(uri.lastIndexOf('/') + 1));

export const needsCoverRef = (uri: string) => !isRemoteCover(uri) && !portableCoverRef(uri);

export const sameAlbumData = (a: DeckAlbumPreferences, b: DeckAlbumPreferences) =>
  JSON.stringify(a) === JSON.stringify(b);

export function isBlankAlbumData(prefs: DeckAlbumPreferences): boolean {
  return (
    prefs.customAlbums.length === 0 &&
    prefs.deletedAlbumIds.length === 0 &&
    [
      prefs.albumNameOverrides,
      prefs.albumEmojiOverrides,
      prefs.albumColorOverrides,
      prefs.albumCoverOverrides,
    ].every((map) => Object.keys(map).length === 0)
  );
}

/** Keeps every album from both sides; `preferred` wins where they disagree. */
export function unionAlbumData(
  preferred: DeckAlbumPreferences,
  other: DeckAlbumPreferences
): DeckAlbumPreferences {
  const preferredIds = new Set(preferred.customAlbums.map((album) => album.id));
  return toCloudAlbumData({
    customAlbums: [
      ...preferred.customAlbums,
      ...other.customAlbums.filter((album) => !preferredIds.has(album.id)),
    ],
    albumNameOverrides: { ...other.albumNameOverrides, ...preferred.albumNameOverrides },
    albumEmojiOverrides: { ...other.albumEmojiOverrides, ...preferred.albumEmojiOverrides },
    albumColorOverrides: { ...other.albumColorOverrides, ...preferred.albumColorOverrides },
    albumCoverOverrides: { ...other.albumCoverOverrides, ...preferred.albumCoverOverrides },
    deletedAlbumIds: [...new Set([...preferred.deletedAlbumIds, ...other.deletedAlbumIds])],
  });
}

/**
 * `next` is about to replace the settings on this phone. An album left without
 * a cover keeps the one it has here if the cloud never received it: its absence
 * there means a failed backup, not a removal.
 */
export function keepUnsentCovers(
  next: DeckAlbumPreferences,
  local: DeckAlbumPreferences,
  unsentRefs: string[]
): DeckAlbumPreferences {
  const { prefs } = foldCustomAlbumOverrides(local);
  const unsent = (uri?: string) =>
    uri && (needsCoverRef(uri) || unsentRefs.includes(portableCoverRef(uri) ?? ''))
      ? uri
      : undefined;
  const customCovers = new Map(
    prefs.customAlbums.map((album) => [album.id, unsent(album.coverImageUri)])
  );
  return {
    ...next,
    customAlbums: next.customAlbums.map((album) => {
      const cover = album.coverImageUri ?? customCovers.get(album.id);
      return cover ? { ...album, coverImageUri: cover } : album;
    }),
    albumCoverOverrides: {
      ...Object.fromEntries(
        Object.entries(prefs.albumCoverOverrides).filter(([, uri]) => unsent(uri))
      ),
      ...next.albumCoverOverrides,
    },
  };
}

export type AlbumCloudRow = { data: DeckAlbumPreferences; updatedAt: string };
export type AlbumSyncMeta = {
  /** Cloud revision this phone last matched; null until the first sync. */
  syncedRevision: string | null;
  /** Set while an edit on this phone is waiting to be uploaded. */
  changedAt: string | null;
  /** Cloud covers to delete once nothing refers to them. */
  staleCovers: string[];
  /** Covers used here whose upload failed; retried on every sync. */
  unsentCovers: string[];
};

export type AlbumSyncPlan =
  | { action: 'none' }
  | { action: 'download' }
  | { action: 'upload'; data: DeckAlbumPreferences };

export function planAlbumSync(
  local: DeckAlbumPreferences,
  meta: AlbumSyncMeta,
  cloud: AlbumCloudRow | null
): AlbumSyncPlan {
  if (!cloud) {
    return isBlankAlbumData(local) ? { action: 'none' } : { action: 'upload', data: local };
  }
  if (meta.syncedRevision === cloud.updatedAt) {
    return meta.changedAt ? { action: 'upload', data: local } : { action: 'none' };
  }
  // From here on the cloud holds something this phone has never seen.
  if (isBlankAlbumData(local)) return { action: 'download' };
  const localIsNewer =
    meta.changedAt !== null && Date.parse(meta.changedAt) > Date.parse(cloud.updatedAt);
  if (!meta.syncedRevision) {
    // First sync of a phone that already had albums: lose nothing on either side.
    const merged = localIsNewer
      ? unionAlbumData(local, cloud.data)
      : unionAlbumData(cloud.data, local);
    return sameAlbumData(merged, cloud.data)
      ? { action: 'download' }
      : { action: 'upload', data: merged };
  }
  return localIsNewer ? { action: 'upload', data: local } : { action: 'download' };
}
