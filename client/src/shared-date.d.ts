declare module '@setlist/shared/date' {
  // Format a stored UTC date like "1 Nov 2026".
  export function formatDate(value?: string): string;
  // Turn "2026-11-21" into "21-11-2026" ('' when empty).
  export function dateToDayFirst(value?: string): string;
  // Turn "21-11-2026" into "2026-11-21"; null if it is not a real date.
  export function dayFirstToDate(text: string): string | null;
}
