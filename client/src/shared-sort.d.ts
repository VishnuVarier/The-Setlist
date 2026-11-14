// FILE: client/src/shared-sort.d.ts
// PURPOSE: Give TypeScript the types for the plain-JS @setlist/shared/sort helpers.
declare module '@setlist/shared/sort' {
  export type TabKind = 'performer' | 'unassigned' | 'former';
  export const TAB_KIND_ORDER: Record<TabKind, number>;
  export function compareText(a: string, b: string): number;
  export function sortByKeys<T>(
    items: readonly T[],
    keys: (item: T) => Array<string | number>,
  ): T[];
  export function sortTexts(texts: readonly string[]): string[];
  export function sortPerformers<T>(
    items: readonly T[],
    describe: (item: T) => { name?: string; instrument?: string; id?: string },
  ): T[];
  export function sortTabs<T>(
    tabs: readonly T[],
    describe: (tab: T) => {
      instrument?: string;
      kind?: TabKind;
      performerName?: string;
      performerId?: string;
    },
  ): T[];
}
