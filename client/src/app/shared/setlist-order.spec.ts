// FILE: client/src/app/shared/setlist-order.spec.ts
// PURPOSE: Test finding the previous and next songs in a setlist.
import { setlistStep } from './setlist-order';

// A populated setlist entry with a title.
function entry(id: string, order: number) {
  return { songId: { _id: id, title: `Title ${id}` }, order };
}

// The { songId, title } the helper returns for an id.
function song(id: string) {
  return { songId: id, title: `Title ${id}` };
}

describe('setlistStep', () => {
  it('finds the songs before and after a song in the middle', () => {
    const songs = [entry('a', 1), entry('b', 2), entry('c', 3)];
    expect(setlistStep(songs, 'b')).toEqual({
      previous: song('a'),
      current: song('b'),
      next: song('c'),
      position: 2,
      total: 3,
    });
  });

  it('has no previous song on the first song', () => {
    const songs = [entry('a', 1), entry('b', 2)];
    expect(setlistStep(songs, 'a')?.previous).toBeNull();
    expect(setlistStep(songs, 'a')?.next).toEqual(song('b'));
  });

  it('has no next song on the last song', () => {
    const songs = [entry('a', 1), entry('b', 2)];
    expect(setlistStep(songs, 'b')?.next).toBeNull();
    expect(setlistStep(songs, 'b')?.position).toBe(2);
  });

  it('returns null for a song that is not in the setlist', () => {
    expect(setlistStep([entry('a', 1)], 'z')).toBeNull();
  });

  it('uses the first time a song appears twice', () => {
    const songs = [entry('a', 1), entry('b', 2), entry('a', 3)];
    const step = setlistStep(songs, 'a');
    expect(step?.position).toBe(1);
    expect(step?.previous).toBeNull();
    expect(step?.next).toEqual(song('b'));
  });

  it('follows the order values, not the array order', () => {
    const songs = [entry('c', 3), entry('a', 1), entry('b', 2)];
    expect(setlistStep(songs, 'b')?.previous).toEqual(song('a'));
    expect(setlistStep(songs, 'b')?.next).toEqual(song('c'));
    expect(setlistStep(songs, 'c')?.position).toBe(3);
  });
});
