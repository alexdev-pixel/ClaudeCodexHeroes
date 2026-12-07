// La Chronique — SPEC.md §4. Le cœur de l'app : saisir une action en moins de 30 secondes.

import { STATS, ACTIONS, NOTE_MAX_LENGTH, getAction } from '../core/catalog.js';
import { statsXpOf, entryXp, fullDays, baseXp, isEntryEditable } from '../core/xp.js';
import { NODES, BRANCHES, getNode } from '../core/skills.js';
import { today, addDays, toDateKey, relativeDay, formatShort } from '../core/dates.js';
import { h, toast, openSheet } from '../ui/dom.js';

const STAT_BY_KEY = Object.fromEntries(STATS.map((s) => [s.key, s]));

// Jour affiché. null = aujourd'hui (suit le changement de date à minuit).
// État d'écran seulement : il n'est pas sauvegardé.
let viewedDay = null;

function logAction(store, action, day, qty) {
  const stat = STAT_BY_KEY[action.stat];
  const xpOf = () => statsXpOf(store.get())[action.stat];
  const before = xpOf();
  store.addEntry(action.id, { date: day, ...(qty != null ? { qty } : {}) });
  const when = day === today() ? '' : ` · ${relativeDay(day, today(), formatShort)}`;
  toast(`+${xpOf() - before} XP ${stat.icon} ${stat.label}${when}`);
}

/** Feuille pour saisir une quantité (km…). Pas de window.prompt. */
function openQtySheet(store, action, day) {
  let qty = action.unit === 'km' ? 5 : 1;
  const preview = h('p', { class: 'sheet-xp' });
  const input = h('input', {
    type: 'number',
    inputmode: 'decimal',
    min: '0',
    step: '0.5',
    value: String(qty),
    'aria-label': `Quantité en ${action.unit}`,
  });
  const update = () => {
    qty = Math.max(0, Number(input.value) || 0);
    preview.textContent = `+${baseXp(action, qty)} XP`;
  };
  input.addEventListener('input', update);
  const step = (d) => () => {
    input.value = String(Math.max(0, (Number(input.value) || 0) + d));
    update();
  };

  openSheet(action.label, (close) => [
    h('h2', {}, `${action.icon} ${action.label}`),
    h(
      'div',
      { class: 'qty-row' },
      h('button', { class: 'btn round', onclick: step(-1), 'aria-label': 'Moins 1' }, '−'),
      input,
      h('span', { class: 'unit' }, action.unit),
      h('button', { class: 'btn round', onclick: step(1), 'aria-label': 'Plus 1' }, '+'),
    ),
    preview,
    h(
      'div',
      { class: 'sheet-actions' },
      h('button', { class: 'btn ghost', onclick: close }, 'Annuler'),
      h(
        'button',
        {
          class: 'btn primary',
          onclick: () => {
            close();
            if (qty > 0) logAction(store, action, day, qty);
          },
        },
        'Inscrire',
      ),
    ),
  ]);
  update();
  input.focus();
  input.select();
}

function entryText(e, a) {
  const unit = a?.unit ?? '';
  const qty = e.qty ? ` · ${e.qty}${unit.startsWith('/') ? '' : ' '}${unit}` : '';
  return `${a?.icon ?? '❔'} ${a?.label ?? e.actionId}${qty}`;
}

/** Liste déroulante « Savoir travaillé » pour une session d'étude (SPEC §8.2). */
function skillSelect(e) {
  const select = h(
    'select',
    { class: 'text-input skill-select', 'aria-label': 'Savoir travaillé' },
    h('option', { value: '' }, '— Aucun savoir lié —'),
    ...BRANCHES.map((b) =>
      h(
        'optgroup',
        { label: `${b.icon} ${b.label}` },
        ...NODES.filter((n) => n.branch === b.id).map((n) => h('option', { value: n.id }, n.label)),
      ),
    ),
  );
  select.value = e.skillId ?? '';
  return select;
}

/** Feuille d'une entrée : note (SPEC §4.3) + effacer. */
function openEntrySheet(store, e) {
  const { entries, serments } = store.get();
  const a = getAction(e.actionId, serments);
  const xp = entryXp(e, fullDays(entries, serments), serments);
  const note = h('textarea', {
    class: 'note-input',
    rows: '3',
    maxlength: String(NOTE_MAX_LENGTH),
    placeholder: 'Une note pour ce haut fait…',
    'aria-label': 'Note',
  });
  note.value = e.note ?? '';
  const skill = e.actionId === 'etude' ? skillSelect(e) : null;

  openSheet(a?.label ?? 'Entrée', (close) => [
    h('h2', {}, entryText(e, a)),
    h('p', { class: 'sheet-xp' }, `+${xp} XP`),
    skill ? h('label', { class: 'muted small field-label' }, 'Savoir travaillé (Arbre des Savoirs)', skill) : null,
    note,
    h(
      'div',
      { class: 'sheet-actions' },
      h(
        'button',
        {
          class: 'btn danger',
          onclick: () => {
            close();
            store.removeEntry(e.id);
            toast('Entrée effacée');
          },
        },
        'Effacer',
      ),
      h(
        'button',
        {
          class: 'btn primary',
          onclick: () => {
            close();
            store.setEntryNote(e.id, note.value);
            if (skill && skill.value !== (e.skillId ?? '')) store.setEntrySkill(e.id, skill.value || null);
          },
        },
        'Inscrire',
      ),
    ),
  ]);
  note.focus();
}

