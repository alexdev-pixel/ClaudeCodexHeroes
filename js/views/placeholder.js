// Écrans pas encore forgés (Phases 2 et 3 de SPEC.md §10).

import { h } from '../ui/dom.js';

function forge(root, { icon, title, phase, section, lines }) {
  root.replaceChildren(
    h(
      'section',
      { class: 'card forge' },
      h('div', { class: 'forge-icon', 'aria-hidden': 'true' }, icon),
      h('h1', {}, title),
      h('p', { class: 'hero-class' }, `En cours de forge · ${phase}`),
      h('ul', { class: 'forge-list' }, ...lines.map((l) => h('li', {}, l))),
      h('p', { class: 'muted small' }, `Règles complètes : SPEC.md ${section}`),
    ),
  );
}

export function renderTresor(root) {
  forge(root, {
    icon: '💰',
    title: 'Le Trésor',
    phase: 'Phase 2',
    section: '§7',
    lines: [
      'Butin (revenus) et tributs (dépenses) par catégorie',
      'Saisie express d\'un tribut en moins de 10 secondes',
      'Limites mensuelles : dépasser = état « Blessé »',
      'Trésor de guerre : ton objectif d\'épargne',
    ],
  });
}

export function renderArbre(root) {
  forge(root, {
    icon: '🌳',
    title: 'L\'Arbre des Savoirs',
    phase: 'Phase 3',
    section: '§8',
    lines: [
      'Branches : Maths, Code, IA, Langues',
      'Chaque nœud = des objectifs concrets à valider',
      'Nœud suivant débloqué à 100 % de maîtrise',
      'Chaque objectif validé = XP d\'Intelligence',
    ],
  });
}
