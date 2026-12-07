// Seul module autorisé à toucher au stockage. Schéma : SPEC.md §6.

import {
  DEFAULT_SERMENTS,
  SERMENT_DEFAULT_ICON,
  SERMENTS_MIN_ACTIVE,
  SERMENTS_MAX_ACTIVE,
  SERMENT_LABEL_MAX,
  NOTE_MAX_LENGTH,
  DEFAULT_CATEGORIES,
  WAR_CHEST_LABEL,
} from './catalog.js';
import { activeSerments, isActiveOn } from './xp.js';
import { closeMonths, newSteps } from './tresor.js';
import { parseBudget, planFromBudget, debtsToVanquish } from './budget.js';
import { toggleObjective } from './arbre.js';
import { getNode, RETIRED_MATHS } from './skills.js';
import { parseLigne, applyLigne } from './ligne.js';
import { MAX_AMOUNT } from './money.js';
import { today } from './dates.js';

export const STORAGE_KEY = 'codex-du-heros';
export const SCHEMA_VERSION = 5;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const defaultSerments = () => DEFAULT_SERMENTS.map((s) => ({ ...s }));
const defaultCategories = () => DEFAULT_CATEGORIES.map((c) => ({ ...c }));
const newWarChest = (label = WAR_CHEST_LABEL, target = 0) => ({ id: newId('w'), label, target, saved: 0 });

function defaultTresor() {
  return { transactions: [], categories: defaultCategories(), warChest: newWarChest(), closedMonths: [], plan: null };
}

export function emptyState() {
  return {
    version: SCHEMA_VERSION,
    profile: { name: 'Alexandre' },
    serments: defaultSerments(),
    entries: [],
    tresor: defaultTresor(),
    arbre: { progress: {}, ligneSyncedAt: null },
  };
}

/** Met à niveau un état sauvegardé vers SCHEMA_VERSION. Une étape par version. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyState();
  const state = { ...emptyState(), ...raw };
  const from = Number(raw.version) || 1;

  // v1 → v2 : les serments deviennent personnalisables (SPEC §4.2).
  if (from < 2) state.serments = defaultSerments();

  // v2 → v3 : le Trésor prend vie (SPEC §7.1). On garde ce qui existait déjà.
  if (from < 3) {
    const old = raw.tresor ?? {};
    state.tresor = {
      transactions: Array.isArray(old.transactions) ? old.transactions : [],
      categories: old.categories?.length ? old.categories : defaultCategories(),
      warChest: old.warChest ? { id: newId('w'), label: WAR_CHEST_LABEL, target: 0, saved: 0, ...old.warChest } : newWarChest(),
      closedMonths: Array.isArray(old.closedMonths) ? old.closedMonths : [],
    };
    state.arbre = { progress: {}, ...raw.arbre };
  }

  // v3 → v4 : plan importé du budget Claude (SPEC §7.5).
  if (from < 4) state.tresor = { ...state.tresor, plan: state.tresor.plan ?? null };

  // v4 → v5 : la branche Maths devient le miroir de Ligne Maîtrise (SPEC §8.4).
  // L'ancienne progression Maths est retirée ; les sessions d'étude suivent le nouveau nœud.
  if (from < 5) {
    const progress = { ...(state.arbre?.progress ?? {}) };
    for (const old of Object.keys(RETIRED_MATHS)) delete progress[old];
    state.arbre = { ...state.arbre, progress, ligneSyncedAt: state.arbre?.ligneSyncedAt ?? null };
    state.entries = (state.entries ?? []).map((e) =>
      e.skillId && RETIRED_MATHS[e.skillId] ? { ...e, skillId: RETIRED_MATHS[e.skillId] } : e,
    );
  }

  state.version = SCHEMA_VERSION;
  return state;
}

/**
 * Vérifie un objet importé (SPEC §6.1). Retourne un message d'erreur en français, ou null si valide.
 */
