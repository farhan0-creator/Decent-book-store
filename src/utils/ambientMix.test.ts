import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_PRESETS,
  clampAudioLevel,
  computeAudioVolume,
  formatTimerClock,
  matchAmbientPreset,
} from './ambientMix';

test('clampAudioLevel constrains slider values safely between 0 and 100', () => {
  assert.equal(clampAudioLevel(-15), 0);
  assert.equal(clampAudioLevel(42.7), 43);
  assert.equal(clampAudioLevel(140), 100);
  assert.equal(clampAudioLevel(Number.NaN), 0);
});

test('computeAudioVolume applies perceptual curve and respects mute state', () => {
  assert.equal(computeAudioVolume(0, false), 0);
  assert.equal(computeAudioVolume(80, true), 0);
  assert.equal(computeAudioVolume(100, false), 1);
  const mid = computeAudioVolume(50, false);
  assert.ok(mid > 0.3 && mid < 0.5);
});

test('matchAmbientPreset identifies matching preset and returns null for custom mixes', () => {
  const fireside = AMBIENT_PRESETS.find((p) => p.id === 'fireside')!;
  assert.equal(matchAmbientPreset(fireside.mix), 'fireside');
  assert.equal(matchAmbientPreset({ rain: 33, fire: 44, focus: 12 }), null);
});

test('formatTimerClock formats remaining seconds cleanly', () => {
  assert.deepEqual(formatTimerClock(1500), { mins: '25', secs: '00' });
  assert.deepEqual(formatTimerClock(65), { mins: '01', secs: '05' });
  assert.deepEqual(formatTimerClock(-5), { mins: '00', secs: '00' });
});
