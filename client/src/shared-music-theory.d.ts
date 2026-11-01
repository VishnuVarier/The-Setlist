declare module '@setlist/shared' {
  export function transposeChord(chord: string, semitones: number): string;
  export function transposeNote(note: string, semitones: number, preferFlats?: boolean): string;
  export function transposeContent(content: string, semitones: number): string;
  export function isChord(token: string): boolean;
  export function capitalizeChords(content: string): string;
  export function findNonChords(content: string): string[];
}
