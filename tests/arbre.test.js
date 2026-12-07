import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mastery, isUnlocked, arbreXp, toggleObjective, studySessions } from '../js/core/arbre.js';
import { NODES, BRANCHES, getNode } from '../js/core/skills.js';

const all = (nodeId) => getNode(nodeId).objectives.map((o) => o.id);

test('catalogue : ids uniques, prérequis existants, pas de cycle', () => {
  const ids = NODES.map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length);
  const branches = new Set(BRANCHES.map((b) => b.id));
  for (const n of NODES) {
    assert.ok(branches.has(n.branch), n.id);
    assert.ok(n.objectives.length >= 3 && n.objectives.length <= 5, `${n.id} : 3 à 5 objectifs`);
    for (const p of n.prereqs) assert.ok(getNode(p), `${n.id} → ${p}`);
  }
  // Pas de cycle : on doit pouvoir tout ordonner
  const done = new Set();
  let progress = true;
  while (progress) {
    progress = false;
    for (const n of NODES) {
      if (!done.has(n.id) && n.prereqs.every((p) => done.has(p))) {
        done.add(n.id);
        progress = true;
      }
    }
  }
  assert.equal(done.size, NODES.length);
});

test('maîtrise et verrouillage (MASTERY_THRESHOLD = 100)', () => {
  const algebre = getNode('algebre');
  assert.equal(isUnlocked(getNode('arithmetique'), {}), true, 'racine toujours ouverte');
  assert.equal(isUnlocked(algebre, {}), false);
  const partial = { arithmetique: { validated: all('arithmetique').slice(0, 3) } };
  assert.equal(mastery(getNode('arithmetique'), partial), 75);
  assert.equal(isUnlocked(algebre, partial), false, '75 % ne suffit pas');
  assert.equal(isUnlocked(algebre, { arithmetique: { validated: all('arithmetique') } }), true);
  // Prérequis multiples (ML : Python + Statistiques)
  const ml = getNode('ml');
  assert.equal(isUnlocked(ml, { python: { validated: all('python') } }), false);
  assert.equal(isUnlocked(ml, { python: { validated: all('python') }, statistiques: { validated: all('statistiques') } }), true);
});

test('valider : +15 par objectif, +100 au nœud complet ; dévalider annule', () => {
  let p = {};
  const ids = all('arithmetique');
  let r;
  for (const id of ids) {
    r = toggleObjective(p, 'arithmetique', id, '2026-12-07');
    p = r.progress;
  }
  assert.equal(r.completed, true);
  assert.equal(p.arithmetique.completedAt, '2026-12-07');
  assert.equal(arbreXp(p), 15 * ids.length + 100);

  r = toggleObjective(p, 'arithmetique', 'o1', '2026-12-08');
  assert.equal(r.validated, false);
  assert.equal(r.progress.arithmetique.completedAt, undefined);
  assert.equal(arbreXp(r.progress), 15 * (ids.length - 1));
});

test('le bonus de nœud reste acquis si le catalogue ajoute un objectif', () => {
  // Simulé : completedAt enregistré, mais un objectif du catalogue n'est pas validé
  const p = { arithmetique: { validated: ['o1', 'o2', 'o3'], completedAt: '2026-12-01' } };
  assert.equal(mastery(getNode('arithmetique'), p), 75);
  assert.equal(arbreXp(p), 45 + 100);
  // Valider l'objectif manquant ne redonne pas un 2e bonus
  const r = toggleObjective(p, 'arithmetique', 'o4', '2026-12-07');
  assert.equal(r.completed, false);
  assert.equal(arbreXp(r.progress), 60 + 100);
});

test('impossible de valider dans un nœud verrouillé', () => {
  assert.throws(() => toggleObjective({}, 'algebre', 'o1', '2026-12-07'), /verrouillé/);
  assert.throws(() => toggleObjective({}, 'arithmetique', 'o99', '2026-12-07'), /inconnu/);
});

test('sessions d\'étude liées à un nœud', () => {
  const entries = [
    { actionId: 'etude', skillId: 'probas' },
    { actionId: 'etude', skillId: 'probas' },
    { actionId: 'etude' },
  ];
  assert.equal(studySessions(entries, 'probas'), 2);
});
