import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createStore,
  migrate,
  emptyState,
  parseImport,
  exportFileName,
  STORAGE_KEY,
  SCHEMA_VERSION,
} from '../js/core/store.js';
import { DEFAULT_SERMENTS } from '../js/core/catalog.js';
import { heroOf, statsXpOf, isEntryEditable } from '../js/core/xp.js';
import { monthSummary } from '../js/core/tresor.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    data,
  };
}

// L'id du trésor de guerre est aléatoire : on le neutralise pour comparer deux états.
const sansIds = (s) => ({ ...s, tresor: { ...s.tresor, warChest: { ...s.tresor.warChest, id: 'x' } } });

test('migrate : état vide ou corrompu → état par défaut', () => {
  assert.deepEqual(sansIds(migrate(null)), sansIds(emptyState()));
  assert.deepEqual(sansIds(migrate('nimporte quoi')), sansIds(emptyState()));
  assert.equal(migrate({ entries: [] }).version, SCHEMA_VERSION);
});

test('JSON illisible dans le stockage → état par défaut', () => {
  const store = createStore(memoryStorage({ [STORAGE_KEY]: '{oups' }));
  assert.deepEqual(store.get().entries, []);
});

test('addEntry sauvegarde et notifie', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  let calls = 0;
  store.subscribe(() => calls++);
  const e = store.addEntry('course', { qty: 8, date: '2026-12-07' });
  assert.equal(calls, 1);
  assert.equal(e.qty, 8);
  const saved = JSON.parse(storage.data[STORAGE_KEY]);
  assert.equal(saved.entries.length, 1);
  // Rechargement depuis le stockage
  assert.equal(createStore(storage).get().entries[0].actionId, 'course');
});

test('toggleSerment : une seule fois par jour, re-cocher annule', () => {
  const store = createStore(memoryStorage());
  assert.equal(store.toggleSerment('lever-tot', '2026-12-07'), true);
  assert.equal(store.get().entries.length, 1);
  assert.equal(store.toggleSerment('lever-tot', '2026-12-07'), false);
  assert.equal(store.get().entries.length, 0);
  assert.throws(() => store.toggleSerment('course'), /Serment inconnu/);
});

test('export puis import restitue les mêmes données', () => {
  const a = createStore(memoryStorage());
  a.addEntry('etude', { date: '2026-12-07' });
  a.setName('Alexandre le Brave');
  const b = createStore(memoryStorage());
  b.importJson(a.exportJson());
  assert.deepEqual(b.get(), a.get());
});

// ---------- Phase 1 ----------

test('migration v1 → v2 : serments par défaut ajoutés, entrées intactes', () => {
  const v1 = {
    version: 1,
    profile: { name: 'Alex' },
    entries: [{ id: 'e1', date: '2026-12-01', ts: 0, actionId: 'lever-tot' }],
  };
  const v2 = migrate(v1);
  assert.equal(v2.version, SCHEMA_VERSION);
  assert.deepEqual(v2.serments, DEFAULT_SERMENTS);
  assert.deepEqual(v2.entries, v1.entries);
  assert.equal(v2.profile.name, 'Alex');
  // Une sauvegarde v1 dans le stockage est migrée au chargement
  const store = createStore(memoryStorage({ [STORAGE_KEY]: JSON.stringify(v1) }));
  assert.equal(store.get().serments.length, 3);
});

test('migrate ne partage pas les objets par défaut entre deux états', () => {
  const a = emptyState();
  a.serments[0].label = 'modifié';
  assert.equal(emptyState().serments[0].label, 'Lever tôt');
});

test('notes : ajout, modification, effacement, normalisation', () => {
  const store = createStore(memoryStorage());
  const e = store.addEntry('course', { qty: 5, note: '  Bois de Vincennes  ' });
  assert.equal(store.get().entries[0].note, 'Bois de Vincennes');
  store.setEntryNote(e.id, 'x'.repeat(250));
  assert.equal(store.get().entries[0].note.length, 200);
  store.setEntryNote(e.id, '   ');
  assert.equal('note' in store.get().entries[0], false, 'note vide → champ supprimé');
  assert.equal(store.get().entries[0].qty, 5, 'le reste de l\'entrée est intact');
});

