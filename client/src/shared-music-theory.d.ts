declare module '@setlist/shared' {
  export function transposeChord(chord: string, semitones: number, preferFlats?: boolean): string;
  export function transposeNote(note: string, semitones: number, preferFlats?: boolean): string;
  export function transposeContent(content: string, semitones: number): string;
  export function isChord(token: string): boolean;
  export function isChordOrRun(token: string): boolean;
  export function capitalizeChords(content: string): string;
  export function findNonChords(content: string): string[];
  // How a chord tab's typed chords are meant, plus the setlist transpose and the tab's capo.
  export interface ChordTabSettings {
    chordMode?: 'sounding' | 'shapes';
    writtenCapo?: number;
    songTranspose?: number;
    baseCapo?: number;
  }
  export function wrapCapo(fret: number): number;
  export function displayedCapo(baseCapo: number, songTranspose?: number): number;
  export function chordTabDisplay(
    content: string,
    settings?: ChordTabSettings,
  ): { content: string; capo: number };
  export function stepLinkedCapos(baseCapos: number[], delta: number): number[];
}
