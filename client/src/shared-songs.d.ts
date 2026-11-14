// FILE: client/src/shared-songs.d.ts
// PURPOSE: Give TypeScript the types for the plain-JS @setlist/shared/songs helpers.
declare module '@setlist/shared/songs' {
  // The smallest section shape the helpers need.
  interface SectionLike {
    type: string;
    customTitle?: string;
  }
  // One group: a divider (or null for the unnamed first group) and its sections with flat indexes.
  export interface SectionGroup<T extends SectionLike> {
    divider: T | null;
    dividerIndex: number;
    items: Array<{ section: T; index: number }>;
  }
  export const SECTION_TYPES: string[];
  export const NEW_SECTION_TYPES: string[];
  export function groupSections<T extends SectionLike>(sections: T[]): SectionGroup<T>[];
  export function songMatchesQuery(
    song: {
      title: string;
      artist?: string;
      originalKey: string;
      lineup?: Array<{ userId: string | { name: string }; instrument: string }>;
      views?: Array<{ sections?: SectionLike[] }>;
    },
    query: string,
  ): boolean;
  // A lineup entry with a user id or a populated { _id, name } user.
  type LineupLike = { userId: string | { _id: string; name?: string }; instrument: string };
  type ViewLike = { instrument: string; performerId?: string; sections: unknown[] };
  type Pair = { instrument: string; performerId: string };
  export function countDistinctPerformers(lineup: LineupLike[]): number;
  export function isNotationRemoved(
    removedNotations: Pair[] | undefined,
    instrument: string,
    performerId: string,
  ): boolean;
  export function lineupMoves(
    oldLineup: LineupLike[],
    newLineup: LineupLike[],
  ): Array<{ performerId: string; from: string; to: string }>;
  export function buildNotationTabs<V extends ViewLike>(input: {
    lineup: LineupLike[];
    views: V[];
    removedNotations?: Pair[];
    viewerId?: string;
    isAdmin?: boolean;
  }): Array<{
    instrument: string;
    performerId: string;
    view: V | null;
    kind: 'performer' | 'unassigned' | 'stranded';
    adoptedLegacy: boolean;
  }>;
}
