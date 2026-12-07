// Le Trésor — SPEC.md §7. Saisie express d'un tribut en moins de 10 secondes.

import { NOTE_MAX_LENGTH, WAR_CHEST_STEPS, getAction } from '../core/catalog.js';

const PALIER_XP = getAction('coffre-palier').base;
import { parseEuros, formatEuros, toInputValue } from '../core/money.js';
import { monthKey, addMonths, monthLabel, monthSummary, warChestStep, isWounded, isPlannedLimit } from '../core/tresor.js';
import { debtStatus, totalDebtRemaining } from '../core/budget.js';
import { statsXpOf } from '../core/xp.js';
import { today, formatShort, formatLong } from '../core/dates.js';
import { h, bar, toast, openSheet } from '../ui/dom.js';

// Mois affiché. null = mois en cours. État d'écran seulement.
let viewedMonth = null;

function amountInput(label, value = '') {
  const input = h('input', {
    type: 'text', // « text » + inputmode : accepte la virgule partout (type=number la refuse sur certains claviers)
    inputmode: 'decimal',
    class: 'text-input amount-input',
    placeholder: '0,00',
    autocomplete: 'off',
    'aria-label': label,
  });
  input.value = value;
  return input;
}

/** Montant facultatif : vide ou 0 → 0 ; sinon parseEuros (null si invalide). */
function parseOptional(text) {
  const t = String(text).trim();
  if (t === '' || /^0+([.,]0*)?$/.test(t)) return 0;
  return parseEuros(t);
}

function categoryOf(state, id) {
  return state.tresor.categories.find((c) => c.id === id);
}

// ---------- Saisie ----------

function openTributSheet(store) {
  const amount = amountInput('Montant du tribut');
  const error = h('p', { class: 'error', role: 'alert' });
  const { categories } = store.get().tresor;

  openSheet('Nouveau tribut', (close) => [
    h('h2', {}, '➖ Tribut'),
    h('div', { class: 'amount-row' }, amount, h('span', { class: 'unit' }, '€')),
    error,
    h('p', { class: 'muted small' }, 'Touche la catégorie pour inscrire le tribut.'),
    h(
      'div',
      { class: 'category-grid' },
      ...categories.map((c) =>
        h(
          'button',
          {
            class: 'action category-btn',
            onclick: () => {
              const cents = parseEuros(amount.value);
              if (cents == null) {
                error.textContent = 'Montant invalide (ex. 12,50).';
                amount.focus();
                return;
              }
              close();
              store.addTransaction({ type: 'tribut', amount: cents, categoryId: c.id });
              const s = monthSummary(store.get().tresor, monthKey(today())).byCategory.find((x) => x.category.id === c.id);
              toast(s.wounded ? `🩸 ${c.label} : limite dépassée` : `−${formatEuros(cents)} ${c.icon} ${c.label}`);
            },
          },
          h('span', { class: 'action-icon', 'aria-hidden': 'true' }, c.icon),
          h('span', { class: 'action-label' }, c.label),
        ),
      ),
    ),
  ]);
  amount.focus();
}

function openButinSheet(store) {
  const amount = amountInput('Montant du butin');
  const note = h('input', { type: 'text', class: 'text-input', placeholder: 'Salaire, remboursement… (facultatif)', maxlength: String(NOTE_MAX_LENGTH), 'aria-label': 'Note' });
  const error = h('p', { class: 'error', role: 'alert' });

  openSheet('Nouveau butin', (close) => [
    h('h2', {}, '➕ Butin'),
    h(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          const cents = parseEuros(amount.value);
          if (cents == null) {
            error.textContent = 'Montant invalide (ex. 1500 ou 12,50).';
            amount.focus();
            return;
          }
          close();
          store.addTransaction({ type: 'butin', amount: cents, note: note.value });
          toast(`+${formatEuros(cents)} de butin`);
        },
      },
      h('div', { class: 'amount-row' }, amount, h('span', { class: 'unit' }, '€')),
      error,
      note,
      h(
        'div',
        { class: 'sheet-actions' },
        h('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Annuler'),
        h('button', { class: 'btn primary', type: 'submit' }, 'Inscrire'),
      ),
    ),
  ]);
  amount.focus();
}

// ---------- Réglages en place ----------

