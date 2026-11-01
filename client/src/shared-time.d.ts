declare module '@setlist/shared/time' {
  export function parseDuration(value: string): number;
  export function formatDuration(seconds: number): string;
  export function formatDurationWords(seconds: number): string;
  export function durationToParts(totalSeconds?: number | null): {
    minutes: string;
    seconds: string;
  };
  export function durationFromParts(minutes: string, seconds: string): number | null;
  export function formatSetlistDuration(
    knownSeconds: number,
    songCount: number,
    withoutDurationCount: number,
  ): string;
}
