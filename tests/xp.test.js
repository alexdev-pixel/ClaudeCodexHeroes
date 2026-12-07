import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  xpToReach,
  levelFromXp,
  progress,
  baseXp,
  streakMultiplier,
  fullDays,
  currentStreak,
  computeStatsXp,
  heroClass,
  computeHero,
  isActiveOn,
  isEntryEditable,
  entryXp,
} from '../js/core/xp.js';
import { getAction } from '../js/core/catalog.js';
import { addDays } from '../js/core/dates.js';

const serments = (date) =>
  ['lever-tot', 'sport-matin', 'douche-froide'].map((actionId, i) => ({
    id: `${date}-${i}`,
    date,
    ts: 0,
    actionId,
  }));

test('courbe de niveau : valeurs de SPEC §3.1', () => {
  assert.equal(xpToReach(1), 0);
  assert.equal(xpToReach(2), 100);
  assert.equal(xpToReach(5), 1000);
  assert.equal(xpToReach(10), 4500);
  assert.equal(xpToReach(20), 19000);
});

test('levelFromXp est l\'inverse exact de xpToReach', () => {
  for (let l = 1; l <= 60; l++) {
    assert.equal(levelFromXp(xpToReach(l)), l, `pile au niveau ${l}`);
    if (l > 1) assert.equal(levelFromXp(xpToReach(l) - 1), l - 1, `juste avant ${l}`);
  }
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(-5), 1);
});

test('progress donne la progression dans le niveau courant', () => {
  const p = progress(150);
  assert.equal(p.level, 2);
  assert.equal(p.current, 50);
  assert.equal(p.needed, 200);
  assert.equal(p.ratio, 0.25);
});

test('baseXp : base + perUnit × min(qty, cap)', () => {
  assert.equal(baseXp(getAction('muscu-seance')), 30);
  assert.equal(baseXp(getAction('course'), 8), 10 + 5 * 8);
  assert.equal(baseXp(getAction('course'), 100), 10 + 5 * 42, 'plafonné à 42 km');
  assert.equal(baseXp(getAction('course'), -3), 10, 'quantité négative ignorée');
  assert.equal(baseXp(getAction('course'), 2.5), 22, 'arrondi à l\'entier inférieur');
  assert.equal(baseXp(null), 0);
});

test('multiplicateur de série : ×1 à ×1,5, plafonné à 30 jours', () => {
  assert.equal(streakMultiplier(0), 1);
  assert.equal(streakMultiplier(15), 1.25);
  assert.equal(streakMultiplier(30), 1.5);
  assert.equal(streakMultiplier(90), 1.5);
});

test('un jour n\'est tenu que si tous les serments sont cochés', () => {
  const partial = serments('2026-12-01').slice(0, 2);
  assert.equal(fullDays(partial).size, 0);
  assert.ok(fullDays(serments('2026-12-01')).has('2026-12-01'));
});

test('série en cours : aujourd\'hui non fini ne casse pas la série', () => {
  const t = '2026-12-07';
  const entries = [...serments(addDays(t, -2)), ...serments(addDays(t, -1))];
  assert.equal(currentStreak(entries, t), 2);
  assert.equal(currentStreak([...entries, ...serments(t)], t), 3);
  // Un trou casse la série
  const gap = [...serments(addDays(t, -3)), ...serments(addDays(t, -1))];
  assert.equal(currentStreak(gap, t), 1);
});

test('le bonus de série s\'applique aux serments du jour suivant', () => {
  const start = '2026-11-01';
  const entries = [];
  for (let i = 0; i < 16; i++) entries.push(...serments(addDays(start, i)));
  // Jour 0 : série veille = 0 → ×1 ; jour i : série veille = i → floor(10 × (1 + 0,5 × i/30))
  let expected = 0;
  for (let i = 0; i < 16; i++) expected += 3 * Math.floor(10 * (1 + (0.5 * i) / 30));
  assert.equal(computeStatsXp(entries).volonte, expected);
});

test('computeStatsXp répartit l\'XP par stat et ignore les actions inconnues', () => {
  const entries = [
    { id: '1', date: '2026-12-07', ts: 0, actionId: 'muscu-seance' },
    { id: '2', date: '2026-12-07', ts: 0, actionId: 'course', qty: 10 },
    { id: '3', date: '2026-12-07', ts: 0, actionId: 'etude' },
    { id: '4', date: '2026-12-07', ts: 0, actionId: 'action-supprimee' },
  ];
  assert.deepEqual(computeStatsXp(entries), {
    force: 30,
    endurance: 60,
    intelligence: 20,
    charisme: 0,
    volonte: 0,
  });
});

