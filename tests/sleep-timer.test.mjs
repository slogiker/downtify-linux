import test from 'node:test';
import assert from 'node:assert/strict';
import { createSleepTimer } from '../src/player/sleepTimer.ts';

test('expires once and clears the deadline', () => {
  const t = createSleepTimer();
  t.start(15, 1000);
  assert.equal(t.deadline(), 901000);
  assert.equal(t.expire(900999), false);
  assert.equal(t.expire(905000), true);
  assert.equal(t.deadline(), null);
  assert.equal(t.expire(905001), false);
});

test('replacing or cancelling prevents the old deadline from expiring', () => {
  const t = createSleepTimer();
  t.start(15, 0);
  t.start(30, 0);
  assert.equal(t.expire(900000), false);
  t.cancel();
  assert.equal(t.expire(1800000), false);
});
