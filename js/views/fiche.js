// La Fiche — SPEC.md §5.

import { STATS } from '../core/catalog.js';
import { heroOf, statsXpOf, currentStreak, activeSerments } from '../core/xp.js';
import { anyWounded, monthKey } from '../core/tresor.js';
import { today, formatLong } from '../core/dates.js';
import { h, bar, toast } from '../ui/dom.js';

export function renderFiche(root, store) {
  const state = store.get();
  const todayKey = today();
  const { stats, hero, className } = heroOf(state);
  const wounded = anyWounded(state.tresor, monthKey(todayKey));
  const doneToday = new Set(
    state.entries.filter((e) => e.date === todayKey).map((e) => e.actionId),
  );
  const streak = currentStreak(state.entries, todayKey, state.serments);

  const heroCard = h(
    'section',
    { class: 'card hero' },
    h('div', { class: 'crest', 'aria-hidden': 'true' }, '🛡️'),
    h(
      'div',
      { class: 'hero-info' },
      h('h1', { class: 'hero-name' }, state.profile.name),
      h('p', { class: 'hero-class' }, `${className} · Niveau ${hero.level}`),
      // Malus purement visuel (SPEC §7.3) : aucune XP retirée.
      wounded ? h('a', { class: 'wounded-badge', href: '#tresor' }, '🩸 Blessé · une limite du Trésor est dépassée') : null,
      bar(hero.ratio, 'gold'),
      h('p', { class: 'muted small' }, `${hero.current} / ${hero.needed} XP vers le niveau ${hero.level + 1}`),
    ),
  );

  const statList = h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Attributs'),
    ...STATS.map((s) => {
      const p = stats[s.key];
      return h(
        'div',
        { class: 'stat' },
        h('span', { class: 'stat-icon', 'aria-hidden': 'true' }, s.icon),
        h(
          'div',
          { class: 'stat-body' },
          h(
            'div',
            { class: 'stat-head' },
            h('span', { class: 'stat-label' }, s.label),
            h('span', { class: 'stat-level' }, `Niv. ${p.level}`),
          ),
          bar(p.ratio),
          h('span', { class: 'muted small' }, `${p.current} / ${p.needed} XP`),
        ),
      );
    }),
  );

  const sermentList = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('h2', {}, 'Serments du jour'),
      h('span', { class: 'streak', title: 'Jours tenus d\'affilée' }, `🔥 ${streak} j`),
    ),
    h('p', { class: 'muted small' }, formatLong(todayKey)),
    ...activeSerments(state.serments, todayKey).map((s) => {
      const done = doneToday.has(s.id);
      return h(
        'button',
        {
          class: `serment ${done ? 'done' : ''}`,
          'aria-pressed': String(done),
          onclick: () => {
            const before = statsXpOf(store.get()).volonte;
            const nowDone = store.toggleSerment(s.id);
            if (nowDone) {
              const gained = statsXpOf(store.get()).volonte - before;
              toast(`+${gained} XP 🛡️ Volonté`);
            }
          },
        },
        h('span', { class: 'check', 'aria-hidden': 'true' }, done ? '✦' : ''),
        h('span', {}, `${s.icon} ${s.label}`),
      );
    }),
  );

  // En bas de page, sous le pouce : rien d'important en haut de l'écran.
  const settings = h('a', { class: 'btn ghost settings-link', href: '#reglages' }, '⚙️ Réglages · serments, sauvegarde');

  root.replaceChildren(heroCard, sermentList, statList, settings);
}
