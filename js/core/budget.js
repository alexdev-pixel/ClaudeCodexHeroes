// Synchro avec le budget Claude (Sheet → app) — SPEC.md §7.5. Fonctions pures.
// ⚠️ Aucune donnée réelle ici : seulement le format et les règles. Les montants vivent
// dans la Sheet, dans prive/ (ignoré par git) et dans l'app sur le téléphone.

import { DEFAULT_CATEGORIES } from './catalog.js';
import { monthKey } from './tresor.js';

export const BUDGET_KIND = 'codex-budget';
export const BUDGET_VERSION = 1;

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORY_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
const isCents = (n) => Number.isInteger(n) && n >= 0;

/** Retourne un message d'erreur en français, ou null si le fichier budget est valide. */
export function validateBudget(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.kind !== BUDGET_KIND) {
    return 'Ce fichier n\'est pas un budget du Codex.';
  }
  if (b.version !== BUDGET_VERSION) return `Version de budget inconnue (${b.version}) : mets l'app à jour.`;
  if (b.generatedAt != null && !DATE_RE.test(b.generatedAt)) return 'Budget abîmé : date de génération illisible.';

  if (b.warChest != null) {
    const w = b.warChest;
    if (typeof w !== 'object' || !isCents(w.target) || (w.saved != null && !isCents(w.saved))) {
      return 'Budget abîmé : trésor de guerre illisible.';
    }
  }

  if (!Array.isArray(b.debts ?? [])) return 'Budget abîmé : la liste des dettes est illisible.';
  for (const [i, d] of (b.debts ?? []).entries()) {
    const ok =
      d && typeof d.id === 'string' && d.id && typeof d.label === 'string' && d.label &&
      isCents(d.monthly) && MONTH_RE.test(d.first ?? '') && MONTH_RE.test(d.last ?? '') && d.first <= d.last;
    if (!ok) return `Budget abîmé : la dette n° ${i + 1} est illisible.`;
  }

  const months = b.months ?? {};
  if (typeof months !== 'object' || Array.isArray(months)) return 'Budget abîmé : les mois sont illisibles.';
  for (const [m, plan] of Object.entries(months)) {
    if (!MONTH_RE.test(m)) return `Budget abîmé : mois « ${m} » illisible.`;
    for (const k of ['revenus', 'sorties']) {
      if (plan[k] != null && !isCents(plan[k])) return `Budget abîmé : ${k} de ${m} illisible.`;
    }
    if (plan.reste != null && !Number.isInteger(plan.reste)) return `Budget abîmé : reste de ${m} illisible.`;
    for (const [cat, cents] of Object.entries(plan.limits ?? {})) {
      if (!CATEGORY_IDS.has(cat)) return `Budget abîmé : catégorie « ${cat} » inconnue.`;
      if (!isCents(cents)) return `Budget abîmé : limite ${cat} de ${m} illisible.`;
    }
  }
  return null;
}

/** Lit le texte d'un fichier budget. Lève une Error au message affichable si invalide. */
export function parseBudget(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Fichier illisible : ce n\'est pas un JSON valide.');
  }
  const error = validateBudget(data);
  if (error) throw new Error(error);
  return data;
}

/** Plan stocké dans tresor.plan à partir d'un budget validé. */
export function planFromBudget(b) {
  return {
    syncedAt: b.generatedAt ?? null,
    source: typeof b.source === 'string' ? b.source.slice(0, 80) : null,
    months: b.months ?? {},
    debts: (b.debts ?? []).map(({ id, label, monthly, first, last, type }) => ({
      id, label, monthly, first, last, ...(type ? { type: String(type) } : {}),
    })),
  };
}

// ---------- Dettes ----------

/** Nombre de mois de a à b inclus ('2026-12' → '2027-03' = 4). */
export function monthsInclusive(a, b) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma) + 1;
}

/**
 * État d'une dette au mois donné. Le mois en cours compte comme payé (comme la Sheet).
 * → { total, paid, remaining (centimes), ratio, vanquished, lastThisMonth }
 */
export function debtStatus(debt, month) {
  const total = monthsInclusive(debt.first, debt.last);
  const paid = Math.min(total, Math.max(0, monthsInclusive(debt.first, month)));
  return {
    total,
    paid,
    remaining: (total - paid) * debt.monthly,
    ratio: total ? paid / total : 1,
    vanquished: debt.last < month,
    lastThisMonth: debt.last === month,
  };
}

/** Dettes du plan vaincues (dernière échéance avant ce mois) sans entrée bonus encore. */
export function debtsToVanquish(tresor, entries, todayKey) {
  const month = monthKey(todayKey);
  const done = new Set(entries.filter((e) => e.actionId === 'dette-vaincue').map((e) => e.ref));
  return (tresor.plan?.debts ?? [])
    .filter((d) => d.last < month && !done.has(d.id))
    .map((d) => ({ actionId: 'dette-vaincue', date: todayKey, ref: d.id, note: d.label }));
}

/** Total restant à payer sur toutes les dettes du plan, au mois donné. */
export function totalDebtRemaining(tresor, month) {
  return (tresor.plan?.debts ?? []).reduce((sum, d) => sum + debtStatus(d, month).remaining, 0);
}

