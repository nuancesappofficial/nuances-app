// Tapping a share receipt notification opens the shared image straight in the
// cropper (the one a right swipe opens), without showing the card stack. The tap can arrive before the
// share is imported into the cache, so the request waits here until the card
// shows up (or gives up after a while).
// Dependency-free so it can be unit-tested in plain Node.

export type ShareReceiptOpenRequest = {
  /** Cards created at or after this time came from the tapped share. */
  sharedAfterMs: number;
  expiresAtMs: number;
};

export type ShareReceiptCandidate = {
  id: string;
  createdAtMs: number;
  isImage: boolean;
  isDefaultExperienceCard?: boolean;
};

const REQUEST_LIFETIME_MS = 15_000;
// The receipt is posted as the share starts and the device clock can drift a little.
const CLOCK_SLACK_MS = 2_000;

let pending: ShareReceiptOpenRequest | null = null;
const listeners = new Set<() => void>();

/** expo-notifications reports the date in ms on iOS; guard against seconds. */
export function normalizeNotificationDateMs(date: number | null | undefined, nowMs: number): number {
  if (typeof date !== 'number' || !Number.isFinite(date) || date <= 0) return nowMs;
  return date < 1e12 ? date * 1000 : date;
}

export function requestShareReceiptOpen(notificationDateMs: number, nowMs: number = Date.now()): void {
  pending = {
    sharedAfterMs: notificationDateMs - CLOCK_SLACK_MS,
    expiresAtMs: nowMs + REQUEST_LIFETIME_MS,
  };
  listeners.forEach((listener) => listener());
}

export function getPendingShareReceiptOpen(nowMs: number = Date.now()): ShareReceiptOpenRequest | null {
  if (pending && pending.expiresAtMs < nowMs) pending = null;
  return pending;
}

export function clearPendingShareReceiptOpen(): void {
  pending = null;
}

export function subscribeShareReceiptOpen(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The image card to open: the newest image card from that share, which is the
 * top of the cache stack (the first shared item gets the newest created_at).
 * Returns null while it hasn't been imported yet.
 */
export function pickShareReceiptCard(
  candidates: readonly ShareReceiptCandidate[],
  request: ShareReceiptOpenRequest
): string | null {
  let best: ShareReceiptCandidate | null = null;
  for (const candidate of candidates) {
    if (!candidate.isImage || candidate.isDefaultExperienceCard) continue;
    if (candidate.createdAtMs < request.sharedAfterMs) continue;
    if (!best || candidate.createdAtMs > best.createdAtMs) best = candidate;
  }
  return best?.id ?? null;
}
