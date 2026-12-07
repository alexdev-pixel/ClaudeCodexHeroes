// Mini helper pour créer des éléments sans framework.
// h('div', { class: 'card', onclick: fn }, 'texte', autreElement)

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value);
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, value);
    }
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Barre de progression : ratio entre 0 et 1. */
export function bar(ratio, variant = '') {
  const pct = Math.round(Math.min(Math.max(ratio, 0), 1) * 100);
  return h(
    'div',
    { class: `bar ${variant}`, role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
    h('div', { class: 'bar-fill', style: { width: `${pct}%` } }),
  );
}

let toastTimer;
/** Petit message éphémère en bas de l'écran (ex. « +30 XP ⚔️ Force »). */
export function toast(message) {
  let el = document.getElementById('toast');
  if (!el) {
    el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

/**
 * Feuille en bas d'écran (remplace prompt/confirm natifs).
 * `build(close)` retourne le contenu ; il reçoit `close` pour que ses boutons puissent fermer la feuille.
 */
export function openSheet(label, build) {
  document.getElementById('toast')?.classList.remove('show');
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const overlay = h(
    'div',
    { class: 'overlay', onclick: (e) => e.target === overlay && close() },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, ...build(close)),
  );
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  return close;
}
