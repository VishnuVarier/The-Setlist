// FILE: shared/sort/index.test.js
// PURPOSE: Test the shared display-ordering helpers.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sortByKeys, sortPerformers, sortTabs, sortTexts } from './index.js';

test('orders text ignoring upper and lower case', () => {
  assert.deepEqual(sortTexts(['vocals', 'Cajon', ' flute']), ['Cajon', ' flute', 'vocals']);
});

test('orders numbers inside names by size', () => {
  assert.deepEqual(sortTexts(['Guitar 10', 'Guitar 2', 'Guitar 1']), [
    'Guitar 1',
    'Guitar 2',
    'Guitar 10',
  ]);
});

test('keeps equal items in their original order', () => {
  const items = [
    { name: 'asha', id: 'b' },
    { name: 'Asha', id: 'a' },
  ];
  assert.deepEqual(
    sortByKeys(items, (item) => [item.name]).map((item) => item.id),
    ['b', 'a'],
  );
});

test('never changes the original array', () => {
  const original = ['Vocals', 'Cajon'];
  sortTexts(original);
  assert.deepEqual(original, ['Vocals', 'Cajon']);
});

test('sorts performers by name, then instrument, with blank rows last', () => {
  const rows = [
    { name: '', instrument: 'Flute', id: '' },
    { name: 'Ravi', instrument: 'Vocals', id: '2' },
    { name: 'ravi', instrument: 'Cajon', id: '3' },
    { name: 'Asha', instrument: 'Flute', id: '1' },
  ];
  const sorted = sortPerformers(rows, (row) => row);
  assert.deepEqual(
    sorted.map((row) => `${row.name}/${row.instrument}`),
    ['Asha/Flute', 'ravi/Cajon', 'Ravi/Vocals', '/Flute'],
  );
});

test('groups tabs by instrument with named performers before unassigned and former', () => {
  const tabs = [
    { instrument: 'Vocals', kind: 'performer', performerName: 'Mira', performerId: '5' },
    { instrument: 'Rhythm Guitar', kind: 'former', performerName: '', performerId: '9' },
    { instrument: 'Rhythm Guitar', kind: 'performer', performerName: 'Zak', performerId: '2' },
    { instrument: 'Flute', kind: 'performer', performerName: 'Asha', performerId: '3' },
    { instrument: 'Rhythm Guitar', kind: 'unassigned', performerName: '', performerId: '' },
    { instrument: 'Cajon', kind: 'performer', performerName: 'Ravi', performerId: '4' },
    { instrument: 'rhythm guitar', kind: 'performer', performerName: 'Ben', performerId: '1' },
  ];
  const labels = sortTabs(tabs, (tab) => tab).map(
    (tab) => `${tab.instrument}:${tab.performerName || tab.kind}`,
  );
  assert.deepEqual(labels, [
    'Cajon:Ravi',
    'Flute:Asha',
    'rhythm guitar:Ben',
    'Rhythm Guitar:Zak',
    'Rhythm Guitar:unassigned',
    'Rhythm Guitar:former',
    'Vocals:Mira',
  ]);
});
