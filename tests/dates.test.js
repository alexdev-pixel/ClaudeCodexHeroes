import { test } from 'node:test';
import assert from 'node:assert/strict';

import { toDateKey, addDays, relativeDay } from '../js/core/dates.js';

test('toDateKey utilise l\'heure locale', () => {
  assert.equal(toDateKey(new Date(2026, 11, 7, 23, 59)), '2026-12-07');
  assert.equal(toDateKey(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
});

test('addDays traverse les mois et les années', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('relativeDay : Aujourd\'hui, Hier, sinon date formatée', () => {
  const t = '2026-12-07';
  assert.equal(relativeDay(t, t), 'Aujourd\'hui');
  assert.equal(relativeDay('2026-12-06', t), 'Hier');
  assert.equal(relativeDay('2026-12-01', t, (d) => `le ${d}`), 'le 2026-12-01');
});
