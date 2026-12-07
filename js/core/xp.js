// Règles de progression — voir SPEC.md §3 à §5. Fonctions pures, testées dans tests/xp.test.js.

import {
  STAT_KEYS,
  DEFAULT_SERMENTS,
  STREAK_MAX_DAYS,
  STREAK_MAX_BONUS,
  CLASS_BY_STAT,
  BALANCED_CLASS,
  STARTING_CLASS,
  BALANCED_MIN_LEVEL,
  BALANCED_MAX_SPREAD,
  getAction,
} from './catalog.js';
import { addDays } from './dates.js';
import { arbreXp } from './arbre.js';

// ---------- Courbes de niveau ----------

/** XP cumulée pour atteindre le niveau L d'une stat : 50 × L × (L − 1). */
export function xpToReach(level, factor = 50) {
  return factor * level * (level - 1);
}

/** Niveau correspondant à une XP cumulée (inverse de xpToReach). */
export function levelFromXp(xp, factor = 50) {
  if (xp <= 0) return 1;
  let level = Math.floor((1 + Math.sqrt(1 + (8 * xp) / (2 * factor))) / 2);
  // Garde-fou contre les arrondis flottants
  while (xpToReach(level + 1, factor) <= xp) level++;
  while (level > 1 && xpToReach(level, factor) > xp) level--;
  return level;
}

/** Progression dans le niveau courant : { level, current, needed, ratio }. */
export function progress(xp, factor = 50) {
  const level = levelFromXp(xp, factor);
  const floor = xpToReach(level, factor);
  const next = xpToReach(level + 1, factor);
  const current = xp - floor;
  const needed = next - floor;
  return { level, xp, current, needed, ratio: needed ? current / needed : 0 };
}

export const HERO_FACTOR = 150;

// ---------- XP d'une entrée ----------

/** XP de base d'une action : base + perUnit × min(qty, cap). */
export function baseXp(action, qty) {
  if (!action) return 0;
  let xp = action.base ?? 0;
  if (action.perUnit) {
    const q = Math.max(0, Number(qty) || 0);
    xp += action.perUnit * Math.min(q, action.cap ?? Infinity);
  }
  return Math.floor(xp);
}

/** Multiplicateur de série : 1 + 0,5 × min(série, 30) / 30. */
export function streakMultiplier(streakDays) {
  const s = Math.min(Math.max(streakDays, 0), STREAK_MAX_DAYS);
  return 1 + (STREAK_MAX_BONUS * s) / STREAK_MAX_DAYS;
}

// ---------- Serments & séries ----------
// `serments` = la liste de l'utilisateur (state.serments). Par défaut : les 3 serments de départ.

/** Un serment est actif le jour d si since ≤ d et (pas de until ou d < until). SPEC §4.2. */
export function isActiveOn(serment, dateKey) {
  // Les dates YYYY-MM-DD se comparent correctement comme du texte.
  return serment.since <= dateKey && (!serment.until || dateKey < serment.until);
}

export function activeSerments(serments, dateKey) {
  return serments.filter((s) => isActiveOn(s, dateKey));
}

/** Ensemble des dates où tous les serments ACTIFS CE JOUR-LÀ ont été tenus. */
export function fullDays(entries, serments = DEFAULT_SERMENTS) {
  const ids = new Set(serments.map((s) => s.id));
  const byDate = new Map();
  for (const e of entries) {
    if (!ids.has(e.actionId)) continue;
    if (!byDate.has(e.date)) byDate.set(e.date, new Set());
    byDate.get(e.date).add(e.actionId);
  }
  const full = new Set();
  for (const [date, done] of byDate) {
    const active = activeSerments(serments, date);
    if (active.length > 0 && active.every((s) => done.has(s.id))) full.add(date);
  }
  return full;
}

