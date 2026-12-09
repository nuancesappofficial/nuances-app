import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearPendingShareReceiptOpen,
  getPendingShareReceiptOpen,
  normalizeNotificationDateMs,
  pickShareReceiptCard,
  requestShareReceiptOpen,
  subscribeShareReceiptOpen,
} from './shareReceiptAutoOpen.ts';

const request = { sharedAfterMs: 1_000, expiresAtMs: 99_999 };

test('picks the newest image card from the share', () => {
  const id = pickShareReceiptCard(
    [
      { id: 'old', createdAtMs: 500, isImage: true },
      { id: 'second', createdAtMs: 2_000, isImage: true },
      { id: 'first', createdAtMs: 2_010, isImage: true },
    ],
    request
  );
  assert.equal(id, 'first');
});

test('ignores text cards, the demo card and cards from before the share', () => {
  const id = pickShareReceiptCard(
    [
      { id: 'text', createdAtMs: 3_000, isImage: false },
      { id: 'demo', createdAtMs: 3_000, isImage: true, isDefaultExperienceCard: true },
      { id: 'old', createdAtMs: 999, isImage: true },
    ],
    request
  );
  assert.equal(id, null);
});

test('normalizes notification dates given in seconds', () => {
  assert.equal(normalizeNotificationDateMs(1_765_000_000, 0), 1_765_000_000_000);
  assert.equal(normalizeNotificationDateMs(1_765_000_000_000, 0), 1_765_000_000_000);
  assert.equal(normalizeNotificationDateMs(undefined, 42), 42);
});

test('a request notifies listeners and expires', () => {
  let calls = 0;
  const unsubscribe = subscribeShareReceiptOpen(() => {
    calls += 1;
  });
  requestShareReceiptOpen(10_000, 10_000);
  assert.equal(calls, 1);
  assert.equal(getPendingShareReceiptOpen(10_001)?.sharedAfterMs, 8_000);
  assert.equal(getPendingShareReceiptOpen(10_000 + 15_001), null);
  requestShareReceiptOpen(10_000, 10_000);
  clearPendingShareReceiptOpen();
  assert.equal(getPendingShareReceiptOpen(10_001), null);
  unsubscribe();
});