function openLimitSheet(store, category, month) {
  if (isPlannedLimit(store.get().tresor, category.id, month)) {
    const s = monthSummary(store.get().tresor, month).byCategory.find((c) => c.category.id === category.id);
    openSheet(`Limite ${category.label}`, (close) => [
      h('h2', {}, `${category.icon} ${category.label}`),
      h('p', { class: 'sheet-xp' }, s.limit ? `${formatEuros(s.limit)} / mois` : 'Pas de limite ce mois-ci'),
      h('p', { class: 'muted small' }, `Limite de ${monthLabel(month).toLowerCase()} fixée par ton budget Claude. Pour la changer : modifie ta Sheet, puis demande à Claude de synchroniser le budget.`),
      h('div', { class: 'sheet-actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fermer')),
    ]);
    return;
  }
  const amount = amountInput(`Limite mensuelle ${category.label}`, toInputValue(category.monthlyLimit));
  const error = h('p', { class: 'error', role: 'alert' });
  openSheet(`Limite ${category.label}`, (close) => [
    h('h2', {}, `${category.icon} ${category.label}`),
    h('p', { class: 'muted small' }, 'Limite de tributs par mois. Au-delà : état 🩸 Blessé (aucune XP retirée).'),
    h(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          const cents = parseOptional(amount.value);
          if (cents == null) {
            error.textContent = 'Montant invalide.';
            return;
          }
          close();
          store.setCategoryLimit(category.id, cents || null);
          toast(cents ? `Limite ${category.label} : ${formatEuros(cents, { cents: false })}` : `${category.label} : sans limite`);
        },
      },
      h('div', { class: 'amount-row' }, amount, h('span', { class: 'unit' }, '€ / mois')),
      error,
      h(
        'div',
        { class: 'sheet-actions' },
        h(
          'button',
          {
            class: 'btn ghost',
            type: 'button',
            onclick: () => {
              close();
              store.setCategoryLimit(category.id, null);
              toast(`${category.label} : sans limite`);
            },
          },
          'Sans limite',
        ),
        h('button', { class: 'btn primary', type: 'submit' }, 'Inscrire'),
      ),
    ),
  ]);
  amount.focus();
}

function openWarChestSheet(store) {
  const wc = store.get().tresor.warChest;
  const label = h('input', { type: 'text', class: 'text-input', maxlength: '40', 'aria-label': 'Nom de l\'objectif' });
  label.value = wc.label;
  const target = amountInput('Objectif', toInputValue(wc.target));
  const saved = amountInput('Épargné', toInputValue(wc.saved));
  const error = h('p', { class: 'error', role: 'alert' });
  let confirmingNew = false;

  openSheet(wc.label, (close) => {
    const read = () => {
      const t = parseOptional(target.value);
      const s = parseOptional(saved.value);
      if (t == null || s == null) {
        error.textContent = 'Montant invalide.';
        return null;
      }
      return { t, s };
    };
    const newBtn = h(
      'button',
      {
        class: 'btn ghost',
        type: 'button',
        onclick: () => {
          if (!confirmingNew) {
            confirmingNew = true;
            newBtn.textContent = 'Confirmer : nouvel objectif';
            error.textContent = 'L\'épargne repart à 0 et les paliers recommencent. L\'XP déjà gagnée reste.';
            return;
          }
          const v = read();
          if (!v) return;
          close();
          store.newWarChest({ label: label.value, target: v.t });
          toast('Nouvel objectif forgé');
        },
      },
      'Nouvel objectif',
    );
    return [
      h('h2', {}, '💎 Trésor de guerre'),
      h(
        'form',
        {
          class: 'stack',
          onsubmit: (e) => {
            e.preventDefault();
            const v = read();
            if (!v) return;
            const before = statsXpOf(store.get()).volonte;
            close();
            const steps = store.updateWarChest({ label: label.value, target: v.t, saved: v.s });
            if (steps.length) {
              const gained = statsXpOf(store.get()).volonte - before;
              toast(`💎 Palier ${steps.at(-1)}/${WAR_CHEST_STEPS} : +${gained} XP 🛡️ Volonté`);
            } else toast('Trésor de guerre mis à jour');
          },
        },
        h('label', { class: 'field-label muted small' }, 'Nom', label),
        h('label', { class: 'field-label muted small' }, 'Objectif (€)', target),
        h('label', { class: 'field-label muted small' }, 'Épargné à ce jour (€)', saved),
        error,
        h('div', { class: 'sheet-actions' }, newBtn, h('button', { class: 'btn primary', type: 'submit' }, 'Inscrire')),
      ),
    ];
  });
}

function openTransactionSheet(store, t) {
  const state = store.get();
  const c = t.type === 'tribut' ? categoryOf(state, t.categoryId) : null;
  const note = h('textarea', { class: 'note-input', rows: '2', maxlength: String(NOTE_MAX_LENGTH), placeholder: 'Une note…', 'aria-label': 'Note' });
  note.value = t.note ?? '';
  openSheet('Transaction', (close) => [
    h('h2', {}, c ? `${c.icon} ${c.label}` : '➕ Butin'),
    h('p', { class: 'sheet-xp' }, `${t.type === 'tribut' ? '−' : '+'}${formatEuros(t.amount)} · ${formatShort(t.date)}`),
    note,
    h(
      'div',
      { class: 'sheet-actions' },
      h('button', { class: 'btn danger', onclick: () => { close(); store.removeTransaction(t.id); toast('Transaction effacée'); } }, 'Effacer'),
      h('button', { class: 'btn primary', onclick: () => { close(); store.setTransactionNote(t.id, note.value); } }, 'Inscrire'),
    ),
  ]);
}

