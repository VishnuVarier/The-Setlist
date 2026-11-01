// FILE: shared/musicTheory/scales.js
// PURPOSE: Provide western scale and enharmonic note helpers shared by the app.

export const CHROMATIC_SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const CHROMATIC_FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTE_OFFSETS = new Map([
  ['C', 0], ['B#', 0], ['C#', 1], ['Db', 1], ['D', 2], ['D#', 3], ['Eb', 3],
  ['E', 4], ['Fb', 4], ['E#', 5], ['F', 5], ['F#', 6], ['Gb', 6], ['G', 7],
  ['G#', 8], ['Ab', 8], ['A', 9], ['A#', 10], ['Bb', 10], ['B', 11], ['Cb', 11],
]);
const MAJOR_STEPS = [2, 2, 1, 2, 2, 2, 1];

// Return the chromatic offset for a note name and reject unknown notes early.
export function noteToSemitone(note) {
  const offset = NOTE_OFFSETS.get(note);
  if (offset === undefined) throw new Error(`Invalid note: ${note}`);
  return offset;
}

// Choose a readable sharp or flat name for a chromatic offset.
export function semitoneToNote(semitone, preferFlats = false) {
  const names = preferFlats ? CHROMATIC_FLATS : CHROMATIC_SHARPS;
  return names[((semitone % 12) + 12) % 12];
}

// Build the seven notes of a major scale from any western key.
export function majorScale(key) {
  const start = noteToSemitone(key);
  const preferFlats = key.includes('b');
  const scale = [semitoneToNote(start, preferFlats)];
  let current = start;
  for (const step of MAJOR_STEPS.slice(0, -1)) {
    current += step;
    scale.push(semitoneToNote(current, preferFlats));
  }
  return scale;
}

// Return true when a string is a supported western key or note.
export function isValidNote(note) {
  return NOTE_OFFSETS.has(note);
}
