import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateToDayFirst, dayFirstToDate, formatDate } from './index.js';

test('formats a UTC calendar date without shifting its day', () => {
  assert.equal(formatDate('2026-11-21'), '21 Nov 2026');
  assert.equal(formatDate('2026-11-01'), '1 Nov 2026');
  assert.equal(formatDate(), 'No date');
});

test('shows a stored date as dd-mm-yyyy', () => {
  assert.equal(dateToDayFirst('2026-11-21'), '21-11-2026');
  assert.equal(dateToDayFirst('2026-11-21T00:00:00.000Z'), '21-11-2026');
  assert.equal(dateToDayFirst(''), '');
});

test('reads dd-mm-yyyy text and rejects dates that do not exist', () => {
  assert.equal(dayFirstToDate('21-11-2026'), '2026-11-21');
  assert.equal(dayFirstToDate('1/2/2026'), '2026-02-01');
  assert.equal(dayFirstToDate('29-02-2028'), '2028-02-29');
  assert.equal(dayFirstToDate('31-02-2026'), null);
  assert.equal(dayFirstToDate('11-13-2026'), null);
  assert.equal(dayFirstToDate('21-11-26'), null);
  assert.equal(dayFirstToDate('hello'), null);
});
