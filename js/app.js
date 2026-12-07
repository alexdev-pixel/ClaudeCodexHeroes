// Démarrage de l'app + routeur par hash.

import { createStore } from './core/store.js';
import { renderFiche } from './views/fiche.js';
import { renderChronique } from './views/chronique.js';
import { renderTresor } from './views/tresor.js';
import { renderArbre } from './views/arbre.js';
import { toast } from './ui/dom.js';
import { getAction } from './core/catalog.js';
import { renderReglages } from './views/reglages.js';

const ROUTES = {
  fiche: renderFiche,
  chronique: renderChronique,
  tresor: renderTresor,
  arbre: renderArbre,
  reglages: renderReglages,
};

const store = createStore();

/**
 * Bonus du Trésor au démarrage et au retour dans l'app : clôture des mois passés (SPEC §7.3)
 * et dettes vaincues (SPEC §7.5).
 */
function closeMonths() {
  const debts = store.vanquishDebts();
  if (debts.length) {
    const names = debts.map((b) => b.note).join(', ');
    setTimeout(() => toast(`🔓 Dette vaincue (${names}) : +${getAction('dette-vaincue').base * debts.length} XP 🛡️`), 2400);
  }
  const { bonuses } = store.closeMonths();
  if (bonuses.length) {
    const names = bonuses.map((b) => b.note).join(', ');
    setTimeout(() => toast(`🏆 Mois tenu (${names}) : +${getAction('mois-tenu').base * bonuses.length} XP 🛡️`), 400);
  }
}
closeMonths();
const root = document.getElementById('view');

function currentRoute() {
  const r = location.hash.replace('#', '');
  return ROUTES[r] ? r : 'fiche';
}

let lastRoute = null;

/** `entering` = on arrive sur l'écran (changement d'onglet, retour dans l'app), pas un simple rafraîchissement. */
function render({ entering = false } = {}) {
  const route = currentRoute();
  ROUTES[route](root, store, { entering: entering || route !== lastRoute });
  lastRoute = route;
  document.querySelectorAll('.nav a').forEach((a) => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

window.addEventListener('hashchange', () => {
  render({ entering: true });
  window.scrollTo(0, 0);
});
store.subscribe(() => render());

// Au retour sur l'app après minuit, « aujourd'hui » doit changer.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    closeMonths();
    render({ entering: true });
  }
});

render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker non enregistré', err));
}
