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
    // Nœuds Ligne Maîtrise : une station par objectif, donc pas de plafond.
    if (n.source === 'ligne') assert.ok(n.objectives.length >= 1, n.id);
    else assert.ok(n.objectives.length >= 3 && n.objectives.length <= 5, `${n.id} : 3 à 5 objectifs`);
    const oids = n.objectives.map((o) => o.id);
    assert.equal(new Set(oids).size, oids.length, `${n.id} : objectifs uniques`);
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
  const algo = getNode('algorithmique');
  assert.equal(isUnlocked(getNode('c'), {}), true, 'racine toujours ouverte');
  assert.equal(isUnlocked(algo, {}), false);
  const partial = { c: { validated: all('c').slice(0, 4) } };
  assert.equal(mastery(getNode('c'), partial), 80);
  assert.equal(isUnlocked(algo, partial), false, '80 % ne suffit pas');
  assert.equal(isUnlocked(algo, { c: { validated: all('c') } }), true);
  // Prérequis multiples (ML : Python + Probabilités)
  const ml = getNode('ml');
  assert.equal(isUnlocked(ml, { python: { validated: all('python') } }), false);
  assert.equal(isUnlocked(ml, { python: { validated: all('python') }, probabilites: { validated: all('probabilites') } }), true);
});

test('valider : +15 par objectif, +100 au nœud complet ; dévalider annule', () => {
  let p = {};
  const ids = all('c');
  let r;
  for (const id of ids) {
    r = toggleObjective(p, 'c', id, '2026-12-07');
    p = r.progress;
  }
  assert.equal(r.completed, true);
  assert.equal(p.c.completedAt, '2026-12-07');
  assert.equal(arbreXp(p), 15 * ids.length + 100);

  r = toggleObjective(p, 'c', 'o1', '2026-12-08');
  assert.equal(r.validated, false);
  assert.equal(r.progress.c.completedAt, undefined);
  assert.equal(arbreXp(r.progress), 15 * (ids.length - 1));
});

test('le bonus de nœud reste acquis si le catalogue ajoute un objectif', () => {
  // Simulé : completedAt enregistré, mais un objectif du catalogue n'est pas validé
  const p = { c: { validated: ['o1', 'o2', 'o3', 'o4'], completedAt: '2026-12-01' } };
  assert.equal(mastery(getNode('c'), p), 80);
  assert.equal(arbreXp(p), 60 + 100);
  // Valider l'objectif manquant ne redonne pas un 2e bonus
  const r = toggleObjective(p, 'c', 'o5', '2026-12-07');
  assert.equal(r.completed, false);
  assert.equal(arbreXp(r.progress), 75 + 100);
});

test('impossible de valider dans un nœud verrouillé', () => {
  assert.throws(() => toggleObjective({}, 'algorithmique', 'o1', '2026-12-07'), /verrouillé/);
  assert.throws(() => toggleObjective({}, 'c', 'o99', '2026-12-07'), /inconnu/);
});

test('les nœuds Ligne Maîtrise ne se cochent pas à la main', () => {
  assert.throws(() => toggleObjective({}, 'fondations', 'f1', '2026-12-07'), /Ligne Maîtrise/);
});

test('sessions d\'étude liées à un nœud', () => {
  const entries = [
    { actionId: 'etude', skillId: 'probabilites' },
    { actionId: 'etude', skillId: 'probabilites' },
    { actionId: 'etude' },
  ];
  assert.equal(studySessions(entries, 'probabilites'), 2);
});
