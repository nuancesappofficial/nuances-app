import assert from 'node:assert/strict';
import test from 'node:test';

import {
  advanceFirstRunJourney,
  createFirstRunJourney,
  getFirstRunTutorialStartTab,
  resolveTutorialResumePoint,
  shouldOpenReviewCompletionPaywall,
  shouldOpenStarterPaywall,
} from './firstRunJourney.ts';

test('a new user completes onboarding, directly entering the interactive tutorial', () => {
  let journey = createFirstRunJourney();

  assert.equal(journey.stage, 'onboarding');

  journey = advanceFirstRunJourney(journey, 'onboarding-completed');
  assert.equal(journey.stage, 'tutorial');
  assert.equal(getFirstRunTutorialStartTab(journey), 'cache');

  journey = advanceFirstRunJourney(journey, 'tutorial-completed');
  assert.equal(journey.stage, 'app');
});

test('a legacy or manual video tour completion still advances to tutorial', () => {
  const journey = advanceFirstRunJourney(
    { stage: 'video-tour' },
    'video-tour-completed'
  );
  assert.equal(journey.stage, 'tutorial');
  assert.equal(getFirstRunTutorialStartTab(journey), 'cache');
});

test('the tutorial never opens a membership paywall for card generation', () => {
  assert.equal(
    shouldOpenStarterPaywall({
      isTutorial: true,
      tourStep: 'IDLE',
    }),
    false,
  );
});

test('normal card generation opens the paywall when the backend limit is reached', () => {
  assert.equal(
    shouldOpenStarterPaywall({
      isTutorial: false,
      tourStep: 'IDLE',
    }),
    true,
  );
});

test('finishing the tutorial quiz never opens a paywall', () => {
  assert.equal(
    shouldOpenReviewCompletionPaywall({
      isTutorial: true,
      isScreenshotDemo: false,
    }),
    false,
  );
});

test('skipping or completing the tutorial advances the journey directly to the app stage', () => {
  let journey = createFirstRunJourney();
  journey = advanceFirstRunJourney(journey, 'onboarding-completed');
  assert.equal(journey.stage, 'tutorial');

  journey = advanceFirstRunJourney(journey, 'tutorial-completed');
  assert.equal(journey.stage, 'app');
});

test('an interrupted tutorial resumes at the quiz only once the demo card is saved', () => {
  assert.equal(
    resolveTutorialResumePoint({ inProgress: true, hasSavedCard: false }),
    'beginning'
  );
  assert.equal(
    resolveTutorialResumePoint({ inProgress: true, hasSavedCard: true }),
    'quiz'
  );
});

test('a finished or skipped tutorial never resumes', () => {
  assert.equal(
    resolveTutorialResumePoint({ inProgress: false, hasSavedCard: true }),
    null
  );
});
