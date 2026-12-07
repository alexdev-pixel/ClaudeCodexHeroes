// Synchro avec Ligne Maîtrise (app de maths → branche Maths de l'Arbre) — SPEC.md §8.4.
// Fonctions pures. La synchro ne fait qu'AJOUTER des stations : elle ne retire jamais d'XP.

import { NODES } from './skills.js';
import { mastery } from './arbre.js';

export const LIGNE_KIND = 'codex-ligne';
export const LIGNE_VERSION = 1;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Nœuds alimentés par Ligne Maîtrise. */
export const LIGNE_NODES = NODES.filter((n) => n.source === 'ligne');

/** Retourne un message d'erreur en français, ou null si le fichier est valide. */
export function validateLigne(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.kind !== LIGNE_KIND) {
    return 'Ce fichier n\'est pas une progression Ligne Maîtrise.';
  }
  if (data.version !== LIGNE_VERSION) return `Version inconnue (${data.version}) : mets l'app à jour.`;
  if (data.generatedAt != null && !DATE_RE.test(data.generatedAt)) return 'Fichier abîmé : date de génération illisible.';
  if (!Array.isArray(data.stations)) return 'Fichier abîmé : la liste des stations est absente.';
  for (const [i, s] of data.stations.entries()) {
    const ok = s && typeof s.id === 'string' && s.id && (s.validatedOn == null || DATE_RE.test(s.validatedOn));
    if (!ok) return `Fichier abîmé : la station n° ${i + 1} est illisible.`;
  }
  return null;
}

/** Lit le texte d'un fichier de progression. Lève une Error au message affichable si invalide. */
export function parseLigne(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Fichier illisible : ce n\'est pas un JSON valide.');
  }
  const error = validateLigne(data);
  if (error) throw new Error(error);
  return data;
}

/**
 * Applique un fichier Ligne Maîtrise à arbre.progress.
 * Retourne { progress, added, completed, unknown } :
 * - added : nombre de stations nouvellement validées (+15 XP chacune) ;
 * - completed : nœuds qui viennent d'atteindre 100 % (+100 XP chacun) ;
 * - unknown : ids de stations absentes du catalogue (Ligne Maîtrise plus récente que l'app).
 */
export function applyLigne(progress, ligne, todayKey) {
  const dateOf = new Map(ligne.stations.map((s) => [s.id, s.validatedOn ?? todayKey]));
  const known = new Set();
  const next = { ...progress };
  let added = 0;
  const completed = [];

  for (const node of LIGNE_NODES) {
    const ids = node.objectives.map((o) => o.id).filter((id) => dateOf.has(id));
    ids.forEach((id) => known.add(id));
    const prev = progress[node.id] ?? {};
    const done = new Set(prev.validated ?? []);
    const fresh = ids.filter((id) => !done.has(id));
    if (fresh.length === 0) continue;

    fresh.forEach((id) => done.add(id));
    added += fresh.length;
    const entry = { ...prev, validated: [...done] };
    next[node.id] = entry;
    if (!entry.completedAt && mastery(node, next) >= 100) {
      // Date de la dernière station validée : la ligne a été terminée ce jour-là.
      entry.completedAt = node.objectives.map((o) => dateOf.get(o.id) ?? todayKey).sort().at(-1);
      completed.push(node);
    }
  }

  const unknown = ligne.stations.map((s) => s.id).filter((id) => !known.has(id));
  return { progress: next, added, completed, unknown };
}
