// FILE: server/src/shared.d.ts
// PURPOSE: Give TypeScript the types for the plain-JS @setlist/shared helpers the server uses.
declare module '@setlist/shared' {
  export function wrapCapo(fret: number): number;
}
declare module '@setlist/shared/songs' {
  // A view or removedNotations entry, as plain data.
  type PlainView = { instrument: string; performerId?: string | null; sections?: unknown[] };
  type Pair = { instrument: string; performerId: string };
  type Move = { performerId: string; from: string; to: string };
  export function applyLineupChange<V extends PlainView>(input: {
    oldLineup: Array<{ userId: string; instrument: string }>;
    newLineup: Array<{ userId: string; instrument: string }>;
    views: V[];
    removedNotations: Pair[];
    typeOf?: (instrument: string) => string;
  }): { views: V[]; removedNotations: Pair[]; moved: Move[]; conflicts: Move[] };
  export const SECTION_TYPES: [
    'verse',
    'chorus',
    'bridge',
    'instrumental',
    'intro',
    'outro',
    'other',
    'divider',
  ];
}