export function validateImport(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'Ce fichier ne contient pas une sauvegarde du Codex.';
  if (Number(data.version) > SCHEMA_VERSION) return 'Sauvegarde créée par une version plus récente de l\'app : mets d\'abord l\'app à jour.';
  if (!Array.isArray(data.entries)) return 'Sauvegarde incomplète : la Chronique est absente.';
  const bad = data.entries.findIndex(
    (e) => !e || typeof e.id !== 'string' || typeof e.actionId !== 'string' || !DATE_RE.test(e.date ?? ''),
  );
  if (bad !== -1) return `Sauvegarde abîmée : l'entrée n° ${bad + 1} est illisible.`;
  if (data.tresor != null && 'transactions' in data.tresor && !Array.isArray(data.tresor.transactions)) {
    return 'Sauvegarde abîmée : les transactions du Trésor sont illisibles.';
  }
  if ('serments' in data) {
    const ok =
      Array.isArray(data.serments) &&
      data.serments.length > 0 &&
      data.serments.every(
        (s) => s && typeof s.id === 'string' && typeof s.label === 'string' && DATE_RE.test(s.since ?? ''),
      );
    if (!ok) return 'Sauvegarde abîmée : la liste des serments est illisible.';
  }
  return null;
}

/** Lit le texte d'un fichier d'export. Lève une Error au message affichable si invalide. */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Fichier illisible : ce n\'est pas un JSON valide.');
  }
  const error = validateImport(data);
  if (error) throw new Error(error);
  return migrate(data);
}

export function exportFileName(dateKey = today()) {
  return `codex-du-heros-${dateKey}.json`;
}

/** Note normalisée (SPEC §4.3) : texte coupé à 200 caractères, ou undefined si vide. */
export function normalizeNote(note) {
  const text = String(note ?? '').trim().slice(0, NOTE_MAX_LENGTH);
  return text || undefined;
}

function cleanLabel(label) {
  const text = String(label ?? '').trim().slice(0, SERMENT_LABEL_MAX);
  if (!text) throw new Error('Le serment a besoin d\'un nom.');
  return text;
}

function makeEntry(actionId, { qty, note, date = today(), ref } = {}) {
  const entry = { id: newId('e'), date, ts: Date.now(), actionId };
  if (qty != null) entry.qty = qty;
  if (ref != null) entry.ref = ref;
  const n = normalizeNote(note);
  if (n) entry.note = n;
  return entry;
}

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Crée un store. `storage` = objet type localStorage (injectable pour les tests).
 */
