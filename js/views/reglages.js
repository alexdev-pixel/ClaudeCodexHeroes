// Réglages — SPEC.md §4.2 (serments perso), §5 (nom), §6.1 (export / import).

import { SERMENTS_MAX_ACTIVE, SERMENTS_MIN_ACTIVE, SERMENT_LABEL_MAX } from '../core/catalog.js';
import { activeSerments } from '../core/xp.js';
import { parseImport, exportFileName } from '../core/store.js';
import { today, formatShort } from '../core/dates.js';
import { h, toast, openSheet } from '../ui/dom.js';

// Import en attente de confirmation (fichier déjà lu et validé), ou message d'erreur.
// État d'écran seulement, effacé quand on quitte les Réglages.
let pendingImport = null;
let importError = null;

/** Formulaire « texte + bouton » réutilisé pour le nom et l'ajout de serment. */
function inlineForm({ value = '', placeholder, maxlength, label, button, disabled = false, onSubmit }) {
  const input = h('input', {
    type: 'text',
    class: 'text-input',
    value,
    placeholder,
    maxlength: String(maxlength),
    'aria-label': label,
    autocomplete: 'off',
    disabled,
  });
  return h(
    'form',
    {
      class: 'inline-form',
      onsubmit: (e) => {
        e.preventDefault(); // Sinon le navigateur recharge la page.
        onSubmit(input.value, input);
      },
    },
    input,
    h('button', { class: 'btn primary', type: 'submit', disabled }, button),
  );
}

// ---------- Nom ----------

function nameCard(store) {
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Nom du héros'),
    inlineForm({
      value: store.get().profile.name,
      placeholder: 'Ton nom de héros',
      maxlength: 30,
      label: 'Nom du héros',
      button: 'Inscrire',
      onSubmit: (value, input) => {
        store.setName(value);
        input.blur();
        toast(`Salut, ${store.get().profile.name}`);
      },
    }),
  );
}

// ---------- Serments ----------

function openSermentSheet(store, serment, canArchive) {
  const input = h('input', {
    type: 'text',
    class: 'text-input',
    maxlength: String(SERMENT_LABEL_MAX),
    'aria-label': 'Nom du serment',
    autocomplete: 'off',
  });
  input.value = serment.label;
  let confirming = false;

  openSheet(serment.label, (close) => {
    const archiveBtn = h(
      'button',
      {
        class: 'btn danger',
        type: 'button', // Dans un <form>, un bouton sans type vaut « submit » par défaut.
        disabled: !canArchive,
        onclick: () => {
          // Confirmation en deux touchers (pas de confirm() natif).
          if (!confirming) {
            confirming = true;
            archiveBtn.textContent = 'Confirmer le retrait';
            hint.textContent = 'Ses anciennes entrées gardent leur XP. Il ne comptera plus à partir d\'aujourd\'hui.';
            return;
          }
          close();
          store.archiveSerment(serment.id);
          toast(`Serment retiré : ${serment.label}`);
        },
      },
      'Retirer',
    );
    const hint = h(
      'p',
      { class: 'muted small' },
      canArchive ? '' : `Il faut garder au moins ${SERMENTS_MIN_ACTIVE} serment.`,
    );
    return [
      h('h2', {}, `${serment.icon} Serment`),
      h(
        'form',
        {
          onsubmit: (e) => {
            e.preventDefault();
            if (!input.value.trim()) return input.focus();
            close();
            store.renameSerment(serment.id, input.value);
          },
        },
        input,
        hint,
        h(
          'div',
          { class: 'sheet-actions' },
          archiveBtn,
          h('button', { class: 'btn primary', type: 'submit' }, 'Inscrire'),
        ),
      ),
    ];
  });
}

