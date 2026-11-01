import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDate } from './index.js';

test('formats a UTC calendar date without shifting its day', () => {
  assert.equal(formatDate('2026-11-21'), '21 Nov 2026');
  assert.equal(formatDate('2026-11-01'), '1 Nov 2026');
  assert.equal(formatDate(), 'No date');
});
