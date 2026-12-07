// L'Arbre des Savoirs — SPEC.md §8. On maîtrise à fond avant d'avancer.

import { OBJECTIVE_XP, NODE_BONUS_XP, MASTERY_THRESHOLD } from '../core/catalog.js';
import { BRANCHES, NODES, getNode } from '../core/skills.js';
import { mastery, isUnlocked, arbreXp, studySessions, branchView } from '../core/arbre.js';
import { formatLong } from '../core/dates.js';
import { h, bar, toast, openSheet } from '../ui/dom.js';

let ligneError = null;

function statusIcon({ unlocked, completed, mastery: m }) {
  if (completed && m >= 100) return '✦';
  if (!unlocked) return '🔒';
  return m > 0 ? '◈' : '◇';
}

/** Contenu de la feuille d'un nœud ; re-dessiné après chaque validation. */
function nodeSheetContent(store, node, container) {
  const { arbre, entries } = store.get();
  const progress = arbre.progress;
  const unlocked = isUnlocked(node, progress);
  const m = mastery(node, progress);
  const done = new Set(progress[node.id]?.validated ?? []);
  const sessions = studySessions(entries, node.id);
  const missing = node.prereqs.map(getNode).filter((p) => mastery(p, progress) < MASTERY_THRESHOLD);
  const synced = node.source === 'ligne';

  // filter(Boolean) : append/replaceChildren natifs écriraient « null » en texte (h() les ignore, eux non).
  const redraw = () => container.replaceChildren(...nodeSheetContent(store, node, container).filter(Boolean));

  return [
    h('h2', {}, `${statusIcon({ unlocked, completed: progress[node.id]?.completedAt, mastery: m })} ${node.label}`),
    bar(m / 100, m >= 100 ? 'gold' : ''),
    h('p', { class: 'muted small' }, `Maîtrise ${m} % · +${OBJECTIVE_XP} XP 🧠 par objectif, +${NODE_BONUS_XP} XP à 100 %`),
    unlocked
      ? null
      : h(
          'p',
          { class: 'locked-msg' },
          `🔒 Verrouillé. Maîtrise d'abord à 100 % : ${missing.map((p) => `${p.label} (${mastery(p, progress)} %)`).join(', ')}.`,
        ),
    synced ? h('p', { class: 'muted small' }, '🚇 Chaque station validée dans Ligne Maîtrise coche son objectif ici, à la synchro.') : null,
    h(
      'div',
      { class: 'objectives' },
      ...node.objectives.map((o) => {
        const isDone = done.has(o.id);
        return h(
          'button',
          {
            class: `serment ${isDone ? 'done' : ''}`,
            'aria-pressed': String(isDone),
            disabled: !unlocked || synced,
            onclick: () => {
              const r = store.toggleObjective(node.id, o.id);
              if (r.completed) toast(`✦ ${node.label} maîtrisé ! +${OBJECTIVE_XP + NODE_BONUS_XP} XP 🧠`);
              else if (r.validated) toast(`+${OBJECTIVE_XP} XP 🧠 Intelligence`);
              else toast('Objectif annulé');
              redraw();
            },
          },
          h('span', { class: 'check', 'aria-hidden': 'true' }, isDone ? '✦' : ''),
          h('span', {}, o.label),
        );
      }),
    ),
    h(
      'p',
      { class: 'muted small' },
      sessions
        ? `📜 ${sessions} session${sessions > 1 ? 's' : ''} d'étude liée${sessions > 1 ? 's' : ''} dans la Chronique.`
        : '📜 Astuce : dans la Chronique, touche une « Étude 25 min » pour la lier à ce savoir.',
    ),
  ];
}

function openNodeSheet(store, node) {
  openSheet(node.label, (close) => {
    const container = h('div', { class: 'node-sheet' });
    container.append(...nodeSheetContent(store, node, container).filter(Boolean));
    return [container, h('div', { class: 'sheet-actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fermer'))];
  });
}

function branchCard(store, branch) {
  const progress = store.get().arbre.progress;
  const items = branchView(branch.id, progress);
  const mastered = items.filter((i) => i.mastery >= 100).length;
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, `${branch.icon} ${branch.label}`), h('span', { class: 'muted small' }, `${mastered} / ${items.length}`)),
    h(
      'ol',
      { class: 'node-chain' },
      ...items.map((item) => {
        const { node, unlocked, mastery: m } = item;
        // Prérequis venant d'une autre branche : on les affiche (ex. ML ← Python + Statistiques).
        const foreign = node.prereqs.map(getNode).filter((p) => p.branch !== node.branch);
        return h(
          'li',
          {},
          h(
            'button',
            { class: `node ${unlocked ? '' : 'locked'} ${m >= 100 ? 'mastered' : ''}`, onclick: () => openNodeSheet(store, node) },
            h('span', { class: 'node-icon', 'aria-hidden': 'true' }, statusIcon(item)),
            h(
              'span',
              { class: 'stat-body' },
              h('span', { class: 'stat-head' }, h('span', { class: 'stat-label' }, node.label), h('span', { class: 'small' }, `${m} %`)),
              bar(m / 100, m >= 100 ? 'gold' : ''),
              foreign.length ? h('span', { class: 'muted small' }, `Requiert : ${node.prereqs.map((id) => getNode(id).label).join(' + ')}`) : null,
            ),
          ),
        );
      }),
    ),
  );
}

function ligneCard(root, store) {
  const syncedAt = store.get().arbre.ligneSyncedAt;
  const input = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'visually-hidden',
    'aria-label': 'Fichier Ligne Maîtrise',
    onchange: async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      ligneError = null; // avant l'import : le store redessine l'écran dès qu'il change
      try {
        const { added, completed } = store.importLigne(text);
        const xp = added * OBJECTIVE_XP + completed.length * NODE_BONUS_XP;
        const done = completed.length ? ` · ✦ ${completed.map((n) => n.label).join(', ')} maîtrisé` : '';
        toast(added ? `🚇 +${added} station${added > 1 ? 's' : ''} · +${xp} XP 🧠${done}` : '🚇 Synchronisé · rien de nouveau');
      } catch (err) {
        ligneError = err.message;
        renderArbre(root, store);
      }
    },
  });
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, '🚇 Ligne Maîtrise'),
    syncedAt
      ? h('p', { class: 'muted small' }, `Branche Maths synchronisée le ${formatLong(syncedAt)}.`)
      : h('p', { class: 'muted small' }, 'Demande à Claude de « synchroniser la ligne » : il lit ta progression dans Ligne Maîtrise et te donne un fichier à importer ici.'),
    h('button', { class: 'btn', onclick: () => input.click() }, syncedAt ? 'Importer une progression plus récente' : 'Importer ma progression'),
    ligneError ? h('p', { class: 'error', role: 'alert' }, ligneError) : null,
    input,
  );
}

export function renderArbre(root, store) {
  const progress = store.get().arbre.progress;
  const mastered = NODES.filter((n) => mastery(n, progress) >= 100).length;
  root.replaceChildren(
    h(
      'section',
      { class: 'card' },
      h('h1', { class: 'page-title' }, '🌳 L\'Arbre des Savoirs'),
      h('p', { class: 'muted small' }, `${mastered} / ${NODES.length} savoirs maîtrisés · ${arbreXp(progress)} XP 🧠 gagnés ici`),
      h('p', { class: 'muted small' }, 'Un savoir s\'ouvre quand ses prérequis sont maîtrisés à 100 %. La branche Maths suit Ligne Maîtrise.'),
    ),
    ...BRANCHES.map((b) => branchCard(store, b)),
    ligneCard(root, store),
  );
}
