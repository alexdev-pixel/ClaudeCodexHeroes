// Données de jeu — voir SPEC.md §3 à §5. Aucune logique ici, que des données.

export const STATS = [
  { key: 'force', label: 'Force', icon: '⚔️' },
  { key: 'endurance', label: 'Endurance', icon: '🏃' },
  { key: 'intelligence', label: 'Intelligence', icon: '🧠' },
  { key: 'charisme', label: 'Charisme', icon: '🗣️' },
  { key: 'volonte', label: 'Volonté', icon: '🛡️' },
];

export const STAT_KEYS = STATS.map((s) => s.key);

// XP d'une action = base + perUnit × min(qty, cap)  (SPEC §4.1)
export const ACTIONS = [
  { id: 'muscu-seance', label: 'Séance de muscu', stat: 'force', icon: '🏋️', base: 30 },
  { id: 'muscu-record', label: 'Nouveau record', stat: 'force', icon: '🏆', base: 50 },
  { id: 'course', label: 'Course', stat: 'endurance', icon: '🏃', base: 10, perUnit: 5, unit: 'km', cap: 42 },
  { id: 'velo', label: 'Vélo', stat: 'endurance', icon: '🚴', base: 5, perUnit: 1, unit: 'km', cap: 200 },
  { id: 'nage', label: 'Natation', stat: 'endurance', icon: '🏊', base: 10, perUnit: 10, unit: 'km', cap: 5 },
  { id: 'etude', label: 'Étude 25 min', stat: 'intelligence', icon: '📜', base: 20 },
  { id: 'projet-42', label: 'Projet 42 validé', stat: 'intelligence', icon: '🗝️', base: 100 },
  { id: 'lecture', label: 'Lecture 30 min', stat: 'intelligence', icon: '📖', base: 15 },
  { id: 'linkedin-post', label: 'Post LinkedIn', stat: 'charisme', icon: '📯', base: 25 },
  { id: 'contact', label: 'Nouveau contact', stat: 'charisme', icon: '🤝', base: 15 },
  { id: 'proches', label: 'Avec les frères', stat: 'charisme', icon: '🍻', base: 20 },
];

// Routine quotidienne → Volonté (SPEC §4.2). Serments de départ : l'utilisateur les personnalise
// ensuite dans les Réglages, et sa liste vit dans state.serments.
export const DEFAULT_SINCE = '2000-01-01';
export const DEFAULT_SERMENTS = [
  { id: 'lever-tot', label: 'Lever tôt', icon: '🌅', since: DEFAULT_SINCE },
  { id: 'sport-matin', label: 'Sport du matin', icon: '🗡️', since: DEFAULT_SINCE },
  { id: 'douche-froide', label: 'Douche froide', icon: '❄️', since: DEFAULT_SINCE },
];
export const SERMENT_STAT = 'volonte';
export const SERMENT_BASE_XP = 10;
export const SERMENT_DEFAULT_ICON = '🕯️';
export const SERMENTS_MIN_ACTIVE = 1;
export const SERMENTS_MAX_ACTIVE = 7;
export const SERMENT_LABEL_MAX = 40;

export const NOTE_MAX_LENGTH = 200;

// Actions bonus créées automatiquement (SPEC §7.4) : absentes de la grille de la Chronique,
// en lecture seule dans le journal.
export const BONUS_ACTIONS = [
  { id: 'mois-tenu', label: 'Mois tenu', stat: 'volonte', icon: '🏆', base: 50, kind: 'bonus' },
  { id: 'coffre-palier', label: 'Palier du trésor de guerre', stat: 'volonte', icon: '💎', base: 30, kind: 'bonus', unit: '/10' },
  { id: 'dette-vaincue', label: 'Dette vaincue', stat: 'volonte', icon: '🔓', base: 50, kind: 'bonus' },
];

// Trésor (SPEC §7.1). monthlyLimit en centimes, null = pas de limite.
export const DEFAULT_CATEGORIES = [
  { id: 'logement', label: 'Logement', icon: '🏰', monthlyLimit: null },
  { id: 'courses', label: 'Courses', icon: '🍖', monthlyLimit: null },
  { id: 'transport', label: 'Transport', icon: '🐎', monthlyLimit: null },
  { id: 'sorties', label: 'Sorties', icon: '🍺', monthlyLimit: null },
  { id: 'sport', label: 'Sport', icon: '⚔️', monthlyLimit: null },
  { id: 'abonnements', label: 'Abonnements', icon: '📜', monthlyLimit: null },
  { id: 'remboursements', label: 'Remboursements', icon: '🤝', monthlyLimit: null },
  { id: 'divers', label: 'Divers', icon: '🎲', monthlyLimit: null },
];
export const WAR_CHEST_LABEL = 'Trésor de guerre';
export const WAR_CHEST_STEPS = 10; // paliers de 10 %

// Arbre des Savoirs (SPEC §8.2)
export const MASTERY_THRESHOLD = 100;
export const OBJECTIVE_XP = 15;
export const NODE_BONUS_XP = 100;
export const SKILL_STAT = 'intelligence';

export const STREAK_MAX_DAYS = 30;
export const STREAK_MAX_BONUS = 0.5; // ×1 → ×1,5

// Classes (SPEC §5.1)
export const CLASS_BY_STAT = {
  force: 'Guerrier',
  endurance: 'Rôdeur',
  intelligence: 'Mage',
  charisme: 'Barde',
  volonte: 'Moine',
};
export const BALANCED_CLASS = 'Paladin';
export const STARTING_CLASS = 'Novice';
export const BALANCED_MIN_LEVEL = 3;
export const BALANCED_MAX_SPREAD = 2;

const ACTION_BY_ID = new Map([...ACTIONS, ...BONUS_ACTIONS].map((a) => [a.id, a]));

/**
 * Retrouve une action du catalogue ou un serment de l'utilisateur.
 * Un serment est présenté comme une action Volonté (kind: 'serment').
 */
export function getAction(id, serments = DEFAULT_SERMENTS) {
  const action = ACTION_BY_ID.get(id);
  if (action) return action;
  const s = serments.find((x) => x.id === id);
  return s ? { ...s, stat: SERMENT_STAT, base: SERMENT_BASE_XP, kind: 'serment' } : null;
}

export function isSerment(id, serments = DEFAULT_SERMENTS) {
  return serments.some((s) => s.id === id);
}
