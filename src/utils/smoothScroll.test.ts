import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextScrollTarget,
  normalizeWheelDelta,
  stepSmoothScroll,
} from './smoothScroll';

test('normalizeWheelDelta scales line and page delta modes', () => {
  assert.equal(normalizeWheelDelta(100, 0, 900), 100);
  assert.equal(normalizeWheelDelta(3, 1, 900), 96);
  assert.equal(normalizeWheelDelta(1, 2, 900), 900);
});

test('computeNextScrollTarget slows wheel travel and clamps to bounds', () => {
  const next = computeNextScrollTarget(100, 300, 0, 900, 2000, 0.62);
  assert.equal(next, 286);

  assert.equal(computeNextScrollTarget(1950, 300, 0, 900, 2000, 0.62), 2000);
  assert.equal(computeNextScrollTarget(20, -300, 0, 900, 2000, 0.62), 0);
});

test('stepSmoothScroll eases smoothly toward target and finishes within threshold', () => {
  const step1 = stepSmoothScroll(0, 200, 0.1, 0.35);
  assert.equal(step1.nextY, 20);
  assert.equal(step1.done, false);

  const doneStep = stepSmoothScroll(199.8, 200, 0.1, 0.35);
  assert.equal(doneStep.nextY, 200);
  assert.equal(doneStep.done, true);
});
