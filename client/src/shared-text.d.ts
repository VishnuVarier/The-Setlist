// FILE: client/src/shared-text.d.ts
// PURPOSE: Give TypeScript the types for the plain-JS @setlist/shared/text helpers.
declare module '@setlist/shared/text' {
  export function pluralize(count: number, word: string, pluralWord?: string): string;
  export function capitalize(text: string): string;
  export function formatInstrumentName(name: string): string;
  export function instrumentNameProblem(name: string, existing?: string[]): string;
}
