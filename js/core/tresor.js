// Règles du Trésor — SPEC.md §7. Fonctions pures, testées dans tests/tresor.test.js.

import { WAR_CHEST_STEPS } from './catalog.js';

// ---------- Mois ----------

/** '2026-12-07' → '2026-12' */
export function monthKey(dateKey) {
  return dateKey.slice(0, 7);
}

export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** '2026-11' → 'Novembre 2026' */
export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  const text = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------- Bilan d'un mois ----------

/** Une catégorie est « Blessée » si elle a une limite et que ses tributs la dépassent. */
export function isWounded(spent, limit) {
  return limit != null && limit > 0 && spent > limit;
}

/**
 * Limite effective d'une catégorie pour un mois (SPEC §7.5) : celle du plan importé
 * de la Sheet si elle existe pour ce mois, sinon la limite réglée à la main.
 */
export function effectiveLimit(tresor, category, month) {
  const planned = tresor.plan?.months?.[month]?.limits;
  if (planned && category.id in planned) return planned[category.id] || null;
  return category.monthlyLimit ?? null;
}

/** La limite de ce mois vient-elle du plan (donc à modifier dans la Sheet) ? */
export function isPlannedLimit(tresor, categoryId, month) {
  const planned = tresor.plan?.months?.[month]?.limits;
  return Boolean(planned && categoryId in planned);
}

export function monthSummary(tresor, month) {
  const transactions = tresor.transactions
    .filter((t) => monthKey(t.date) === month)
    .sort((a, b) => (a.date === b.date ? (b.ts ?? 0) - (a.ts ?? 0) : a.date < b.date ? 1 : -1));
  let butin = 0;
  let tributs = 0;
  const spentBy = new Map();
  for (const t of transactions) {
    if (t.type === 'butin') butin += t.amount;
    else {
      tributs += t.amount;
      spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);
    }
  }
  const byCategory = tresor.categories.map((category) => {
    const spent = spentBy.get(category.id) ?? 0;
    const limit = effectiveLimit(tresor, category, month);
    return {
      category,
      spent,
      limit,
      ratio: limit ? spent / limit : 0,
      wounded: isWounded(spent, limit),
    };
  });
  const planned = tresor.plan?.months?.[month] ?? null;
  return { month, butin, tributs, solde: butin - tributs, byCategory, transactions, planned };
}

export function anyWounded(tresor, month) {
  return monthSummary(tresor, month).byCategory.some((c) => c.wounded);
}

/** Mois tenu (SPEC §7.3) : ≥ 1 tribut, ≥ 1 catégorie avec limite, aucune limite dépassée. */
export function isMonthHeld(tresor, month) {
  const s = monthSummary(tresor, month);
  const limited = s.byCategory.filter((c) => c.limit);
  const hasTribut = s.transactions.some((t) => t.type === 'tribut');
  return hasTribut && limited.length > 0 && limited.every((c) => !c.wounded);
}

/** Mois antérieurs au mois courant, avec au moins un tribut, pas encore clôturés (triés). */
export function monthsToClose(tresor, todayKey) {
  const current = monthKey(todayKey);
  const closed = new Set(tresor.closedMonths ?? []);
  const months = new Set(
    tresor.transactions.filter((t) => t.type === 'tribut').map((t) => monthKey(t.date)),
  );
  return [...months].filter((m) => m < current && !closed.has(m)).sort();
}

/**
 * Clôture des mois passés. Retourne { closedMonths, bonuses } où bonuses = entrées « mois tenu »
 * à ajouter au journal (sans id ni ts : c'est le store qui les complète).
 */
export function closeMonths(tresor, todayKey) {
  const toClose = monthsToClose(tresor, todayKey);
  const bonuses = toClose
    .filter((m) => isMonthHeld(tresor, m))
    .map((m) => ({ actionId: 'mois-tenu', date: todayKey, ref: m, note: monthLabel(m) }));
  return { closedMonths: [...(tresor.closedMonths ?? []), ...toClose], bonuses, closed: toClose };
}

// ---------- Trésor de guerre ----------

/** Palier atteint : floor(10 × saved / target), plafonné à 10 ; 0 si pas d'objectif. */
export function warChestStep(warChest) {
  if (!warChest || !(warChest.target > 0)) return 0;
  return Math.min(WAR_CHEST_STEPS, Math.floor((WAR_CHEST_STEPS * warChest.saved) / warChest.target));
}

/** Meilleur palier déjà récompensé pour CET objectif (entrées coffre-palier ref = id). */
export function bestAwardedStep(entries, warChestId) {
  let best = 0;
  for (const e of entries) {
    if (e.actionId === 'coffre-palier' && e.ref === warChestId) best = Math.max(best, e.qty ?? 0);
  }
  return best;
}

/** Paliers nouvellement atteints, à récompenser : [best+1 … palier actuel]. */
export function newSteps(entries, warChest) {
  const best = bestAwardedStep(entries, warChest.id);
  const now = warChestStep(warChest);
  const steps = [];
  for (let n = best + 1; n <= now; n++) steps.push(n);
  return steps;
}