function logItem(store, e, ctx) {
  const a = getAction(e.actionId, ctx.serments);
  const editable = isEntryEditable(e, ctx.todayKey, ctx.serments);
  // Heure de saisie seulement si elle a eu lieu le jour même (sinon : ajout après coup).
  const time =
    toDateKey(new Date(e.ts)) === e.date
      ? new Date(e.ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '—';
  const content = [
    h('span', { class: 'log-time' }, time),
    h(
      'span',
      { class: 'log-label' },
      entryText(e, a),
      e.skillId ? h('span', { class: 'log-note' }, `🌳 ${getNode(e.skillId)?.label ?? e.skillId}`) : null,
      e.note ? h('span', { class: 'log-note' }, e.note) : null,
    ),
    h('span', { class: 'log-xp' }, `+${entryXp(e, ctx.full, ctx.serments)}`),
  ];
  if (!editable) {
    return h('li', {}, h('div', { class: 'log-main', title: 'Serment d\'un jour passé : lecture seule' }, ...content));
  }
  return h(
    'li',
    {},
    h('button', { class: 'log-main', onclick: () => openEntrySheet(store, e), 'aria-label': `${a?.label ?? e.actionId} : note` }, ...content),
    h(
      'button',
      {
        class: 'btn icon',
        'aria-label': 'Annuler cette entrée',
        onclick: () => {
          store.removeEntry(e.id);
          toast('Entrée effacée');
        },
      },
      '✕',
    ),
  );
}

/** Barre de jour, fixée au-dessus de la navigation (sous le pouce). SPEC §4.4. */
function dayBar(root, store, day, todayKey) {
  const go = (n) => () => {
    const next = addDays(day, n);
    viewedDay = next >= todayKey ? null : next;
    renderChronique(root, store);
  };
  const isToday = day === todayKey;
  return h(
    'div',
    { class: `day-bar ${isToday ? '' : 'past'}` },
    h('button', { class: 'btn round', onclick: go(-1), 'aria-label': 'Jour précédent' }, '‹'),
    h(
      'button',
      {
        class: 'day-label',
        disabled: isToday,
        'aria-label': isToday ? 'Jour affiché : aujourd\'hui' : 'Revenir à aujourd\'hui',
        onclick: () => {
          viewedDay = null;
          renderChronique(root, store);
        },
      },
      h('span', {}, relativeDay(day, todayKey)),
      isToday ? null : h('span', { class: 'small muted' }, 'Toucher pour revenir à aujourd\'hui'),
    ),
    h('button', { class: 'btn round', onclick: go(1), disabled: isToday, 'aria-label': 'Jour suivant' }, '›'),
  );
}

export function renderChronique(root, store, { entering = false } = {}) {
  if (entering) viewedDay = null; // Arriver sur l'écran = toujours aujourd'hui.
  const state = store.get();
  const todayKey = today();
  const day = viewedDay && viewedDay < todayKey ? viewedDay : todayKey;
  const ctx = { todayKey, serments: state.serments, full: fullDays(state.entries, state.serments) };

  const groups = STATS.filter((s) => ACTIONS.some((a) => a.stat === s.key)).map((s) =>
    h(
      'section',
      { class: 'card' },
      h('h2', {}, `${s.icon} ${s.label}`),
      h(
        'div',
        { class: 'action-grid' },
        ...ACTIONS.filter((a) => a.stat === s.key).map((a) =>
          h(
            'button',
            {
              class: 'action',
              onclick: () => (a.perUnit ? openQtySheet(store, a, day) : logAction(store, a, day)),
            },
            h('span', { class: 'action-icon', 'aria-hidden': 'true' }, a.icon),
            h('span', { class: 'action-label' }, a.label),
            h('span', { class: 'action-xp' }, a.perUnit ? `${a.perUnit} XP/${a.unit}` : `+${a.base} XP`),
          ),
        ),
      ),
    ),
  );

  const dayEntries = state.entries.filter((e) => e.date === day).sort((a, b) => b.ts - a.ts);

  const log = h(
    'section',
    { class: 'card' },
    h('h2', {}, day === todayKey ? 'Chronique du jour' : `Chronique · ${relativeDay(day, todayKey)}`),
    dayEntries.length === 0
      ? h(
          'p',
          { class: 'muted' },
          day === todayKey ? 'Aucun haut fait inscrit aujourd\'hui. Le parchemin attend.' : 'Aucun haut fait inscrit ce jour-là.',
        )
      : h('ul', { class: 'log' }, ...dayEntries.map((e) => logItem(store, e, ctx))),
  );

  // Les boutons d'abord (saisie rapide), le journal ensuite, la barre de jour sous le pouce.
  root.replaceChildren(...groups, log, h('div', { class: 'day-spacer', 'aria-hidden': 'true' }), dayBar(root, store, day, todayKey));
}
