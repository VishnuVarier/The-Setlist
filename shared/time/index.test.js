import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatDuration,
  durationFromParts,
  durationToParts,
  formatDurationWords,
  formatSetlistDuration,
  parseDuration,
} from './index.js';

test('parses and formats durations', () => {
  assert.equal(parseDuration('4:30'), 270);
  assert.equal(formatDuration(270), '4:30');
  assert.equal(formatDuration(3725), '1:02:05');
});
test('carries extra seconds over into minutes', () => {
  assert.equal(parseDuration('0:61'), 61);
  assert.equal(formatDuration(parseDuration('0:61')), '1:01');
  assert.equal(parseDuration('61'), 61);
  assert.equal(parseDuration('3:75'), 255);
});
test('rejects invalid durations', () => {
  assert.throws(() => parseDuration('4:'));
  assert.throws(() => parseDuration('-1:00'));
  assert.throws(() => parseDuration('garbage'));
});

test('describes a setlist duration', () => {
  assert.equal(formatSetlistDuration(0, 0, 0), 'Duration not set');
  assert.equal(formatSetlistDuration(0, 3, 3), 'Duration not set');
  assert.equal(formatSetlistDuration(750, 3, 0), '12 min 30 sec');
  assert.equal(formatSetlistDuration(750, 5, 2), '12 min 30 sec + 2 without duration');
  assert.equal(formatSetlistDuration(3725, 10, 0), '1 h 2 min 5 sec');
});

test('formats a duration in words', () => {
  assert.equal(formatDurationWords(180), '3 min 0 sec');
  assert.equal(formatDurationWords(557), '9 min 17 sec');
  assert.equal(formatDurationWords(3725), '1 h 2 min 5 sec');
});

test('converts duration boxes to seconds and back', () => {
  assert.equal(durationFromParts('3', '05'), 185);
  assert.equal(durationFromParts('', '45'), 45);
  assert.equal(durationFromParts('', ''), null);
  assert.throws(() => durationFromParts('1', '60'), /Seconds must be 0 to 59/);
  assert.throws(() => durationFromParts('1000', '0'), /Minutes must be 0 to 999/);
  assert.deepEqual(durationToParts(185), { minutes: '3', seconds: '05' });
  assert.deepEqual(durationToParts(null), { minutes: '', seconds: '' });
});
