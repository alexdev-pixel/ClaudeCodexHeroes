import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseEuros, formatEuros, toInputValue } from '../js/core/money.js';

test('parseEuros : formats acceptés → centimes entiers (SPEC §7.1)', () => {
  assert.equal(parseEuros('12'), 1200);
  assert.equal(parseEuros('12,5'), 1250);
  assert.equal(parseEuros('12,50'), 1250);
  assert.equal(parseEuros('12.50'), 1250);
  assert.equal(parseEuros(' 1 234,56 € '), 123456);
  assert.equal(parseEuros('0,10'), 10);
  // Le piège des flottants : 0.29 × 100 = 28.999999999999996 en JS
  assert.equal(parseEuros('0,29'), 29);
  assert.equal(parseEuros('1000000'), 100_000_000);
});

test('parseEuros : montants refusés', () => {
  for (const bad of ['', '   ', '0', '0,00', '-5', '12,345', 'abc', '12,5,0', '1000000,01', '1e3']) {
    assert.equal(parseEuros(bad), null, JSON.stringify(bad));
  }
});

test('formatEuros : espace des milliers, virgule, signe', () => {
  assert.equal(formatEuros(123456), '1\u00a0234,56 €');
  assert.equal(formatEuros(5), '0,05 €');
  assert.equal(formatEuros(0), '0,00 €');
  assert.equal(formatEuros(-1250), '−12,50 €');
  assert.equal(formatEuros(123456, { cents: false }), '1\u00a0235 €');
});

test('toInputValue : centimes → texte modifiable', () => {
  assert.equal(toInputValue(1250), '12,50');
  assert.equal(toInputValue(1200), '12');
  assert.equal(toInputValue(1205), '12,05');
  assert.equal(toInputValue(0), '');
  assert.equal(parseEuros(toInputValue(98765)), 98765, 'aller-retour');
});

test('parseEuros accepte les espaces insécables (copier-coller d\'un montant affiché)', () => {
  assert.equal(parseEuros('1\u00a0234,56\u00a0€'), 123456);
  assert.equal(parseEuros('1\u202f234,56'), 123456);
});
