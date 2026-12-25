import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  cardImageUploadResize,
  sharedCardImagePath,
  uploadOncePerPath,
} from './cardImageUploadPlan.ts';

test('camera originals are capped at 1200px on the shortest edge', () => {
  assert.deepEqual(cardImageUploadResize(4032, 3024), [{ resize: { height: 1200 } }]);
  assert.deepEqual(cardImageUploadResize(3024, 4032), [{ resize: { width: 1200 } }]);
});

test('phone screenshots keep their full width so text stays sharp', () => {
  assert.deepEqual(cardImageUploadResize(1179, 2556), []);
  assert.deepEqual(cardImageUploadResize(1080, 2400), []);
});

test('small images are never upscaled', () => {
  assert.deepEqual(cardImageUploadResize(1200, 900), []);
  assert.deepEqual(cardImageUploadResize(320, 200), []);
});

test('the upload queue applies the resize', () => {
  const source = readFileSync(new URL('./cardImageCloudQueue.ts', import.meta.url), 'utf8');
  assert.match(source, /cardImageUploadResize\(probe\.width, probe\.height\)/);
});

test('53 cards from one photo upload one file', async () => {
  const uploaded = new Set();
  const stored = [];
  for (let card = 0; card < 53; card += 1) {
    const path = sharedCardImagePath('user-a', 'same-md5');
    await uploadOncePerPath(uploaded, path, async () => { stored.push(path); });
  }
  assert.deepEqual(stored, ['user-a/cards/img-same-md5.jpg']);
});

test('different photos and different users never share a file', () => {
  assert.notEqual(sharedCardImagePath('user-a', 'x'), sharedCardImagePath('user-a', 'y'));
  assert.notEqual(sharedCardImagePath('user-a', 'x'), sharedCardImagePath('user-b', 'x'));
});

test('a failed upload is retried by the next card', async () => {
  const uploaded = new Set();
  await assert.rejects(uploadOncePerPath(uploaded, 'p', async () => { throw new Error('offline'); }));
  let retried = false;
  await uploadOncePerPath(uploaded, 'p', async () => { retried = true; });
  assert.equal(retried, true);
});

test('the upload queue names files by content, not by card', () => {
  const source = readFileSync(new URL('./cardImageCloudQueue.ts', import.meta.url), 'utf8');
  assert.match(source, /sharedCardImagePath\(job\.userId, sourceInfo\.md5\)/);
  assert.doesNotMatch(source, /cards\/\$\{job\.cardId\}/);
});
