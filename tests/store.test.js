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

test('migrate : état vide ou corrompu → état par défaut', () => {
  assert.deepEqual(migrate(null), emptyState());
  assert.deepEqual(migrate('nimporte quoi'), emptyState());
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
  assert.equal(v2.version, 2);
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
