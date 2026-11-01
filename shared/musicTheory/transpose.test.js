// FILE: shared/musicTheory/transpose.test.js
// PURPOSE: Test note and chord transposition helpers.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  capitalizeChords,
  findNonChords,
  noteToScaleDegree,
  scaleDegreeToNote,
  transposeChord,
  transposeContent,
  transposeNote,
} from './transpose.js';

test('transposes B to C and supports negative transposition', () => {
  assert.equal(transposeNote('B', 1), 'C');
  assert.equal(transposeNote('C', -1), 'B');
});

test('supports flats and sharps', () => {
  assert.equal(transposeNote('Bb', 2), 'C');
  assert.equal(transposeNote('F#', 1), 'G');
});

test('transposes seventh, minor, and slash chords', () => {
  assert.equal(transposeChord('Am7', 2), 'Bm7');
  assert.equal(transposeChord('F#m', 1), 'Gm');
  assert.equal(transposeChord('C/G', 2), 'D/A');
});

test('converts notes to scale degrees and back', () => {
  assert.equal(noteToScaleDegree('E', 'C'), 3);
  assert.equal(scaleDegreeToNote(5, 'C'), 'G');
});

test('transposes chord lines but leaves lyrics unchanged', () => {
  assert.equal(transposeContent('B G A B\nA man walks home', 1), 'C G# A# C\nA man walks home');
  assert.equal(transposeContent('C/G Am7', 2), 'D/A Bm7');
});

test('capitalizes chord roots but keeps the minor m', () => {
  assert.equal(capitalizeChords('bm f#7 c/g am'), 'Bm F#7 C/G Am');
  assert.equal(capitalizeChords('G hello'), 'G hello');
});

test('lists words that are not chords', () => {
  assert.deepEqual(findNonChords('G Am hello\nC xyz G'), ['hello', 'xyz']);
});

test('leaves non-chord words alone on a chord line', () => {
  assert.equal(transposeContent('G A B x', 1), 'G# A# C x');
});

test('transposes a minor key like a chord', () => {
  assert.equal(transposeChord('Am', 3), 'Cm');
});
