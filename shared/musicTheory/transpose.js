// FILE: shared/musicTheory/transpose.js
// PURPOSE: Provide note and chord transposition helpers for setlist content.

import { majorScale, noteToSemitone, semitoneToNote } from './scales.js';

// Move a note by a number of semitones and preserve a sensible accidental style.
export function transposeNote(note, semitones, preferFlats = note.includes('b')) {
  return semitoneToNote(noteToSemitone(note) + semitones, preferFlats);
}

// Split a chord into its root, quality, and optional bass note.
function parseChord(chord) {
  const [main, bass] = chord.split('/');
  const match = main.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!match) throw new Error(`Invalid chord: ${chord}`);
  return { root: match[1], quality: match[2], bass };
}

// Transpose a chord while keeping qualities such as m7 and slash bass notes intact.
export function transposeChord(chord, semitones) {
  const parsed = parseChord(chord);
  const preferFlats = chord.includes('b');
  const root = transposeNote(parsed.root, semitones, preferFlats);
  const bass = parsed.bass ? `/${transposeNote(parsed.bass, semitones, preferFlats)}` : '';
  return `${root}${parsed.quality}${bass}`;
}

// Convert a note into its one-based degree in the requested major scale.
export function noteToScaleDegree(note, key) {
  const scale = majorScale(key);
  const offset = noteToSemitone(note);
  const index = scale.findIndex((scaleNote) => noteToSemitone(scaleNote) === offset);
  if (index < 0) throw new Error(`${note} is not in the ${key} major scale`);
  return index + 1;
}

// Convert a one-based major-scale degree into a note.
export function scaleDegreeToNote(degree, key) {
  if (!Number.isInteger(degree) || degree < 1 || degree > 7) {
    throw new Error(`Invalid scale degree: ${degree}`);
  }
  return majorScale(key)[degree - 1];
}

// A chord token such as C, F#m, Bbmaj7, Asus4, C/G, optionally in [brackets].
const CHORD_TOKEN =
  /^\[?[A-G](?:#|b)?(?:maj|min|sus|dim|aug|add|m|M|\d+|\+|-)*(?:\/[A-G](?:#|b)?)?\]?$/;
// The same shape but allowing a lower-case root letter (e.g. "bm", "f#", "c/g").
const LOOSE_CHORD_TOKEN =
  /^(\[?)([a-gA-G])(#|b)?((?:maj|min|sus|dim|aug|add|m|M|\d+|\+|-)*)(?:\/([a-gA-G])(#|b)?)?(\]?)$/;

// True when a single word is a chord name we can transpose.
export function isChord(token) {
  return CHORD_TOKEN.test(token);
}

// Capitalize chord root letters ("bm" -> "Bm", "f#7" -> "F#7", "c/g" -> "C/G"); other words stay as typed.
export function capitalizeChords(content) {
  return content.replace(/\S+/g, (token) => {
    const match = token.match(LOOSE_CHORD_TOKEN);
    if (!match) return token;
    const [, open, root, accidental = '', quality, bassRoot, bassAccidental = '', close] = match;
    const bass = bassRoot ? `/${bassRoot.toUpperCase()}${bassAccidental}` : '';
    return `${open}${root.toUpperCase()}${accidental}${quality}${bass}${close}`;
  });
}

// List the words in chord content that are not chord names (so they cannot be transposed).
export function findNonChords(content) {
  const words = content.split(/\s+/).filter((word) => word && !isChord(word));
  return [...new Set(words)];
}

// Treat a line as a chord line only when at least 60% of its whitespace tokens are chord tokens; this keeps lyric words such as "A" untouched.
export function transposeChordLine(line, semitones) {
  const tokens = line.trim().split(/\s+/);
  const chordTokens = tokens.filter((token) => isChord(token));
  if (!tokens.length || chordTokens.length / tokens.length < 0.6) return line;
  return line.replace(/\S+/g, (token) => {
    // Words that are not chords are left exactly as typed.
    if (!isChord(token)) return token;
    const clean = token.replace(/^\[|\]$/g, '');
    const transposed = transposeChord(clean, semitones);
    return token.startsWith('[') ? `[${transposed}${token.endsWith(']') ? ']' : ''}` : transposed;
  });
}

// Transpose chord lines while leaving lyric and note lines exactly as stored.
export function transposeContent(content, semitones) {
  return content
    .split('\n')
    .map((line) => transposeChordLine(line, semitones))
    .join('\n');
}