// ---------- Écran ----------

function summaryCard(root, store, s, isCurrent) {
  const go = (n) => () => {
    const next = addMonths(s.month, n);
    viewedMonth = next >= monthKey(today()) ? null : next;
    renderTresor(root, store);
  };
  return h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'month-head' },
      h('button', { class: 'btn round', onclick: go(-1), 'aria-label': 'Mois précédent' }, '‹'),
      h('h2', { class: 'month-title' }, monthLabel(s.month)),
      h('button', { class: 'btn round', onclick: go(1), disabled: isCurrent, 'aria-label': 'Mois suivant' }, '›'),
    ),
    h(
      'div',
      { class: 'money-grid' },
      h('div', {}, h('span', { class: 'muted small' }, 'Butin'), h('strong', { class: 'gain' }, formatEuros(s.butin, { cents: false }))),
      h('div', {}, h('span', { class: 'muted small' }, 'Tributs'), h('strong', {}, formatEuros(s.tributs, { cents: false }))),
      h('div', {}, h('span', { class: 'muted small' }, 'Solde'), h('strong', { class: s.solde < 0 ? 'loss' : 'gain' }, formatEuros(s.solde, { cents: false }))),
    ),
    s.planned
      ? h(
          'p',
          { class: 'planned muted small' },
          `📜 Prévu par ton budget : revenus ${formatEuros(s.planned.revenus ?? 0, { cents: false })} · sorties ${formatEuros(s.planned.sorties ?? 0, { cents: false })} · reste ${formatEuros(s.planned.reste ?? 0, { cents: false })}`,
        )
      : null,
  );
}

/** Dettes du plan (SPEC §7.5) : mensualité, reste à payer, échéance finale. */
function debtsCard(store, month) {
  const { tresor } = store.get();
  const debts = tresor.plan?.debts ?? [];
  if (debts.length === 0) return null;
  const total = totalDebtRemaining(tresor, month);
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, '⛓️ Dettes'), h('span', { class: 'small' }, total ? `reste ${formatEuros(total, { cents: false })}` : '✦ toutes vaincues')),
    ...debts.map((d) => {
      const st = debtStatus(d, month);
      const when = st.vanquished
        ? '✦ Vaincue'
        : st.lastThisMonth
          ? 'Dernière échéance ce mois-ci'
          : `Jusqu'en ${monthLabel(d.last).toLowerCase()}`;
      return h(
        'div',
        { class: `stat debt ${st.vanquished ? 'vanquished' : ''}` },
        h('span', { class: 'stat-icon', 'aria-hidden': 'true' }, st.vanquished ? '🔓' : '⛓️'),
        h(
          'div',
          { class: 'stat-body' },
          h('div', { class: 'stat-head' }, h('span', { class: 'stat-label' }, d.label), h('span', { class: 'small' }, `${formatEuros(d.monthly)}/mois`)),
          bar(st.ratio, st.vanquished ? 'gold' : ''),
          h('span', { class: 'muted small' }, `${st.paid}/${st.total} échéances · ${st.remaining ? `reste ${formatEuros(st.remaining)}` : 'soldée'} · ${when}`),
        ),
      );
    }),
    h('p', { class: 'muted small' }, `Chaque dette vaincue rapporte +${getAction('dette-vaincue').base} XP 🛡️.`),
  );
}

/** Import du fichier budget généré par Claude depuis la Sheet (SPEC §7.5). */
let budgetError = null;
function budgetCard(root, store) {
  const plan = store.get().tresor.plan;
  const input = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'visually-hidden',
    'aria-label': 'Fichier budget',
    onchange: async () => {
      const file = input.files?.[0];
      if (!file) return;
      const before = statsXpOf(store.get()).volonte;
      const text = await file.text();
      budgetError = null; // avant l'import : le store redessine l'écran dès qu'il change
      try {
        const { steps } = store.importBudget(text);
        const gained = statsXpOf(store.get()).volonte - before;
        toast(steps.length ? `📜 Budget synchronisé · 💎 +${gained} XP 🛡️` : '📜 Budget synchronisé');
      } catch (err) {
        budgetError = err.message;
        renderTresor(root, store);
      }
    },
  });
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, '📜 Budget Claude'),
    plan
      ? h('p', { class: 'muted small' }, `Synchronisé le ${plan.syncedAt ? formatLong(plan.syncedAt) : '?'}${plan.source ? ` depuis « ${plan.source} »` : ''}.`)
      : h('p', { class: 'muted small' }, 'Demande à Claude de « synchroniser le budget » : il lit ta Sheet et te donne un fichier à importer ici. Tes montants ne passent jamais par GitHub.'),
    h('button', { class: 'btn', onclick: () => input.click() }, plan ? 'Importer un budget plus récent' : 'Importer mon budget'),
    budgetError ? h('p', { class: 'error', role: 'alert' }, budgetError) : null,
    input,
  );
}

