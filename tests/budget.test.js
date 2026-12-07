import { test } from 'node:test';
import assert from 'node:assert/strict';

import { monthsInclusive, debtStatus, debtsToVanquish, totalDebtRemaining, validateBudget } from '../js/core/budget.js';

// Données FICTIVES : jamais de vrais montants dans le dépôt (SPEC §7.5).
const debt = { id: 'd1', label: 'Crédit test', monthly: 5000, first: '2026-12', last: '2027-03' };

test('monthsInclusive', () => {
  assert.equal(monthsInclusive('2026-12', '2027-03'), 4);
  assert.equal(monthsInclusive('2026-12', '2026-12'), 1);
  assert.equal(monthsInclusive('2027-01', '2026-12'), 0);
});

test('debtStatus : le mois en cours compte comme payé (comme la Sheet)', () => {
  assert.deepEqual(debtStatus(debt, '2026-11'), { total: 4, paid: 0, remaining: 20000, ratio: 0, vanquished: false, lastThisMonth: false });
  assert.deepEqual(debtStatus(debt, '2026-12'), { total: 4, paid: 1, remaining: 15000, ratio: 0.25, vanquished: false, lastThisMonth: false });
  assert.equal(debtStatus(debt, '2027-03').remaining, 0);
  assert.equal(debtStatus(debt, '2027-03').lastThisMonth, true);
  assert.equal(debtStatus(debt, '2027-04').vanquished, true);
  assert.equal(debtStatus(debt, '2030-01').paid, 4, 'borné au total');
});

test('debtsToVanquish : seulement après la dernière échéance, sans doublon', () => {
  const tresor = { plan: { debts: [debt, { ...debt, id: 'd2', last: '2027-09' }] } };
  assert.deepEqual(debtsToVanquish(tresor, [], '2027-03-31'), []);
  assert.deepEqual(debtsToVanquish(tresor, [], '2027-04-01'), [{ actionId: 'dette-vaincue', date: '2027-04-01', ref: 'd1', note: 'Crédit test' }]);
  assert.deepEqual(debtsToVanquish(tresor, [{ actionId: 'dette-vaincue', ref: 'd1' }], '2027-04-01'), []);
  assert.deepEqual(debtsToVanquish({ plan: null }, [], '2027-04-01'), [], 'pas de plan');
});

test('totalDebtRemaining', () => {
  const tresor = { plan: { debts: [debt, { ...debt, id: 'd2', monthly: 1000 }] } };
  assert.equal(totalDebtRemaining(tresor, '2026-12'), 15000 + 3000);
});

test('validateBudget : un budget minimal est valide', () => {
  assert.equal(validateBudget({ kind: 'codex-budget', version: 1 }), null);
});
