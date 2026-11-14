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
export function transposeChord(chord, semitones, preferFlats = usesFlats([chord])) {
  const parsed = parseChord(chord);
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

// Hyphen, en dash or em dash between the chords of a quick run such as "D-D#-F".
const RUN_SEPARATOR = /([-\u2013\u2014])/;
// Bar lines, repeat markers (x2, X3) and "N.C." are left alone and never warned about.
const NEUTRAL_TOKEN = /^(?:\|+|[xX]\d+|N\.C\.)$/;

// True when a single word is a chord name we can transpose.
export function isChord(token) {
  return CHORD_TOKEN.test(token);
}

// Split a chord run into chords and separators; null unless every part is a chord.
function chordRunParts(token) {
  if (!RUN_SEPARATOR.test(token)) {
    return null;
  }
  const parts = token.split(RUN_SEPARATOR);
  for (let index = 0; index < parts.length; index += 2) {
    const part = parts[index];
    // Each part must be a plain chord (no brackets inside a run).
    if (!/^[A-G]/.test(part) || /[[\]]/.test(part) || !isChord(part)) {
      return null;
    }
  }
  return parts;
}

// True when a word is a chord, or a run of chords joined by hyphens ("D-D#-F").
export function isChordOrRun(token) {
  if (RUN_SEPARATOR.test(token)) {
    const clean = token.replace(/^\[/, '').replace(/\]$/, '');
    return chordRunParts(clean) !== null;
  }
  return isChord(token);
}

// True for bar lines, repeat markers and "N.C.", which pass through untouched.
function isNeutral(token) {
  return NEUTRAL_TOKEN.test(token);
}

// Spelling rule for a line: use flats when any chord in it has a flat, otherwise sharps.
function usesFlats(chords) {
  return chords.some((chord) => /^\[?[A-G]b|\/[A-G]b|[-\u2013\u2014][A-G]b/.test(chord));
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

// List the words in chord content that are not chords or chord runs (so they cannot be transposed).
export function findNonChords(content) {
  const words = content
    .split(/\s+/)
    .filter((word) => word && !isChordOrRun(word) && !isNeutral(word));
  return [...new Set(words)];
}

// Transpose one chord word (single chord or run, optionally in [brackets]) with the line's spelling.
function transposeToken(token, semitones, preferFlats) {
  const open = token.startsWith('[') ? '[' : '';
  const close = open && token.endsWith(']') ? ']' : '';
  const clean = token.slice(open.length, token.length - close.length);
  const parts = chordRunParts(clean) || [clean];
  const transposed = parts.map((part, index) => {
    if (index % 2 === 1) {
      // Keep the separator exactly as typed (-, – or —).
      return part;
    }
    return transposeChord(part, semitones, preferFlats);
  });
  return `${open}${transposed.join('')}${close}`;
}

// Treat a line as a chord line only when at least 60% of its tokens are chords or chord runs
// (bar lines, x2 and N.C. are not counted); this keeps lyric words such as "A" untouched.
export function transposeChordLine(line, semitones) {
  const tokens = line
    .trim()
    .split(/\s+/)
    .filter((token) => token && !isNeutral(token));
  const chordTokens = tokens.filter((token) => isChordOrRun(token));
  if (!tokens.length || chordTokens.length / tokens.length < 0.6) {
    return line;
  }
  const preferFlats = usesFlats(chordTokens);
  return line.replace(/\S+/g, (token) => {
    // Words that are not chords (and bar lines, x2, N.C.) are left exactly as typed.
    if (isNeutral(token) || !isChordOrRun(token)) {
      return token;
    }
    return transposeToken(token, semitones, preferFlats);
  });
}

// Transpose chord lines while leaving lyric and note lines exactly as stored.
export function transposeContent(content, semitones) {
  return content
    .split('\n')
    .map((line) => transposeChordLine(line, semitones))
    .join('\n');
}

// Wrap a capo fret into 0–11: capo 12 is capo 0, and one step down from 0 is 11.
export function wrapCapo(fret) {
  const whole = Math.round(Number(fret) || 0);
  return ((whole % 12) + 12) % 12;
}

// The capo shown on a tab: a tab with a capo (base > 0) moves the capo with the setlist
// transpose, (base + t) mod 12; a tab with no capo (base 0) stays at 0.
export function displayedCapo(baseCapo, songTranspose = 0) {
  const base = wrapCapo(baseCapo);
  if (base === 0) {
    return 0;
  }
  return wrapCapo(base + Math.round(Number(songTranspose) || 0));
}

// Show a chord tab: returns the shapes to play and the capo to play them with.
// typed = stored chord, W = writtenCapo (0 on a "sounding" tab), t = setlist transpose,
// base = the tab's capo. base > 0: shape = typed + W - base (the capo follows the transpose);
// base 0: shape = typed + W + t. The sound is always typed + W + t; nothing stored is changed.
export function chordTabDisplay(content, settings = {}) {
  const written = settings.chordMode === 'shapes' ? wrapCapo(settings.writtenCapo) : 0;
  const songTranspose = Math.round(Number(settings.songTranspose) || 0);
  const base = wrapCapo(settings.baseCapo);
  const capo = displayedCapo(base, songTranspose);
  const shift = base > 0 ? written - base : written + songTranspose;
  return { content: transposeContent(content || '', wrapCapo(shift)), capo };
}

// One linked capo step on every tab: each base capo moves by delta and wraps on its own.
export function stepLinkedCapos(baseCapos, delta) {
  return baseCapos.map((base) => wrapCapo(Number(base || 0) + delta));
}
