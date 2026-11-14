// FILE: client/src/app/shared/song-search.ts
// PURPOSE: The one song search rule, used by the setlist song picker and the band Songs tab.
import { songMatchesQuery as sharedSongMatchesQuery } from '@setlist/shared/songs';
import { Song } from '../core/api';

// True when every word of the query appears in the song's title, artist, key, performers,
// instruments or song titles (dividers); the rule itself lives in @setlist/shared/songs.
export function songMatchesQuery(
  song: Pick<Song, 'title' | 'artist' | 'originalKey' | 'lineup'> & Partial<Pick<Song, 'views'>>,
  query: string,
): boolean {
  return sharedSongMatchesQuery(song, query);
}
