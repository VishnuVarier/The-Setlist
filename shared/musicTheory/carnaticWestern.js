// FILE: shared/musicTheory/carnaticWestern.js
// PURPOSE: Convert between Carnatic svaras and western notes for supported ragas.

import { noteToSemitone, semitoneToNote } from './scales.js';

export const RAGAS = {
  Shankarabharanam: { Sa: 0, Ri2: 2, Ga3: 4, Ma1: 5, Pa: 7, Dha2: 9, Ni3: 11 },
  Kalyani: { Sa: 0, Ri2: 2, Ga3: 4, Ma2: 6, Pa: 7, Dha2: 9, Ni3: 11 },
  Mohanam: { Sa: 0, Ri2: 2, Ga3: 4, Pa: 7, Dha2: 9 },
};

// Separate an octave marker from a svara name.
function parseSvara(svara) {
  const match = svara.match(/^([',]*)([A-Za-z0-9]+)([',]*)$/);
  if (!match) throw new Error(`Invalid svara: ${svara}`);
  return { name: match[2], octave: `${match[1]}${match[3]}` };
}

// Convert a svara relative to Sa into a western note in the supplied key.
export function svaraToWestern(svara, key, raga = 'Shankarabharanam') {
  const parsed = parseSvara(svara);
  const offsets = RAGAS[raga];
  if (!offsets || offsets[parsed.name] === undefined) throw new Error(`Unsupported svara or raga: ${svara}`);
  return `${semitoneToNote(noteToSemitone(key) + offsets[parsed.name])}${parsed.octave}`;
}

// Convert a western note into the matching svara in a supported raga.
export function westernToSvara(note, key, raga = 'Shankarabharanam') {
  const match = note.match(/^([A-G](?:#|b)?)([',]*)$/);
  if (!match) throw new Error(`Invalid western note: ${note}`);
  const offsets = RAGAS[raga];
  if (!offsets) throw new Error(`Unsupported raga: ${raga}`);
  const wanted = (noteToSemitone(match[1]) - noteToSemitone(key) + 12) % 12;
  const svara = Object.entries(offsets).find(([, offset]) => offset === wanted)?.[0];
  if (!svara) throw new Error(`${note} is not in ${raga} from ${key}`);
  return `${match[2]}${svara}`;
}