function categoriesCard(store, s) {
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Catégories'), h('span', { class: 'muted small' }, 'toucher = limite')),
    ...s.byCategory.map(({ category: c, spent, limit, ratio }) => {
      const wounded = isWounded(spent, limit);
      return h(
        'button',
        { class: `cat-row ${wounded ? 'wounded' : ''}`, onclick: () => openLimitSheet(store, c, s.month) },
        h('span', { class: 'stat-icon', 'aria-hidden': 'true' }, wounded ? '🩸' : c.icon),
        h(
          'div',
          { class: 'stat-body' },
          h(
            'div',
            { class: 'stat-head' },
            h('span', { class: 'stat-label' }, c.label),
            h('span', { class: 'small' }, limit ? `${formatEuros(spent, { cents: false })} / ${formatEuros(limit, { cents: false })}` : formatEuros(spent, { cents: false })),
          ),
          limit ? bar(ratio, wounded ? 'red' : '') : h('span', { class: 'muted small' }, 'Pas de limite'),
        ),
      );
    }),
  );
}

function warChestCard(store) {
  const wc = store.get().tresor.warChest;
  const step = warChestStep(wc);
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, `💎 ${wc.label}`), wc.target > 0 ? h('span', { class: 'streak' }, `${step}/${WAR_CHEST_STEPS}`) : null),
    wc.target > 0
      ? [
          bar(wc.saved / wc.target, 'gold'),
          h('p', { class: 'muted small' }, `${formatEuros(wc.saved, { cents: false })} / ${formatEuros(wc.target, { cents: false })} · +${PALIER_XP} XP 🛡️ par palier de 10 %`),
        ]
      : h('p', { class: 'muted small' }, `Fixe un objectif d'épargne : chaque palier de 10 % rapporte +${PALIER_XP} XP de Volonté.`),
    h('button', { class: 'btn', onclick: () => openWarChestSheet(store) }, wc.target > 0 ? 'Mettre à jour l\'épargne' : 'Fixer un objectif'),
  );
}

function transactionsCard(store, s) {
  const state = store.get();
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Registre du mois'),
    s.transactions.length === 0
      ? h('p', { class: 'muted' }, 'Aucune pièce n\'a encore changé de main.')
      : h(
          'ul',
          { class: 'log' },
          ...s.transactions.map((t) => {
            const c = t.type === 'tribut' ? categoryOf(state, t.categoryId) : null;
            return h(
              'li',
              {},
              h(
                'button',
                { class: 'log-main', onclick: () => openTransactionSheet(store, t) },
                h('span', { class: 'log-time' }, formatShort(t.date).replace(/^\S+\s/, '')),
                h(
                  'span',
                  { class: 'log-label' },
                  c ? `${c.icon} ${c.label}` : '➕ Butin',
                  t.note ? h('span', { class: 'log-note' }, t.note) : null,
                ),
                h('span', { class: `log-xp ${t.type === 'butin' ? 'gain' : ''}` }, `${t.type === 'tribut' ? '−' : '+'}${formatEuros(t.amount)}`),
              ),
            );
          }),
        ),
  );
}

export function renderTresor(root, store, { entering = false } = {}) {
  if (entering) {
    viewedMonth = null;
    budgetError = null;
  }
  const current = monthKey(today());
  const month = viewedMonth && viewedMonth < current ? viewedMonth : current;
  const s = monthSummary(store.get().tresor, month);

  const actionBar = h(
    'div',
    { class: 'day-bar' },
    h('button', { class: 'btn grow', onclick: () => openButinSheet(store) }, '➕ Butin'),
    h('button', { class: 'btn primary grow', onclick: () => openTributSheet(store) }, '➖ Tribut'),
  );

  root.replaceChildren(
    summaryCard(root, store, s, month === current),
    categoriesCard(store, s),
    debtsCard(store, month),
    warChestCard(store),
    transactionsCard(store, s),
    budgetCard(root, store),
    h('div', { class: 'day-spacer', 'aria-hidden': 'true' }),
    actionBar,
  );
}
