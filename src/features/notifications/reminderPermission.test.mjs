import assert from 'node:assert/strict';
import test from 'node:test';

import { isNotificationRefusalFinal } from './reminderPermission.ts';

test('Android reporting denied before the first ask is not a refusal', () => {
  assert.equal(isNotificationRefusalFinal({ status: 'denied', canAskAgain: true }), false);
});

test('a refusal that cannot be asked again is final', () => {
  assert.equal(isNotificationRefusalFinal({ status: 'denied', canAskAgain: false }), true);
});

test('not asked yet (iOS) is not a refusal', () => {
  assert.equal(isNotificationRefusalFinal({ status: 'undetermined', canAskAgain: true }), false);
});