test('serments : ajouter (daté), renommer, archiver', () => {
  const store = createStore(memoryStorage());
  const s = store.addSerment('  Méditer  ', '2026-12-07');
  assert.deepEqual(
    { label: s.label, since: s.since, icon: s.icon },
    { label: 'Méditer', since: '2026-12-07', icon: '🕯️' },
  );
  store.renameSerment(s.id, 'Méditer 10 min');
  assert.equal(store.get().serments.at(-1).label, 'Méditer 10 min');
  assert.equal(store.get().serments.at(-1).id, s.id, 'id stable');
  assert.throws(() => store.renameSerment(s.id, '   '), /besoin d'un nom/);

  store.archiveSerment('douche-froide', '2026-12-08');
  const archived = store.get().serments.find((x) => x.id === 'douche-froide');
  assert.equal(archived.until, '2026-12-08');
  assert.equal(store.get().serments.length, 4, 'archivé, pas supprimé');
});

test('serments : 7 actifs au plus, 1 au moins', () => {
  const store = createStore(memoryStorage());
  for (let i = 0; i < 4; i++) store.addSerment(`S${i}`, '2026-12-07');
  assert.throws(() => store.addSerment('Un de trop', '2026-12-07'), /7 serments au plus/);

  const solo = createStore(memoryStorage());
  solo.archiveSerment('lever-tot', '2026-12-07');
  solo.archiveSerment('sport-matin', '2026-12-07');
  assert.throws(() => solo.archiveSerment('douche-froide', '2026-12-07'), /au moins un serment/);
});

test('toggleSerment refuse un serment inactif ce jour-là', () => {
  const store = createStore(memoryStorage());
  const s = store.addSerment('Méditer', '2026-12-07');
  assert.throws(() => store.toggleSerment(s.id, '2026-12-06'), /inactif/);
  assert.equal(store.toggleSerment(s.id, '2026-12-07'), true);
});

test('import : fichiers refusés avec un message clair, données intactes', () => {
  const store = createStore(memoryStorage());
  store.addEntry('etude', { date: '2026-12-07' });
  const before = store.get();
  const cases = [
    ['{oups', /JSON valide/],
    ['[1,2]', /pas une sauvegarde/],
    ['{"version":1}', /Chronique est absente/],
    ['{"entries":[{"id":"a","actionId":"etude","date":"7/12/2026"}]}', /entrée n° 1/],
    ['{"version":99,"entries":[]}', /plus récente/],
    ['{"version":2,"entries":[],"serments":[]}', /serments est illisible/],
  ];
  for (const [text, msg] of cases) {
    assert.throws(() => store.importJson(text), msg, text);
    assert.equal(store.get(), before, `données intactes après ${text}`);
  }
});

test('import : un export v1 est accepté et migré', () => {
  const state = parseImport(JSON.stringify({ version: 1, entries: [{ id: 'a', actionId: 'etude', date: '2026-12-07', ts: 0 }] }));
  assert.equal(state.version, SCHEMA_VERSION);
  assert.equal(state.serments.length, 3);
});

test('nom du fichier d\'export daté', () => {
  assert.equal(exportFileName('2026-12-07'), 'codex-du-heros-2026-12-07.json');
});

// ---------- Phases 2 et 3 : Trésor + Arbre ----------

test('migration v2 → v3 : Trésor initialisé, le reste intact', () => {
  const v2 = {
    version: 2,
    profile: { name: 'Alex' },
    serments: [{ id: 's_x', label: 'Méditer', icon: '🕯️', since: '2026-12-01' }],
    entries: [{ id: 'e1', date: '2026-12-01', ts: 0, actionId: 's_x', note: 'zen' }],
    tresor: { transactions: [], categories: [], warChest: null },
    arbre: { progress: {} },
  };
  const v3 = migrate(v2);
  assert.equal(v3.version, SCHEMA_VERSION);
  assert.deepEqual(v3.serments, v2.serments, 'serments perso conservés');
  assert.deepEqual(v3.entries, v2.entries);
  assert.equal(v3.tresor.categories.length, 8);
  assert.equal(v3.tresor.categories.every((c) => c.monthlyLimit === null), true);
  assert.match(v3.tresor.warChest.id, /^w_/);
  assert.deepEqual(v3.tresor.closedMonths, []);
});

test('migration v2 → v3 : des données Trésor existantes sont gardées', () => {
  const t = { id: 't1', date: '2026-12-01', type: 'butin', amount: 100 };
  const v3 = migrate({ version: 2, entries: [], tresor: { transactions: [t], categories: [], warChest: { label: 'Vélo', target: 50000, saved: 1000 } } });
  assert.deepEqual(v3.tresor.transactions, [t]);
  assert.equal(v3.tresor.warChest.label, 'Vélo');
  assert.equal(v3.tresor.warChest.saved, 1000);
  assert.ok(v3.tresor.warChest.id);
});

test('transactions : ajout validé, note, suppression', () => {
  const store = createStore(memoryStorage());
  const t = store.addTransaction({ type: 'tribut', amount: 1250, categoryId: 'courses', note: ' Marché ', date: '2026-12-07' });
  assert.deepEqual([t.amount, t.categoryId, t.note], [1250, 'courses', 'Marché']);
  const b = store.addTransaction({ type: 'butin', amount: 150000, categoryId: 'courses' });
  assert.equal('categoryId' in b, false, 'un butin n\'a pas de catégorie');
  assert.throws(() => store.addTransaction({ type: 'tribut', amount: 12.5, categoryId: 'courses' }), /Montant/);
  assert.throws(() => store.addTransaction({ type: 'tribut', amount: 100, categoryId: 'licorne' }), /catégorie/);
  assert.throws(() => store.addTransaction({ type: 'vol', amount: 100 }), /Type/);
  store.setTransactionNote(t.id, '');
  assert.equal('note' in store.get().tresor.transactions[0], false);
  store.removeTransaction(t.id);
  assert.equal(store.get().tresor.transactions.length, 1);
});

test('limites de catégorie : centimes ou null', () => {
  const store = createStore(memoryStorage());
  store.setCategoryLimit('courses', 30000);
  assert.equal(store.get().tresor.categories.find((c) => c.id === 'courses').monthlyLimit, 30000);
  store.setCategoryLimit('courses', null);
  assert.equal(store.get().tresor.categories.find((c) => c.id === 'courses').monthlyLimit, null);
});

test('clôture des mois via le store : entrée bonus + XP Volonté, une seule fois', () => {
  const store = createStore(memoryStorage());
  store.setCategoryLimit('courses', 30000);
  store.addTransaction({ type: 'tribut', amount: 1000, categoryId: 'courses', date: '2026-11-15' });
  const r = store.closeMonths('2026-12-01');
  assert.deepEqual(r.closed, ['2026-11']);
  assert.equal(r.bonuses.length, 1);
  assert.equal(statsXpOf(store.get()).volonte, 50);
  const bonus = store.get().entries.find((e) => e.actionId === 'mois-tenu');
  assert.equal(isEntryEditable(bonus, '2026-12-01'), false, 'bonus en lecture seule');
  // Baisser la limite après coup ne reprend rien (principe 3)
  store.setCategoryLimit('courses', 1);
  assert.equal(store.closeMonths('2026-12-02').closed.length, 0);
  assert.equal(statsXpOf(store.get()).volonte, 50);
});

test('trésor de guerre via le store : paliers récompensés une seule fois', () => {
  const store = createStore(memoryStorage());
  assert.deepEqual(store.updateWarChest({ label: 'Vélo de route', target: 100000, saved: 32000 }, '2026-12-07'), [1, 2, 3]);
  assert.equal(statsXpOf(store.get()).volonte, 90);
  assert.deepEqual(store.updateWarChest({ saved: 5000 }), [], 'retrait : rien de repris, rien de gagné');
  assert.equal(statsXpOf(store.get()).volonte, 90);
  assert.deepEqual(store.updateWarChest({ saved: 41000 }), [4]);
  store.newWarChest({ label: 'Triathlon', target: 50000 });
  assert.equal(store.get().tresor.warChest.saved, 0);
  assert.deepEqual(store.updateWarChest({ saved: 10000 }), [1, 2], 'nouvel objectif : paliers repartent de 1');
  assert.throws(() => store.updateWarChest({ saved: -1 }), /Montant/);
});

test('Arbre via le store : l\'XP compte dans l\'Intelligence du héros', () => {
  const store = createStore(memoryStorage());
  store.addEntry('etude', { date: '2026-12-07' });
  store.toggleObjective('c', 'o1', '2026-12-07');
  assert.equal(statsXpOf(store.get()).intelligence, 20 + 15);
  assert.equal(heroOf(store.get()).stats.intelligence.xp, 35);
  assert.throws(() => store.toggleObjective('algorithmique', 'o1'), /verrouillé/);
});

test('lier une session d\'étude à un savoir', () => {
  const store = createStore(memoryStorage());
  const e = store.addEntry('etude');
  store.setEntrySkill(e.id, 'probabilites');
  assert.equal(store.get().entries[0].skillId, 'probabilites');
  store.setEntrySkill(e.id, null);
  assert.equal('skillId' in store.get().entries[0], false);
  assert.throws(() => store.setEntrySkill(e.id, 'cuisine'), /inconnu/);
});

test('import : transactions illisibles refusées', () => {
  const store = createStore(memoryStorage());
  assert.throws(() => store.importJson('{"entries":[],"tresor":{"transactions":"oups"}}'), /Trésor/);
});

// ---------- Synchro budget Claude (SPEC §7.5) — données FICTIVES uniquement ----------

const fakeBudget = (over = {}) => ({
  kind: 'codex-budget',
  version: 1,
  generatedAt: '2026-12-07',
  source: 'Budget de test',
  warChest: { label: 'Objectif test', target: 100000, saved: 35000 },
  debts: [{ id: 'credit-test', label: 'Crédit test', monthly: 5000, first: '2026-10', last: '2026-11', type: 'Prêt' }],
  months: { '2026-12': { revenus: 200000, sorties: 150000, reste: 50000, limits: { courses: 25000, sorties: 0 } } },
  ...over,
});

test('migration v3 → v4 : plan à null, le reste intact', () => {
  const v4 = migrate({ version: 3, entries: [], tresor: { transactions: [], categories: [], warChest: { id: 'w1', label: 'X', target: 0, saved: 0 }, closedMonths: ['2026-10'] } });
  assert.equal(v4.version, SCHEMA_VERSION);
  assert.equal(v4.tresor.plan, null);
  assert.deepEqual(v4.tresor.closedMonths, ['2026-10']);
  assert.equal(v4.tresor.warChest.id, 'w1');
});

test('importBudget : plan + trésor de guerre, sans toucher aux transactions', () => {
  const store = createStore(memoryStorage());
  const t = store.addTransaction({ type: 'tribut', amount: 1000, categoryId: 'courses', date: '2026-12-02' });
  const wcId = store.get().tresor.warChest.id;
  const { steps } = store.importBudget(JSON.stringify(fakeBudget()), '2026-12-07');
  const st = store.get();
  assert.deepEqual(steps, [1, 2, 3], 'paliers gagnés comme une mise à jour manuelle');
  assert.equal(st.tresor.warChest.id, wcId, 'même objectif');
  assert.equal(st.tresor.warChest.target, 100000);
  assert.equal(st.tresor.plan.debts[0].id, 'credit-test');
  assert.deepEqual(st.tresor.transactions, [t]);
  // saved null → l'épargne saisie à la main est gardée
  store.importBudget(JSON.stringify(fakeBudget({ warChest: { label: 'Objectif test', target: 100000, saved: null } })));
  assert.equal(store.get().tresor.warChest.saved, 35000);
});

test('importBudget refuse un fichier invalide sans rien changer', () => {
  const store = createStore(memoryStorage());
  const before = store.get();
  const bad = [
    ['{oups', /JSON valide/],
    [JSON.stringify({ kind: 'autre' }), /pas un budget/],
    [JSON.stringify(fakeBudget({ version: 2 })), /Version/],
    [JSON.stringify(fakeBudget({ months: { '2026-13': {} } })), /mois/],
    [JSON.stringify(fakeBudget({ months: { '2026-12': { limits: { licorne: 100 } } } })), /inconnue/],
    [JSON.stringify(fakeBudget({ months: { '2026-12': { limits: { courses: 12.5 } } } })), /limite/],
    [JSON.stringify(fakeBudget({ debts: [{ id: 'x', label: 'X', monthly: 100, first: '2027-01', last: '2026-01' }] })), /dette n° 1/],
    [JSON.stringify(fakeBudget({ warChest: { target: -1 } })), /trésor de guerre/],
  ];
  for (const [text, msg] of bad) {
    assert.throws(() => store.importBudget(text), msg, text);
    assert.equal(store.get(), before);
  }
});

test('limite effective : le plan prime pour ses mois, la limite manuelle ailleurs', () => {
  const store = createStore(memoryStorage());
  store.setCategoryLimit('courses', 99900);
  store.importBudget(JSON.stringify(fakeBudget()), '2026-12-07');
  store.addTransaction({ type: 'tribut', amount: 30000, categoryId: 'courses', date: '2026-12-03' });
  store.addTransaction({ type: 'tribut', amount: 30000, categoryId: 'courses', date: '2027-01-03' });
  const dec = monthSummary(store.get().tresor, '2026-12').byCategory.find((c) => c.category.id === 'courses');
  const jan = monthSummary(store.get().tresor, '2027-01').byCategory.find((c) => c.category.id === 'courses');
  assert.deepEqual([dec.limit, dec.wounded], [25000, true], 'décembre : limite du plan');
  assert.deepEqual([jan.limit, jan.wounded], [99900, false], 'janvier : pas de plan → limite manuelle');
  const sorties = monthSummary(store.get().tresor, '2026-12').byCategory.find((c) => c.category.id === 'sorties');
  assert.equal(sorties.limit, null, 'poste à 0 € → pas de limite');
  assert.equal(monthSummary(store.get().tresor, '2026-12').planned.reste, 50000);
});

test('Dette vaincue : +50 XP une seule fois, quand la dernière échéance est passée', () => {
  const store = createStore(memoryStorage());
  store.importBudget(JSON.stringify(fakeBudget({ warChest: null })), '2026-11-15');
  assert.equal(store.vanquishDebts('2026-11-20').length, 0, 'dernière échéance ce mois-ci : pas encore');
  const won = store.vanquishDebts('2026-12-01');
  assert.equal(won.length, 1);
  assert.equal(won[0].note, 'Crédit test');
  assert.equal(statsXpOf(store.get()).volonte, 50);
  assert.equal(store.vanquishDebts('2026-12-02').length, 0, 'une seule fois');
  // Une nouvelle synchro avec la même dette ne la redonne pas
  store.importBudget(JSON.stringify(fakeBudget({ warChest: null })));
  assert.equal(store.vanquishDebts('2027-01-01').length, 0);
  const bonus = store.get().entries.find((e) => e.actionId === 'dette-vaincue');
  assert.equal(isEntryEditable(bonus, '2026-12-01'), false);
});

test('migration v4 → v5 : ancienne branche Maths retirée, sessions d\'étude redirigées', () => {
  const v5 = migrate({
    version: 4,
    entries: [
      { id: 'e1', date: '2026-12-01', actionId: 'etude', skillId: 'probas' },
      { id: 'e2', date: '2026-12-01', actionId: 'etude', skillId: 'python' },
      { id: 'e3', date: '2026-12-01', actionId: 'etude' },
    ],
    arbre: { progress: { arithmetique: { validated: ['o1'] }, c: { validated: ['o1', 'o2'] } } },
  });
  assert.equal(v5.version, SCHEMA_VERSION);
  assert.deepEqual(v5.arbre.progress, { c: { validated: ['o1', 'o2'] } });
  assert.equal(v5.arbre.ligneSyncedAt, null);
  assert.deepEqual(v5.entries.map((e) => e.skillId), ['probabilites', 'python', undefined]);
});

test('importLigne : stations ajoutées, XP d\'Intelligence, date de synchro', () => {
  const store = createStore(memoryStorage());
  const file = (stations) => JSON.stringify({ kind: 'codex-ligne', version: 1, stations });
  const r = store.importLigne(file([{ id: 'f1', validatedOn: '2026-10-26' }, { id: 'a1' }]), '2026-12-07');
  assert.equal(r.added, 2);
  assert.equal(statsXpOf(store.get()).intelligence, 30);
  assert.equal(store.get().arbre.ligneSyncedAt, '2026-12-07');
  assert.equal(store.importLigne(file([{ id: 'f1' }]), '2026-12-08').added, 0, 'déjà acquise');
  assert.equal(statsXpOf(store.get()).intelligence, 30, 'rien de retiré');
  assert.throws(() => store.importLigne('{"kind":"codex-budget"}'), /Ligne Maîtrise/);
});
