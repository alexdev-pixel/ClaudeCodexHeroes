// Règles de l'Arbre des Savoirs — SPEC.md §8.2. Fonctions pures, testées dans tests/arbre.test.js.

import { MASTERY_THRESHOLD, OBJECTIVE_XP, NODE_BONUS_XP } from './catalog.js';
import { NODES, getNode } from './skills.js';

const validatedOf = (progress, nodeId) => new Set(progress[nodeId]?.validated ?? []);

/** Maîtrise d'un nœud en % (entier), selon les objectifs du catalogue actuel. */
export function mastery(node, progress) {
  if (!node.objectives.length) return 0;
  const done = validatedOf(progress, node.id);
  const n = node.objectives.filter((o) => done.has(o.id)).length;
  return Math.floor((100 * n) / node.objectives.length);
}

/** Déverrouillé si tous les prérequis sont maîtrisés à MASTERY_THRESHOLD %. */
export function isUnlocked(node, progress) {
  return node.prereqs.every((id) => {
    const p = getNode(id);
    return p && mastery(p, progress) >= MASTERY_THRESHOLD;
  });
}

/** XP d'Intelligence venant de l'Arbre : 15 × objectifs validés + 100 × nœuds complétés. */
export function arbreXp(progress = {}) {
  let xp = 0;
  for (const p of Object.values(progress)) {
    xp += OBJECTIVE_XP * (p.validated?.length ?? 0);
    if (p.completedAt) xp += NODE_BONUS_XP;
  }
  return xp;
}

/**
 * Valide / dévalide un objectif. Retourne { progress, validated, completed }
 * (`completed` = le nœud vient d'atteindre 100 %). Lève une Error si le nœud est verrouillé.
 */
export function toggleObjective(progress, nodeId, objectiveId, todayKey) {
  const node = getNode(nodeId);
  if (!node || !node.objectives.some((o) => o.id === objectiveId)) {
    throw new Error(`Objectif inconnu : ${nodeId}/${objectiveId}`);
  }
  if (node.source === 'ligne') throw new Error(`${node.label} se met à jour depuis Ligne Maîtrise.`);
  if (!isUnlocked(node, progress)) throw new Error(`${node.label} est encore verrouillé.`);

  const done = validatedOf(progress, nodeId);
  const prev = progress[nodeId] ?? {};
  let next;
  let validated;
  if (done.has(objectiveId)) {
    done.delete(objectiveId);
    validated = false;
    // Dévalider = annuler : le bonus du nœud tombe aussi (SPEC §8.2).
    next = { validated: [...done] };
  } else {
    done.add(objectiveId);
    validated = true;
    next = { ...prev, validated: [...done] };
  }
  const nextProgress = { ...progress, [nodeId]: next };
  let completed = false;
  if (validated && !next.completedAt && mastery(node, nextProgress) >= 100) {
    next.completedAt = todayKey;
    completed = true;
  }
  return { progress: nextProgress, validated, completed };
}

/** Nombre de sessions d'étude de la Chronique liées à un nœud. */
export function studySessions(entries, nodeId) {
  return entries.filter((e) => e.skillId === nodeId).length;
}

/** Vue d'ensemble d'une branche, prête à afficher. */
export function branchView(branchId, progress) {
  return NODES.filter((n) => n.branch === branchId).map((node) => ({
    node,
    mastery: mastery(node, progress),
    unlocked: isUnlocked(node, progress),
    completed: Boolean(progress[node.id]?.completedAt),
  }));
}
