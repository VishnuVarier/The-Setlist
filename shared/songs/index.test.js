// FILE: shared/songs/index.test.js
// PURPOSE: Test the song title (divider) grouping helper and the song search rule.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupSections, songMatchesQuery } from './index.js';

// Build a section with just the fields the helpers need.
function section(id, type = 'verse', customTitle = '') {
  return { id, type, customTitle };
}

// Turn groups into a short readable form: [title or null, [ids with flat index]].
function summary(groups) {
  return groups.map((group) => [
    group.divider ? group.divider.customTitle : null,
    group.items.map((item) => `${item.section.id}@${item.index}`),
  ]);
}

test('sections before the first divider form an unnamed group', () => {
  const groups = groupSections([section('a'), section('b'), section('d1', 'divider', 'One')]);
  assert.deepEqual(summary(groups), [
    [null, ['a@0', 'b@1']],
    ['One', []],
  ]);
});

test('two dividers each start a named group', () => {
  const groups = groupSections([
    section('d1', 'divider', 'One'),
    section('a'),
    section('d2', 'divider', 'Two'),
    section('b'),
    section('c'),
  ]);
  assert.deepEqual(summary(groups), [
    ['One', ['a@1']],
    ['Two', ['b@3', 'c@4']],
  ]);
  assert.equal(groups[1].dividerIndex, 2);
});

test('a divider with no sections is an empty group', () => {
  const groups = groupSections([section('d1', 'divider', 'One'), section('d2', 'divider', 'Two')]);
  assert.deepEqual(summary(groups), [
    ['One', []],
    ['Two', []],
  ]);
});

test('a trailing divider makes an empty last group', () => {
  const groups = groupSections([section('a'), section('d1', 'divider', 'End')]);
  assert.deepEqual(summary(groups), [
    [null, ['a@0']],
    ['End', []],
  ]);
});

test('search finds a song by a divider title (word by word, any case)', () => {
  const song = {
    title: 'Medley',
    artist: 'Band',
    originalKey: 'Am',
    lineup: [],
    views: [{ sections: [section('d1', 'divider', 'Back to Black'), section('a')] }],
  };
  assert.equal(songMatchesQuery(song, 'BLACK back'), true);
  assert.equal(songMatchesQuery(song, 'medley black'), true);
  assert.equal(songMatchesQuery(song, 'rehab'), false);
});

import {
  applyLineupChange,
  buildNotationTabs,
  countDistinctPerformers,
  lineupMoves,
} from './index.js';

test('counts a person on two instruments once', () => {
  const lineup = [
    { userId: 'a', instrument: 'Vocals' },
    { userId: { _id: 'a', name: 'Asha' }, instrument: 'Flute' },
    { userId: 'b', instrument: 'Cajon' },
  ];
  assert.equal(countDistinctPerformers(lineup), 2);
});

test('one removed plus one added for a performer is a move; unchanged people are ignored', () => {
  const before = [
    { userId: 'a', instrument: 'Rhythm Guitar' },
    { userId: 'b', instrument: 'Vocals' },
  ];
  const after = [
    { userId: 'a', instrument: 'Lead Guitar' },
    { userId: 'b', instrument: 'Vocals' },
  ];
  assert.deepEqual(lineupMoves(before, after), [
    { performerId: 'a', from: 'Rhythm Guitar', to: 'Lead Guitar' },
  ]);
});

test('two removed or two added for one performer is not a move', () => {
  const twoRemoved = lineupMoves(
    [
      { userId: 'a', instrument: 'Flute' },
      { userId: 'a', instrument: 'Vocals' },
    ],
    [{ userId: 'a', instrument: 'Cajon' }],
  );
  const twoAdded = lineupMoves(
    [{ userId: 'a', instrument: 'Flute' }],
    [
      { userId: 'a', instrument: 'Cajon' },
      { userId: 'a', instrument: 'Vocals' },
    ],
  );
  assert.deepEqual(twoRemoved, []);
  assert.deepEqual(twoAdded, []);
});

// A view with optional sections, for the lineup tests.
function view(instrument, performerId, sections = []) {
  return { instrument, performerId, type: 'chords', sections };
}

test('a move carries the view, sets its type and moves removedNotations', () => {
  const result = applyLineupChange({
    oldLineup: [
      { userId: 'a', instrument: 'Rhythm Guitar' },
      { userId: 'b', instrument: 'Flute' },
    ],
    newLineup: [
      { userId: 'a', instrument: 'Vocals' },
      { userId: 'b', instrument: 'Cajon' },
    ],
    views: [view('Rhythm Guitar', 'a', [{ id: '1' }])],
    removedNotations: [{ instrument: 'Flute', performerId: 'b' }],
    typeOf: (name) => (name === 'Vocals' ? 'lyrics' : 'chords'),
  });
  assert.equal(result.views[0].instrument, 'Vocals');
  assert.equal(result.views[0].type, 'lyrics');
  assert.equal(result.views[0].sections.length, 1);
  assert.deepEqual(result.removedNotations, [{ instrument: 'Cajon', performerId: 'b' }]);
  assert.equal(result.moved.length, 1);
});

test('a target that already has content is a conflict and nothing moves', () => {
  const oldView = view('Rhythm Guitar', 'a', [{ id: '1' }]);
  const result = applyLineupChange({
    oldLineup: [{ userId: 'a', instrument: 'Rhythm Guitar' }],
    newLineup: [{ userId: 'a', instrument: 'Lead Guitar' }],
    views: [oldView, view('Lead Guitar', 'a', [{ id: '2' }])],
    removedNotations: [],
  });
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.moved.length, 0);
  assert.ok(result.views.includes(oldView));
});

test('a removed notation has no tab, but a saved view still shows', () => {
  const lineup = [
    { userId: 'a', instrument: 'Flute' },
    { userId: 'b', instrument: 'Vocals' },
  ];
  const removed = [
    { instrument: 'Flute', performerId: 'a' },
    { instrument: 'Vocals', performerId: 'b' },
  ];
  const tabs = buildNotationTabs({
    lineup,
    views: [view('Vocals', 'b', [{ id: '1' }])],
    removedNotations: removed,
  });
  assert.deepEqual(
    tabs.map((tab) => `${tab.instrument}:${tab.performerId}`),
    ['Vocals:b'],
  );
});
