import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capitalize, formatInstrumentName, instrumentNameProblem, pluralize } from './index.js';

test('uses the singular only for exactly one', () => {
  assert.equal(pluralize(1, 'song'), '1 song');
  assert.equal(pluralize(2, 'song'), '2 songs');
  assert.equal(pluralize(0, 'member'), '0 members');
  assert.equal(pluralize(3, 'person', 'people'), '3 people');
});

test('capitalizes the first letter', () => {
  assert.equal(capitalize('guitar'), 'Guitar');
  assert.equal(capitalize('Flute'), 'Flute');
  assert.equal(capitalize(''), '');
});

test('formats instrument names in title case', () => {
  assert.equal(formatInstrumentName('  acoustic   GUITAR '), 'Acoustic Guitar');
  assert.equal(formatInstrumentName('cajon'), 'Cajon');
});

test('explains why an instrument name is not allowed', () => {
  assert.equal(instrumentNameProblem('flute', ['Vocals']), '');
  assert.match(instrumentNameProblem('vocals', ['Vocals']), /already/);
  assert.match(instrumentNameProblem('', []), /Type/);
  assert.match(instrumentNameProblem('a'.repeat(31), []), /30/);
  assert.match(instrumentNameProblem('drums!', []), /letters/);
});
