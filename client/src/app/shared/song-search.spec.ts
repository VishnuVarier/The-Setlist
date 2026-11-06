// FILE: client/src/app/shared/song-search.spec.ts
// PURPOSE: Test the shared song search rule.
import { songMatchesQuery } from './song-search';

const song = {
  title: 'Chandra Chooda',
  artist: 'Aalap',
  originalKey: 'B',
  lineup: [{ userId: { _id: '1', name: 'Krishna' }, instrument: 'Flute' }],
};

describe('songMatchesQuery', () => {
  it('matches everything when the query is empty or only spaces', () => {
    expect(songMatchesQuery(song, '')).toBe(true);
    expect(songMatchesQuery(song, '   ')).toBe(true);
  });

  it('ignores upper and lower case', () => {
    expect(songMatchesQuery(song, 'CHANDRA')).toBe(true);
  });

  it('needs every word to match, in any field', () => {
    expect(songMatchesQuery(song, 'chandra b')).toBe(true);
    expect(songMatchesQuery(song, 'aalap flute krishna')).toBe(true);
    expect(songMatchesQuery(song, 'chandra guitar')).toBe(false);
  });

  it('does not search raw user ids', () => {
    const plain = { ...song, lineup: [{ userId: 'abc123', instrument: 'Flute' }] };
    expect(songMatchesQuery(plain, 'abc123')).toBe(false);
    expect(songMatchesQuery(plain, 'flute')).toBe(true);
  });
});