function sermentsCard(store) {
  const { serments } = store.get();
  const todayKey = today();
  const active = activeSerments(serments, todayKey);
  const archived = serments.filter((s) => !active.includes(s));
  const full = active.length >= SERMENTS_MAX_ACTIVE;

  return h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('h2', {}, 'Serments'),
      h('span', { class: 'muted small' }, `${active.length} / ${SERMENTS_MAX_ACTIVE}`),
    ),
    h('p', { class: 'muted small' }, 'Touche un serment pour le renommer ou le retirer.'),
    ...active.map((s) =>
      h(
        'button',
        { class: 'serment', onclick: () => openSermentSheet(store, s, active.length > SERMENTS_MIN_ACTIVE) },
        h('span', { 'aria-hidden': 'true' }, s.icon),
        h('span', { class: 'grow' }, s.label),
        h('span', { class: 'muted', 'aria-hidden': 'true' }, '›'),
      ),
    ),
    h(
      'div',
      { class: 'add-serment' },
      inlineForm({
        placeholder: full ? `${SERMENTS_MAX_ACTIVE} serments au plus` : 'Nouveau serment…',
        maxlength: SERMENT_LABEL_MAX,
        label: 'Nouveau serment',
        button: 'Jurer',
        disabled: full,
        onSubmit: (value, input) => {
          if (!value.trim()) return input.focus();
          const s = store.addSerment(value);
          toast(`Nouveau serment : ${s.label}`);
        },
      }),
    ),
    archived.length === 0
      ? null
      : h(
          'details',
          { class: 'archived' },
          h('summary', { class: 'muted small' }, `Serments retirés (${archived.length})`),
          h(
            'ul',
            {},
            ...archived.map((s) =>
              h(
                'li',
                { class: 'muted small' },
                `${s.icon} ${s.label}${s.until ? ` · retiré le ${formatShort(s.until)}` : ''}`,
              ),
            ),
          ),
        ),
  );
}

// ---------- Sauvegarde ----------

async function exportData(store) {
  const name = exportFileName();
  const blob = new Blob([store.exportJson()], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  // Sur téléphone, la feuille de partage permet « Enregistrer dans Fichiers » / Drive / mail.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Sauvegarde du Codex' });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return; // L'utilisateur a fermé la feuille de partage.
    }
  }
  // Sinon : téléchargement classique.
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Sauvegarde téléchargée');
}

function backupCard(store, rerender) {
  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'visually-hidden',
    'aria-label': 'Fichier de sauvegarde',
    onchange: async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const text = await file.text();
      try {
        const state = parseImport(text); // Vérifie AVANT de proposer de remplacer quoi que ce soit.
        pendingImport = { text, name: file.name, count: state.entries.length };
        importError = null;
      } catch (err) {
        pendingImport = null;
        importError = err.message;
      }
      rerender();
    },
  });

  let importZone;
  if (pendingImport) {
    importZone = h(
      'div',
      { class: 'confirm-box' },
      h('p', {}, `Remplacer toutes tes données par « ${pendingImport.name} » (${pendingImport.count} entrée${pendingImport.count > 1 ? 's' : ''}) ?`),
      h('p', { class: 'muted small' }, 'Tes données actuelles seront effacées. Exporte-les d\'abord si besoin.'),
      h(
        'div',
        { class: 'sheet-actions' },
        h(
          'button',
          {
            class: 'btn ghost',
            onclick: () => {
              pendingImport = null;
              rerender();
            },
          },
          'Annuler',
        ),
        h(
          'button',
          {
            class: 'btn danger',
            onclick: () => {
              const { text } = pendingImport;
              pendingImport = null;
              store.importJson(text); // Déclenche le rendu via subscribe.
              toast('Sauvegarde restaurée');
            },
          },
          'Remplacer',
        ),
      ),
    );
  } else {
    importZone = h(
      'button',
      { class: 'btn', onclick: () => fileInput.click() },
      '📂 Importer une sauvegarde',
    );
  }

  return h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Sauvegarde'),
    h(
      'p',
      { class: 'muted small' },
      'Tes données vivent seulement sur ce téléphone. Exporte-les de temps en temps pour ne rien perdre.',
    ),
    h('div', { class: 'stack' }, h('button', { class: 'btn primary', onclick: () => exportData(store) }, '📜 Exporter mes données'), importZone),
    importError ? h('p', { class: 'error', role: 'alert' }, importError) : null,
    fileInput,
  );
}

export function renderReglages(root, store, { entering = false } = {}) {
  if (entering) {
    pendingImport = null;
    importError = null;
  }
  const rerender = () => renderReglages(root, store);
  root.replaceChildren(
    h('h1', { class: 'page-title' }, '⚙️ Réglages'),
    nameCard(store),
    sermentsCard(store),
    backupCard(store, rerender),
    h('a', { class: 'btn ghost back', href: '#fiche' }, '‹ Retour à la Fiche'),
  );
}
