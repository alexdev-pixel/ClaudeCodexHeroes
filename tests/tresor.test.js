import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  monthKey,
  addMonths,
  monthLabel,
  monthSummary,
  isMonthHeld,
  monthsToClose,
  closeMonths,
  warChestStep,
  newSteps,
} from '../js/core/tresor.js';
import { DEFAULT_CATEGORIES } from '../js/core/catalog.js';

const cats = (limits = {}) => DEFAULT_CATEGORIES.map((c) => ({ ...c, monthlyLimit: limits[c.id] ?? null }));
const tribut = (date, categoryId, amount) => ({ id: `${date}${categoryId}${amount}`, date, type: 'tribut', categoryId, amount });
const butin = (date, amount) => ({ id: `b${date}${amount}`, date, type: 'butin', amount });

test('mois : clé, ajout, libellé', () => {
  assert.equal(monthKey('2026-12-07'), '2026-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthLabel('2026-11'), 'Novembre 2026');
});

test('bilan du mois : butin, tributs, solde, Blessé', () => {
  const tresor = {
    categories: cats({ courses: 10000 }),
    transactions: [
      butin('2026-12-01', 150000),
      tribut('2026-12-02', 'courses', 6000),
      tribut('2026-12-05', 'courses', 5000),
      tribut('2026-12-05', 'sorties', 9999),
      tribut('2026-11-30', 'courses', 99999), // autre mois
    ],
  };
  const s = monthSummary(tresor, '2026-12');
  assert.equal(s.butin, 150000);
  assert.equal(s.tributs, 20999);
  assert.equal(s.solde, 129001);
  assert.equal(s.transactions.length, 4);
  const courses = s.byCategory.find((c) => c.category.id === 'courses');
  assert.deepEqual([courses.spent, courses.wounded], [11000, true]);
  const sorties = s.byCategory.find((c) => c.category.id === 'sorties');
  assert.equal(sorties.wounded, false, 'pas de limite → jamais Blessé');
});

test('mois tenu : ≥ 1 tribut, ≥ 1 limite, aucune limite dépassée', () => {
  const base = { categories: cats({ courses: 10000 }), transactions: [tribut('2026-11-02', 'courses', 9000)] };
  assert.equal(isMonthHeld(base, '2026-11'), true);
  assert.equal(isMonthHeld({ ...base, transactions: [...base.transactions, tribut('2026-11-03', 'divers', 500000)] }, '2026-11'), true, 'catégorie sans limite ignorée');
  assert.equal(isMonthHeld({ ...base, transactions: [tribut('2026-11-02', 'courses', 10001)] }, '2026-11'), false);
  assert.equal(isMonthHeld({ ...base, categories: cats() }, '2026-11'), false, 'aucune limite → pas de bonus gratuit');
  assert.equal(isMonthHeld({ ...base, transactions: [butin('2026-11-01', 100)] }, '2026-11'), false, 'aucun tribut');
});

test('clôture : seulement les mois passés, une seule fois', () => {
  const tresor = {
    categories: cats({ courses: 10000 }),
    closedMonths: ['2026-09'],
    transactions: [
      tribut('2026-09-10', 'courses', 100),
      tribut('2026-10-10', 'courses', 20000), // dépassé
      tribut('2026-11-10', 'courses', 100), // tenu
      tribut('2026-12-01', 'courses', 100), // mois en cours
    ],
  };
  assert.deepEqual(monthsToClose(tresor, '2026-12-07'), ['2026-10', '2026-11']);
  const r = closeMonths(tresor, '2026-12-07');
  assert.deepEqual(r.closedMonths, ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(r.bonuses, [{ actionId: 'mois-tenu', date: '2026-12-07', ref: '2026-11', note: 'Novembre 2026' }]);
  // Rejouer la clôture ne donne rien de plus
  assert.deepEqual(closeMonths({ ...tresor, closedMonths: r.closedMonths }, '2026-12-08').bonuses, []);
});

test('trésor de guerre : paliers de 10 %, plafonnés', () => {
  assert.equal(warChestStep({ target: 0, saved: 500 }), 0);
  assert.equal(warChestStep({ target: 100000, saved: 9999 }), 0);
  assert.equal(warChestStep({ target: 100000, saved: 35000 }), 3);
  assert.equal(warChestStep({ target: 100000, saved: 250000 }), 10);
});

test('paliers : seuls les nouveaux paliers de CET objectif sont récompensés', () => {
  const wc = { id: 'w1', target: 100000, saved: 35000 };
  assert.deepEqual(newSteps([], wc), [1, 2, 3]);
  const done = [1, 2, 3].map((qty) => ({ actionId: 'coffre-palier', qty, ref: 'w1' }));
  assert.deepEqual(newSteps(done, { ...wc, saved: 10000 }), [], 'redescendre ne rapporte rien');
  assert.deepEqual(newSteps(done, { ...wc, saved: 52000 }), [4, 5]);
  assert.deepEqual(newSteps(done, { id: 'w2', target: 100000, saved: 20000 }), [1, 2], 'nouvel objectif');
});
