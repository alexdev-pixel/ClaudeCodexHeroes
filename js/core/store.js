// Seul module autorisé à toucher au stockage. Schéma : SPEC.md §6.

import {
  DEFAULT_SERMENTS,
  SERMENT_DEFAULT_ICON,
  SERMENTS_MIN_ACTIVE,
  SERMENTS_MAX_ACTIVE,
  SERMENT_LABEL_MAX,
  NOTE_MAX_LENGTH,
} from './catalog.js';
import { activeSerments, isActiveOn } from './xp.js';
import { today } from './dates.js';

export const STORAGE_KEY = 'codex-du-heros';
export const SCHEMA_VERSION = 2;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const defaultSerments = () => DEFAULT_SERMENTS.map((s) => ({ ...s }));

export function emptyState() {
  return {
    version: SCHEMA_VERSION,
    profile: { name: 'Alexandre' },
    serments: defaultSerments(),
    entries: [],
    tresor: { transactions: [], categories: [], warChest: null },
    arbre: { progress: {} },
  };
}

/** Met à niveau un état sauvegardé vers SCHEMA_VERSION. Une étape par version. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyState();
  const state = { ...emptyState(), ...raw };
  const from = Number(raw.version) || 1;

  // v1 → v2 : les serments deviennent personnalisables (SPEC §4.2).
  if (from < 2) state.serments = defaultSerments();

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
      const entry = { id: newId('e'), date, ts: Date.now(), actionId };
      if (qty != null) entry.qty = qty;
      const n = normalizeNote(note);
      if (n) entry.note = n;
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
