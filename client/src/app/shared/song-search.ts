// FILE: client/src/app/shared/song-search.ts
// PURPOSE: The one song search rule, used by the setlist song picker and the band Songs tab.
import { Song } from '../core/api';

// True when every word of the query appears in the song's title, artist, key, performers or instruments.
export function songMatchesQuery(
  song: Pick<Song, 'title' | 'artist' | 'originalKey' | 'lineup'>,
  query: string,
): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const searchable = [song.title, song.artist || '', song.originalKey];
  for (const performer of song.lineup || []) {
    searchable.push(typeof performer.userId === 'string' ? '' : performer.userId.name);
    searchable.push(performer.instrument);
  }
  const text = searchable.join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}
