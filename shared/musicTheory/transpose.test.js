// FILE: shared/musicTheory/transpose.test.js
// PURPOSE: Test note and chord transposition helpers.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  capitalizeChords,
  chordTabDisplay,
  stepLinkedCapos,
  wrapCapo,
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

test('transposes hyphenated chord runs', () => {
  assert.equal(transposeContent('G F D# D D-D#-F', 2), 'A G F E E-F-G');
  assert.equal(transposeContent('A#-C-D-D#-F-G-D', 2), 'C-D-E-F-G-A-E');
  assert.equal(transposeContent('Dm-Gm-A#', 3), 'Fm-A#m-C#');
});

test('spells a chord run with flats when the line uses flats', () => {
  assert.equal(transposeContent('Bb-C-Eb', 1), 'B-Db-E');
});

test('transposes chord runs down and wraps around the octave', () => {
  assert.equal(transposeContent('C-D-E', -2), 'A#-C-D');
  assert.equal(transposeContent('B-E-A', 1), 'C-F-A#');
});

test('keeps an en dash in a chord run', () => {
  assert.equal(transposeContent('D–D#–F', 2), 'E–F–G');
});

test('leaves invalid chord runs unchanged and reports them', () => {
  assert.equal(transposeContent('G A-men D', 2), 'A A-men E');
  assert.equal(transposeContent('G H-D D', 2), 'A H-D E');
  assert.deepEqual(findNonChords('G A-men H-D D--F -D D- D-D#-F'), [
    'A-men',
    'H-D',
    'D--F',
    '-D',
    'D-',
  ]);
});

test('never touches a line of lyrics', () => {
  assert.equal(transposeContent('A man walks home and sings', 2), 'A man walks home and sings');
});

test('passes bar lines and repeat markers through without a warning', () => {
  assert.equal(transposeContent('| G D | x2', 2), '| A E | x2');
  assert.equal(transposeContent('| C | N.C. | X3', 1), '| C# | N.C. | X3');
  assert.deepEqual(findNonChords('| G D | x2 X3 N.C.'), []);
});

// Shorthand for a shapes tab written for capo 5.
const shapes5 = { chordMode: 'shapes', writtenCapo: 5 };
// Shorthand for a concert-chords tab.
const concert = { chordMode: 'sounding' };

test('shapes tab: Am, W 5, base 5, t 0 shows Am with capo 5', () => {
  const shown = chordTabDisplay('Am', { ...shapes5, baseCapo: 5, songTranspose: 0 });
  assert.deepEqual(shown, { content: 'Am', capo: 5 });
});

test('shapes tab: t +2 keeps the shape Am and moves the capo to 7', () => {
  const shown = chordTabDisplay('Am', { ...shapes5, baseCapo: 5, songTranspose: 2 });
  assert.deepEqual(shown, { content: 'Am', capo: 7 });
});

test('shapes tab: base changed to 6 shows G#m', () => {
  const shown = chordTabDisplay('Am', { ...shapes5, baseCapo: 6, songTranspose: 0 });
  assert.deepEqual(shown, { content: 'G#m', capo: 6 });
});

test('concert tab with no capo: Dm, t +2 shows Em with capo 0', () => {
  const shown = chordTabDisplay('Dm', { ...concert, baseCapo: 0, songTranspose: 2 });
  assert.deepEqual(shown, { content: 'Em', capo: 0 });
});

test('concert tab Dm, base 2: shape Cm with capo 2, and capo 4 after t +2', () => {
  assert.deepEqual(chordTabDisplay('Dm', { ...concert, baseCapo: 2, songTranspose: 0 }), {
    content: 'Cm',
    capo: 2,
  });
  assert.deepEqual(chordTabDisplay('Dm', { ...concert, baseCapo: 2, songTranspose: 2 }), {
    content: 'Cm',
    capo: 4,
  });
});

test('base 10 with t +2 wraps the capo to 0 and keeps the shapes', () => {
  const before = chordTabDisplay('Dm', { ...concert, baseCapo: 10, songTranspose: 0 });
  const after = chordTabDisplay('Dm', { ...concert, baseCapo: 10, songTranspose: 2 });
  assert.equal(after.capo, 0);
  assert.equal(after.content, before.content);
});

test('shapes tab: Am, W 5, base 0, t 0 shows Dm', () => {
  const shown = chordTabDisplay('Am', { ...shapes5, baseCapo: 0, songTranspose: 0 });
  assert.deepEqual(shown, { content: 'Dm', capo: 0 });
});

test('capo wraps around: 11 + 1 = 0, 0 - 1 = 11, typed 12 = 0', () => {
  assert.equal(wrapCapo(11 + 1), 0);
  assert.equal(wrapCapo(0 - 1), 11);
  assert.equal(wrapCapo(12), 0);
});

// The chord that sounds: the shown shape moved up by the shown capo.
function sound(shown) {
  return transposeChord(shown.content, shown.capo);
}

test('a linked step +1 on bases 0 and 3 gives 1 and 4 and the same sound', () => {
  const bases = [0, 3];
  const stepped = stepLinkedCapos(bases, 1);
  assert.deepEqual(stepped, [1, 4]);
  bases.forEach((base, index) => {
    const settings = { ...concert, songTranspose: 2 };
    const before = chordTabDisplay('Dm', { ...settings, baseCapo: base });
    const after = chordTabDisplay('Dm', { ...settings, baseCapo: stepped[index] });
    assert.equal(sound(after), sound(before));
    assert.equal(sound(after), 'Em');
  });
});

test('a linked step wraps each tab on its own (11 -> 0 and 5 -> 6)', () => {
  assert.deepEqual(stepLinkedCapos([11, 5], 1), [0, 6]);
});

test('no-capo tab: a chord run D-D#-F follows the transpose', () => {
  const shown = chordTabDisplay('D-D#-F', { ...concert, baseCapo: 0, songTranspose: 2 });
  assert.deepEqual(shown, { content: 'E-F-G', capo: 0 });
});

test('flats are kept when the line contains a flat', () => {
  const shown = chordTabDisplay('Bb-C-Eb', { ...concert, baseCapo: 0, songTranspose: 1 });
  assert.equal(shown.content, 'B-Db-E');
});