/** Nombre de jours tenus consécutifs se terminant exactement à `dateKey` (inclus). */
export function streakEndingAt(full, dateKey) {
  let n = 0;
  let d = dateKey;
  while (full.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/**
 * Série en cours affichée sur la fiche : si aujourd'hui est tenu, on compte depuis aujourd'hui,
 * sinon depuis hier (la journée n'est pas finie, la série n'est pas encore cassée).
 */
export function currentStreak(entries, todayKey, serments = DEFAULT_SERMENTS) {
  const full = fullDays(entries, serments);
  if (full.has(todayKey)) return streakEndingAt(full, todayKey);
  return streakEndingAt(full, addDays(todayKey, -1));
}

/**
 * Peut-on supprimer / cocher-décocher cette entrée ? SPEC §4.4 : les serments ne se
 * modifient que le jour même ; les actions, n'importe quel jour.
 */
export function isEntryEditable(entry, todayKey, serments = DEFAULT_SERMENTS) {
  // Bonus automatiques (mois tenu, paliers du coffre) : jamais modifiables (SPEC §7.3).
  if (getAction(entry.actionId, serments)?.kind === 'bonus') return false;
  const isSerment = serments.some((s) => s.id === entry.actionId);
  return !isSerment || entry.date === todayKey;
}

// ---------- Agrégation ----------

/** XP rapportée par une entrée, avec le contexte (jours tenus) pour les serments. */
export function entryXp(entry, full, serments = DEFAULT_SERMENTS) {
  const action = getAction(entry.actionId, serments);
  if (!action) return 0;
  const xp = baseXp(action, entry.qty);
  if (action.kind !== 'serment') return xp;
  const streakBefore = streakEndingAt(full, addDays(entry.date, -1));
  return Math.floor(xp * streakMultiplier(streakBefore));
}

/** XP totale par stat, dérivée des entrées (l'XP n'est jamais stockée). */
export function computeStatsXp(entries, serments = DEFAULT_SERMENTS) {
  const full = fullDays(entries, serments);
  const xp = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  for (const e of entries) {
    const action = getAction(e.actionId, serments);
    if (!action) continue;
    xp[action.stat] += entryXp(e, full, serments);
  }
  return xp;
}

/** Classe du héros d'après les niveaux de stats (SPEC §5.1). */
export function heroClass(levels) {
  const values = STAT_KEYS.map((k) => levels[k] ?? 1);
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max === 1) return STARTING_CLASS;
  if (min >= BALANCED_MIN_LEVEL && max - min <= BALANCED_MAX_SPREAD) return BALANCED_CLASS;
  const dominant = STAT_KEYS.find((k) => (levels[k] ?? 1) === max);
  return CLASS_BY_STAT[dominant];
}

/** Vue d'ensemble du héros, prête à afficher. */
export function computeHero(entries, serments = DEFAULT_SERMENTS, extraXp = {}) {
  const statsXp = computeStatsXp(entries, serments);
  for (const [k, v] of Object.entries(extraXp)) statsXp[k] += v;
  const stats = {};
  const levels = {};
  let totalXp = 0;
  for (const k of STAT_KEYS) {
    stats[k] = progress(statsXp[k]);
    levels[k] = stats[k].level;
    totalXp += statsXp[k];
  }
  return {
    stats,
    hero: progress(totalXp, HERO_FACTOR),
    className: heroClass(levels),
    totalXp,
  };
}

// ---------- À partir de l'état complet (ce que les vues utilisent) ----------

/** XP venant d'ailleurs que le journal : l'Arbre des Savoirs (SPEC §8.2). */
function extraXpOf(state) {
  return { intelligence: arbreXp(state.arbre?.progress) };
}

/** XP par stat, journal + Arbre. */
export function statsXpOf(state) {
  const xp = computeStatsXp(state.entries, state.serments);
  for (const [k, v] of Object.entries(extraXpOf(state))) xp[k] += v;
  return xp;
}

/** Héros complet (journal + Arbre). */
export function heroOf(state) {
  return computeHero(state.entries, state.serments, extraXpOf(state));
}
