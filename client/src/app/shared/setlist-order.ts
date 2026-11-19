// FILE: client/src/app/shared/setlist-order.ts
// PURPOSE: Find a song's place in a setlist (setlist order) and the song after it.

// One setlist entry as the setlist endpoint sends it (songId is an id or a populated song).
export interface SetlistEntryLike {
  songId: string | { _id: string; title?: string };
  order?: number;
}

// One song of the setlist: its id and title.
export interface SetlistSong {
  songId: string;
  title: string;
}

// Where the current song is in the setlist, with the songs before and after it
// (previous is null on the first song, next is null on the last song).
export interface SetlistStep {
  previous: SetlistSong | null;
  current: SetlistSong;
  next: SetlistSong | null;
  position: number;
  total: number;
}

// An entry's song id as a plain string.
function entrySongId(entry: SetlistEntryLike) {
  return typeof entry.songId === 'string' ? entry.songId : String(entry.songId._id);
}

// An entry as { songId, title } ('' when the song is not populated), or null when there is none.
function toSong(entry: SetlistEntryLike | undefined): SetlistSong | null {
  if (!entry) {
    return null;
  }
  const title = typeof entry.songId === 'string' ? '' : entry.songId.title || '';
  return { songId: entrySongId(entry), title };
}

// Find the current song in the setlist's own order (first time it appears) with the entries
// before and after it. Returns null when the song is not in the setlist. The list is never changed.
export function setlistStep(songs: SetlistEntryLike[], songId: string): SetlistStep | null {
  const ordered = songs
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => (a.entry.order ?? 0) - (b.entry.order ?? 0) || a.index - b.index)
    .map((item) => item.entry);
  const index = ordered.findIndex((entry) => entrySongId(entry) === songId);
  if (index < 0) {
    return null;
  }
  return {
    previous: toSong(ordered[index - 1]),
    current: toSong(ordered[index])!,
    next: toSong(ordered[index + 1]),
    position: index + 1,
    total: ordered.length,
  };
}
