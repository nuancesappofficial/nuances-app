import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCardQuizCopy, pickQuizCards, shortGloss } from './cardQuizNotification.ts';

const card = (id, extra = {}) => ({
  id,
  targetWord: 'resilient',
  definition: '有韌性',
  originalSentence: 'She stayed resilient after the setback.',
  ...extra,
});

test('meaning question', () => {
  assert.deepEqual(buildCardQuizCopy(card('a'), 'zh-TW', () => 0.9), {
    title: '「resilient」是什麼意思？',
    direction: 'meaning',
  });
});

test('english question', () => {
  assert.deepEqual(buildCardQuizCopy(card('a'), 'zh-TW', () => 0.1), {
    title: '「有韌性」的英文是？',
    direction: 'english',
  });
});

test('uses the phrase over the word', () => {
  const copy = buildCardQuizCopy(card('a', { targetWord: 'give', targetPhrase: 'give up' }), 'zh-TW', () => 0.9);
  assert.equal(copy.title, '「give up」是什麼意思？');
});

test('falls back to the meaning question without a usable gloss', () => {
  assert.equal(buildCardQuizCopy(card('a', { definition: '' }), 'zh-TW', () => 0.1).direction, 'meaning');
  assert.equal(buildCardQuizCopy(card('a', { definition: '在遭遇挫折之後仍然能夠迅速恢復並且繼續前進的能力' }), 'zh-TW', () => 0.1).direction, 'meaning');
});

test('no english question when the reply language is English', () => {
  const copy = buildCardQuizCopy(card('a', { definition: 'able to recover' }), 'en', () => 0.1);
  assert.equal(copy.title, 'What does “resilient” mean?');
});

test('short gloss keeps only the first sense', () => {
  assert.equal(shortGloss('微妙なニュアンス、微細な差異'), '微妙なニュアンス');
  assert.equal(shortGloss('matiz, diferencia sutil'), 'matiz');
  assert.equal(shortGloss('  '), null);
});

test('pick returns distinct cards and skips empty words', () => {
  const cards = [card('a'), card('b'), card('c', { targetWord: '  ' })];
  assert.deepEqual(pickQuizCards(cards, 3, () => 0).map((c) => c.id), ['a', 'b']);
});

test('pick avoids excluded cards when enough others exist', () => {
  const cards = [card('a'), card('b'), card('c')];
  assert.deepEqual(pickQuizCards(cards, 2, () => 0, new Set(['a'])).map((c) => c.id), ['b', 'c']);
});

test('pick reuses excluded cards when there are too few others', () => {
  assert.equal(pickQuizCards([card('a'), card('b')], 2, () => 0, new Set(['a'])).length, 2);
});
