// Argent en CENTIMES ENTIERS (SPEC §7.1). Jamais de flottants pour stocker ou additionner.

export const MAX_AMOUNT = 100_000_000; // 1 000 000 €

/**
 * Lit un montant saisi (« 12 », « 12,5 », « 12,50 », « 12.50 », « 1 234,56 ») → centimes.
 * Retourne null si invalide (vide, nul, négatif, > 2 décimales, trop grand).
 */
export function parseEuros(text) {
  const clean = String(text ?? '')
    .trim()
    .replace(/[\s\u00a0\u202f€]/g, '')
    .replace(',', '.');
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(clean);
  if (!m) return null;
  // On travaille sur le texte pour éviter 0.1 + 0.2 ≠ 0.3 : « 12.5 » → 12 € et « 50 » centimes.
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  if (cents <= 0 || cents > MAX_AMOUNT) return null;
  return cents;
}

/** 123456 → « 1 234,56 € » ; { cents: false } → « 1 235 € » (arrondi). */
export function formatEuros(cents, { cents: showCents = true } = {}) {
  const sign = cents < 0 ? '−' : '';
  let abs = Math.abs(Math.round(cents));
  if (!showCents) abs = Math.round(abs / 100) * 100;
  const euros = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); // espace insécable (la fine U+202F manque dans la police Cinzel)
  const rest = String(abs % 100).padStart(2, '0');
  return showCents ? `${sign}${euros},${rest} €` : `${sign}${euros} €`;
}

/** Centimes → texte modifiable dans un champ (« 12,50 »), ou '' si 0 / absent. */
export function toInputValue(cents) {
  if (!cents) return '';
  const rest = cents % 100;
  return rest ? `${Math.floor(cents / 100)},${String(rest).padStart(2, '0')}` : String(cents / 100);
}
