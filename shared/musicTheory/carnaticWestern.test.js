// FILE: shared/musicTheory/carnaticWestern.test.js
// PURPOSE: Test Carnatic and western note conversion.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { svaraToWestern, westernToSvara } from './carnaticWestern.js';

test('converts svaras to western notes using a key', () => {
  assert.equal(svaraToWestern('Sa', 'C'), 'C');
  assert.equal(svaraToWestern('Ga3', 'C', 'Shankarabharanam'), 'E');
  assert.equal(svaraToWestern('Ma2', 'C', 'Kalyani'), 'F#');
});

test('converts western notes to svaras using a raga', () => {
  assert.equal(westernToSvara('E', 'C'), 'Ga3');
  assert.equal(westernToSvara('F#', 'C', 'Kalyani'), 'Ma2');
});

test('preserves octave markers', () => {
  assert.equal(svaraToWestern("'Sa", 'C'), "C'");
  assert.equal(westernToSvara("C'", 'C'), "'Sa");
});
