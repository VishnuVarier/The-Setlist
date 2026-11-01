// FILE: shared/musicTheory/scales.test.js
// PURPOSE: Test western scale and enharmonic helpers.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { majorScale, noteToSemitone } from './scales.js';

test('builds a major scale in any supported key', () => {
  assert.deepEqual(majorScale('C'), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(majorScale('Bb'), ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A']);
});

test('handles enharmonic flats and sharps', () => {
  assert.equal(noteToSemitone('C#'), noteToSemitone('Db'));
});

test('rejects an invalid key', () => {
  assert.throws(() => majorScale('H'), /Invalid note/);
});
