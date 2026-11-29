import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimUnsavedCards,
  getOptimisticCardIdentity,
  planSavedCardCorrections,
} from './optimisticCardSave.ts';
import {
  applyPendingTypoDecision,
  buildTypoDecisionPatch,
} from './typoDecision.ts';

const sentence = 'I recieved the package.';
const typoCard = {
  word: 'recieved',
  displayWord: 'recieved',
  typoSuggestion: 'received',
  sourceSentence: sentence,
};

test('a "did you mean" tap on the ghost card survives into the finished card', () => {
  // The tap happens while the card is still streaming, so the only place the
  // decision can live is the pending map; the finished card is built later
  // from the network response and knows nothing about the tap.
  const pending = new Map([
    ['recieved', buildTypoDecisionPatch(typoCard, true, 'received')],
  ]);
  const finished = applyPendingTypoDecision({ ...typoCard }, pending);

  assert.equal(finished.displayWord, 'received');
  assert.equal(finished.typoDecision, 'accepted');
});

test('a rejected suggestion keeps the typed word and hides the prompt', () => {
  const pending = new Map([
    ['recieved', buildTypoDecisionPatch(typoCard, false, 'received')],
  ]);
  const finished = applyPendingTypoDecision({ ...typoCard }, pending);

  assert.equal(finished.displayWord, 'recieved');
  assert.equal(finished.typoDecision, 'rejected');
});

test('accepting the suggestion after the card was saved does not save a second card', () => {
  const claimed = new Set();
  assert.equal(claimUnsavedCards([typoCard], claimed).length, 1);

  const accepted = {
    ...typoCard,
    ...buildTypoDecisionPatch(typoCard, true, 'received'),
  };
  assert.deepEqual(claimUnsavedCards([accepted], claimed), []);
});

test('accepting after save corrects the already-saved card instead', () => {
  const saved = new Map([
    [
      getOptimisticCardIdentity(typoCard),
      { cardId: 'card-1', targetWord: 'recieved', targetPhrase: undefined },
    ],
  ]);
  const accepted = {
    ...typoCard,
    ...buildTypoDecisionPatch(typoCard, true, 'received'),
  };

  assert.deepEqual(planSavedCardCorrections([accepted], saved), [
    { identity: getOptimisticCardIdentity(typoCard), cardId: 'card-1', targetWord: 'received', targetPhrase: undefined },
  ]);
  assert.deepEqual(planSavedCardCorrections([typoCard], saved), []);
});