test('classe du héros (SPEC §5.1)', () => {
  const lv = (force, endurance, intelligence, charisme, volonte) => ({ force, endurance, intelligence, charisme, volonte });
  assert.equal(heroClass(lv(1, 1, 1, 1, 1)), 'Novice');
  assert.equal(heroClass(lv(5, 2, 1, 1, 1)), 'Guerrier');
  assert.equal(heroClass(lv(2, 2, 6, 1, 3)), 'Mage');
  assert.equal(heroClass(lv(4, 4, 3, 3, 5)), 'Paladin');
  assert.equal(heroClass(lv(4, 4, 2, 3, 5)), 'Moine', 'une stat < 3 → pas Paladin');
  assert.equal(heroClass(lv(3, 3, 1, 1, 1)), 'Guerrier', 'égalité → ordre du tableau');
});

test('computeHero : héros vierge', () => {
  const h = computeHero([]);
  assert.equal(h.hero.level, 1);
  assert.equal(h.className, 'Novice');
  assert.equal(h.totalXp, 0);
});

// ---------- Phase 1 : serments personnalisés (SPEC §4.2) ----------

const entry = (date, actionId, i = 0) => ({ id: `${date}-${actionId}-${i}`, date, ts: 0, actionId });

test('isActiveOn : since inclus, until exclu', () => {
  const s = { id: 'x', label: 'X', since: '2026-12-05', until: '2026-12-08' };
  assert.equal(isActiveOn(s, '2026-12-04'), false);
  assert.equal(isActiveOn(s, '2026-12-05'), true);
  assert.equal(isActiveOn(s, '2026-12-07'), true);
  assert.equal(isActiveOn(s, '2026-12-08'), false);
  assert.equal(isActiveOn({ since: '2000-01-01' }, '2099-01-01'), true);
});

test('ajouter un serment ne casse pas les jours passés (principe 3)', () => {
  const t = '2026-12-07';
  const defaults = [
    { id: 'lever-tot', label: 'Lever tôt', since: '2000-01-01' },
    { id: 'sport-matin', label: 'Sport', since: '2000-01-01' },
    { id: 'douche-froide', label: 'Douche', since: '2000-01-01' },
  ];
  const withNew = [...defaults, { id: 's_med', label: 'Méditer', since: t }];
  const entries = [...serments(addDays(t, -2)), ...serments(addDays(t, -1))];

  const xpBefore = computeStatsXp(entries, defaults).volonte;
  assert.equal(computeStatsXp(entries, withNew).volonte, xpBefore, 'XP passée identique');
  assert.equal(currentStreak(entries, t, withNew), 2, 'série intacte');

  // Aujourd'hui, le nouveau serment compte : les 3 anciens ne suffisent plus
  const today3 = [...entries, ...serments(t)];
  assert.equal(fullDays(today3, withNew).has(t), false);
  assert.equal(fullDays([...today3, entry(t, 's_med')], withNew).has(t), true);
});

test('archiver un serment : ses entrées gardent leur XP, il ne compte plus ensuite', () => {
  const list = [
    { id: 'lever-tot', label: 'Lever tôt', since: '2000-01-01' },
    { id: 'sport-matin', label: 'Sport', since: '2000-01-01' },
    { id: 'douche-froide', label: 'Douche', since: '2000-01-01', until: '2026-12-07' },
  ];
  const past = serments('2026-12-06');
  assert.equal(computeStatsXp(past, list).volonte, 30, 'les 3 entrées d\'hier comptent');
  const t = [entry('2026-12-07', 'lever-tot'), entry('2026-12-07', 'sport-matin')];
  assert.ok(fullDays(t, list).has('2026-12-07'), 'jour tenu sans le serment archivé');
});

test('un serment perso rapporte 10 XP de Volonté × multiplicateur', () => {
  const list = [{ id: 's_med', label: 'Méditer', since: '2026-12-01' }];
  const entries = [entry('2026-12-01', 's_med'), entry('2026-12-02', 's_med')];
  const full = fullDays(entries, list);
  assert.equal(entryXp(entries[0], full, list), 10);
  assert.equal(entryXp(entries[1], full, list), Math.floor(10 * (1 + 0.5 / 30)));
  assert.equal(computeHero(entries, list).stats.volonte.xp, 20);
});

test('isEntryEditable : serments modifiables le jour même seulement (SPEC §4.4)', () => {
  const t = '2026-12-07';
  assert.equal(isEntryEditable(entry(t, 'lever-tot'), t), true);
  assert.equal(isEntryEditable(entry('2026-12-06', 'lever-tot'), t), false);
  assert.equal(isEntryEditable(entry('2026-12-06', 'course'), t), true, 'action passée : modifiable');
});
