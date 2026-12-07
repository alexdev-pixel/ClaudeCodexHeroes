import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validateLigne, parseLigne, applyLigne, LIGNE_NODES } from '../js/core/ligne.js';
import { arbreXp } from '../js/core/arbre.js';

// Données fictives uniquement.
const ligne = (stations) => ({ kind: 'codex-ligne', version: 1, generatedAt: '2026-12-07', stations });

test('7 lignes, 41 stations, ids uniques', () => {
  assert.equal(LIGNE_NODES.length, 7);
  const ids = LIGNE_NODES.flatMap((n) => n.objectives.map((o) => o.id));
  assert.equal(ids.length, 41);
  assert.equal(new Set(ids).size, 41);
});

test('validateLigne refuse les fichiers abîmés', () => {
  assert.equal(validateLigne(ligne([{ id: 'f1' }])), null);
  assert.match(validateLigne({ kind: 'codex-budget', version: 1 }), /Ligne Maîtrise/);
  assert.match(validateLigne({ ...ligne([]), version: 2 }), /Version/);
  assert.match(validateLigne({ kind: 'codex-ligne', version: 1 }), /stations/);
  assert.match(validateLigne(ligne([{ id: 'f1', validatedOn: '26/10/2026' }])), /n° 1/);
  assert.throws(() => parseLigne('pas du json'), /JSON/);
});

test('applyLigne : ajoute, ignore l\'inconnu, ne retire jamais', () => {
  const start = { fondations: { validated: ['f2'] } };
  const r = applyLigne(start, ligne([{ id: 'f1' }, { id: 'v2' }, { id: 'z9' }]), '2026-12-07');
  assert.equal(r.added, 2);
  assert.deepEqual(r.progress.fondations.validated.sort(), ['f1', 'f2']);
  assert.deepEqual(r.progress.lineaire.validated, ['v2']);
  assert.deepEqual(r.unknown, ['z9']);
  assert.deepEqual(start.fondations.validated, ['f2'], 'entrée non modifiée (fonction pure)');

  // Fichier qui « oublie » f2 (Ligne Maîtrise réinitialisée) : f2 reste acquise.
  const again = applyLigne(r.progress, ligne([{ id: 'f1' }]), '2026-12-08');
  assert.equal(again.added, 0);
  assert.deepEqual(again.progress.fondations.validated.sort(), ['f1', 'f2']);
});

test('ligne complète : bonus une seule fois, daté de la dernière station', () => {
  const stations = ['i1', 'i2', 'i3', 'i4'].map((id, k) => ({ id, validatedOn: `2026-11-0${k + 1}` }));
  const r = applyLigne({}, ligne(stations), '2026-12-07');
  assert.deepEqual(r.completed.map((n) => n.id), ['maths-ia']);
  assert.equal(r.progress['maths-ia'].completedAt, '2026-11-04');
  assert.equal(arbreXp(r.progress), 4 * 15 + 100);
  assert.equal(applyLigne(r.progress, ligne(stations), '2026-12-08').completed.length, 0);
});