export function createStore(storage = globalThis.localStorage) {
  let state = load();
  const listeners = new Set();

  function load() {
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      return migrate(raw ? JSON.parse(raw) : null);
    } catch {
      return emptyState();
    }
  }

  function commit(next) {
    state = next;
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Sauvegarde impossible', err);
    }
    listeners.forEach((fn) => fn(state));
  }

  function findSerment(id) {
    const s = state.serments.find((x) => x.id === id);
    if (!s) throw new Error(`Serment inconnu : ${id}`);
    return s;
  }

  function setTresor(patch) {
    commit({ ...state, tresor: { ...state.tresor, ...patch } });
  }

  function updateSerment(id, patch) {
    commit({ ...state, serments: state.serments.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    // ---------- Chronique ----------

    /** Ajoute une entrée à la Chronique. Retourne l'entrée créée. */
    addEntry(actionId, { qty, note, date = today() } = {}) {
      const entry = makeEntry(actionId, { qty, note, date });
      commit({ ...state, entries: [...state.entries, entry] });
      return entry;
    },

    removeEntry(id) {
      commit({ ...state, entries: state.entries.filter((e) => e.id !== id) });
    },

    /** Ajoute, modifie ou efface (texte vide) la note d'une entrée. */
    setEntryNote(id, note) {
      const n = normalizeNote(note);
      commit({
        ...state,
        entries: state.entries.map((e) => {
          if (e.id !== id) return e;
          const { note: _old, ...rest } = e;
          return n ? { ...rest, note: n } : rest;
        }),
      });
    },

    // ---------- Serments ----------

    /** Coche/décoche un serment pour une date (un seul par jour, SPEC §4.3). */
    toggleSerment(sermentId, date = today()) {
      const s = findSerment(sermentId);
      const existing = state.entries.find((e) => e.actionId === sermentId && e.date === date);
      if (existing) {
        this.removeEntry(existing.id);
        return false;
      }
      if (!isActiveOn(s, date)) throw new Error(`Serment inactif ce jour-là : ${s.label}`);
      this.addEntry(sermentId, { date });
      return true;
    },

    addSerment(label, date = today()) {
      if (activeSerments(state.serments, date).length >= SERMENTS_MAX_ACTIVE) {
        throw new Error(`${SERMENTS_MAX_ACTIVE} serments au plus : retires-en un d'abord.`);
      }
      const serment = { id: newId('s'), label: cleanLabel(label), icon: SERMENT_DEFAULT_ICON, since: date };
      commit({ ...state, serments: [...state.serments, serment] });
      return serment;
    },

    renameSerment(id, label) {
      findSerment(id);
      updateSerment(id, { label: cleanLabel(label) });
    },

    /** Retire un serment = l'archiver (until = date). Jamais supprimé : son XP passée reste. */
    archiveSerment(id, date = today()) {
      const s = findSerment(id);
      if (!isActiveOn(s, date)) return;
      if (activeSerments(state.serments, date).length <= SERMENTS_MIN_ACTIVE) {
        throw new Error('Il faut garder au moins un serment.');
      }
      updateSerment(id, { until: date });
    },

    /** Lie (ou délie avec null) une entrée à un nœud de l'Arbre (SPEC §8.2). */
    setEntrySkill(id, skillId) {
      if (skillId != null && !getNode(skillId)) throw new Error(`Savoir inconnu : ${skillId}`);
      commit({
        ...state,
        entries: state.entries.map((e) => {
          if (e.id !== id) return e;
          const { skillId: _old, ...rest } = e;
          return skillId ? { ...rest, skillId } : rest;
        }),
      });
    },

    // ---------- Trésor (SPEC §7) ----------

    /** Ajoute un tribut ou un butin. `amount` en centimes. Retourne la transaction. */
    addTransaction({ type, amount, categoryId, note, date = today() }) {
      if (type !== 'tribut' && type !== 'butin') throw new Error(`Type inconnu : ${type}`);
      if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new Error('Montant invalide.');
      const t = { id: newId('t'), date, ts: Date.now(), type, amount };
      if (type === 'tribut') {
        if (!state.tresor.categories.some((c) => c.id === categoryId)) throw new Error('Choisis une catégorie.');
        t.categoryId = categoryId;
      }
      const n = normalizeNote(note);
      if (n) t.note = n;
      setTresor({ transactions: [...state.tresor.transactions, t] });
      return t;
    },

    removeTransaction(id) {
      setTresor({ transactions: state.tresor.transactions.filter((t) => t.id !== id) });
    },

    setTransactionNote(id, note) {
      const n = normalizeNote(note);
      setTresor({
        transactions: state.tresor.transactions.map((t) => {
          if (t.id !== id) return t;
          const { note: _old, ...rest } = t;
          return n ? { ...rest, note: n } : rest;
        }),
      });
    },

    /** Limite mensuelle en centimes ; null (ou 0) = pas de limite. */
    setCategoryLimit(id, cents) {
      const limit = cents ? cents : null;
      if (limit != null && (!Number.isInteger(limit) || limit < 0 || limit > MAX_AMOUNT)) throw new Error('Limite invalide.');
      setTresor({ categories: state.tresor.categories.map((c) => (c.id === id ? { ...c, monthlyLimit: limit } : c)) });
    },

    /**
     * Met à jour le trésor de guerre (même objectif). Les paliers nouvellement franchis créent des
     * entrées bonus (SPEC §7.3). Retourne la liste des paliers gagnés.
     */
    updateWarChest({ label, target, saved }, date = today()) {
      const wc = { ...state.tresor.warChest };
      if (label != null) wc.label = String(label).trim().slice(0, 40) || WAR_CHEST_LABEL;
      if (target != null) wc.target = target;
      if (saved != null) wc.saved = saved;
      for (const k of ['target', 'saved']) {
        if (!Number.isInteger(wc[k]) || wc[k] < 0 || wc[k] > MAX_AMOUNT) throw new Error('Montant invalide.');
      }
      const steps = newSteps(state.entries, wc);
      const bonuses = steps.map((n) => makeEntry('coffre-palier', { date, qty: n, ref: wc.id }));
      commit({ ...state, entries: [...state.entries, ...bonuses], tresor: { ...state.tresor, warChest: wc } });
      return steps;
    },

    /** Nouvel objectif d'épargne : nouvel id, épargne à 0, les paliers repartent de zéro. */
    newWarChest({ label, target }) {
      setTresor({ warChest: newWarChest(String(label ?? '').trim().slice(0, 40) || WAR_CHEST_LABEL, target || 0) });
    },

    /** Clôture les mois passés (SPEC §7.3). Retourne { closed, bonuses }. Ne sauve que si besoin. */
    closeMonths(todayKey = today()) {
      const r = closeMonths(state.tresor, todayKey);
      if (r.closed.length === 0) return { closed: [], bonuses: [] };
      const bonuses = r.bonuses.map((b) => makeEntry(b.actionId, b));
      commit({
        ...state,
        entries: [...state.entries, ...bonuses],
        tresor: { ...state.tresor, closedMonths: r.closedMonths },
      });
      return { closed: r.closed, bonuses };
    },

    /**
     * Importe un fichier budget généré depuis la Sheet (SPEC §7.5). Ne touche ni aux
     * transactions ni à l'XP. Retourne { steps } (paliers du coffre gagnés). Lève une Error si refusé.
     */
    importBudget(text, date = today()) {
      const budget = parseBudget(text);
      let wc = state.tresor.warChest;
      if (budget.warChest) {
        wc = { ...wc, target: budget.warChest.target };
        if (budget.warChest.label) wc.label = String(budget.warChest.label).trim().slice(0, 40) || wc.label;
        if (budget.warChest.saved != null) wc.saved = budget.warChest.saved;
      }
      const steps = newSteps(state.entries, wc);
      const bonuses = steps.map((n) => makeEntry('coffre-palier', { date, qty: n, ref: wc.id }));
      commit({
        ...state,
        entries: [...state.entries, ...bonuses],
        tresor: { ...state.tresor, plan: planFromBudget(budget), warChest: wc },
      });
      return { steps };
    },

    /** Dettes vaincues depuis la dernière ouverture → entrées bonus (SPEC §7.5). */
    vanquishDebts(todayKey = today()) {
      const found = debtsToVanquish(state.tresor, state.entries, todayKey);
      if (found.length === 0) return [];
      const bonuses = found.map((b) => makeEntry(b.actionId, b));
      commit({ ...state, entries: [...state.entries, ...bonuses] });
      return bonuses;
    },

    // ---------- Arbre des Savoirs (SPEC §8) ----------

    /** Valide / dévalide un objectif. Retourne { validated, completed }. */
    toggleObjective(nodeId, objectiveId, date = today()) {
      const r = toggleObjective(state.arbre.progress, nodeId, objectiveId, date);
      commit({ ...state, arbre: { ...state.arbre, progress: r.progress } });
      return { validated: r.validated, completed: r.completed };
    },

    /**
     * Importe un fichier de progression Ligne Maîtrise (SPEC §8.4). N'ajoute que des stations.
     * Retourne { added, completed, unknown }. Lève une Error (message affichable) si refusé.
     */
    importLigne(text, date = today()) {
      const r = applyLigne(state.arbre.progress, parseLigne(text), date);
      commit({ ...state, arbre: { ...state.arbre, progress: r.progress, ligneSyncedAt: date } });
      return { added: r.added, completed: r.completed, unknown: r.unknown };
    },

    // ---------- Profil & sauvegarde ----------

    setName(name) {
      commit({ ...state, profile: { ...state.profile, name: String(name ?? '').trim().slice(0, 30) || 'Héros' } });
    },

    exportJson: () => JSON.stringify(state, null, 2),

    /** Remplace toutes les données. Lève une Error (message affichable) si le fichier est refusé. */
    importJson(text) {
      commit(parseImport(text));
    },
  };
}
