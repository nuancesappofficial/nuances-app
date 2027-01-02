import assert from 'node:assert/strict';
import test from 'node:test';
import { WIN_BACK_NOTIFICATION_IDS, buildWinBackPlan } from './winBackNotification.ts';

const opened = new Date(2027, 0, 2, 9, 15).getTime();
const plan = (extra = {}) =>
  buildWinBackPlan({
    lastActiveAt: opened,
    now: opened,
    language: 'zh-TW',
    cards: [{ id: 'a', word: 'resilient' }, { id: 'b', word: 'give  up' }],
    cacheCount: 2,
    ...extra,
  });

test('lands at 20:00 local time, 3, 7, 14 and 30 days after the last open', () => {
  assert.deepEqual(
    plan().map(({ date }) => [date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()]),
    [[0, 5, 20, 0], [0, 9, 20, 0], [0, 16, 20, 0], [1, 1, 20, 0]]
  );
});

test('uses the user’s own words and notes', () => {
  const [d3, d7, d14, d30] = plan();
  assert.equal(d3.title, '還記得「resilient」嗎？');
  assert.equal(d3.cardId, 'a');
  assert.equal(d7.title, '還有 2 則筆記在等你');
  assert.equal(d7.target, 'cache');
  assert.equal(d14.cardId, 'b');
  assert.ok(d14.title.includes('give up'));
  assert.equal(d30.title, '跟「懶得查」說 bye bye！');
});

test('still invites users who saved nothing, without pointing at a card', () => {
  const empty = plan({ cards: [{ id: 'x', word: '  ' }], cacheCount: 0 });
  assert.equal(empty.length, 4);
  assert.ok(empty.every((item) => item.target === 'cache' && item.cardId === undefined));
});

test('a single card serves both word reminders', () => {
  const single = plan({ cards: [{ id: 'a', word: 'resilient' }] });
  assert.equal(single[0].cardId, 'a');
  assert.equal(single[2].cardId, 'a');
});

test('never schedules in the past', () => {
  const later = new Date(2027, 0, 10, 9, 0).getTime();
  assert.deepEqual(plan({ now: later }).map(({ day }) => day), [14, 30]);
});

test('every language has complete copy, and ids match the cancel list', () => {
  for (const language of ['zh-TW', 'zh-CN', 'en', 'ja', 'ko', 'es', 'fr']) {
    const items = plan({ language });
    assert.ok(items.every((item) => item.title.trim() && item.body.trim()), language);
    assert.deepEqual(items.map(({ id }) => id), WIN_BACK_NOTIFICATION_IDS);
  }
});
