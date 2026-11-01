// FILE: client/src/app/shared/song-fields.ts
// PURPOSE: Helpers for the song key dropdowns (root note + major/minor).

// Key root notes offered in the "Original key" dropdown.
export const KEY_ROOTS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
];

// Split a stored key like "F#m" into { root: "F#", minor: true }.
export function splitKey(key: string) {
  const match = (key || '').trim().match(/^([A-G](?:#|b)?)(m)?$/);
  if (!match) {
    return { root: 'C', minor: false };
  }
  return { root: match[1], minor: Boolean(match[2]) };
}

// Join the two dropdowns back into a stored key: "A" + minor -> "Am".
export function joinKey(root: string, minor: boolean) {
  return minor ? `${root}m` : root;
}
