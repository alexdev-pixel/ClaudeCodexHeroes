// Dates locales au format YYYY-MM-DD. Ne jamais utiliser toISOString() pour « aujourd'hui » (décalage UTC).

export function toDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function today() {
  return toDateKey(new Date());
}

export function addDays(dateKey, n) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return toDateKey(new Date(y, m - 1, d + n));
}

export function formatLong(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatShort(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** « Aujourd'hui », « Hier », sinon la date formatée (formatLong par défaut). */
export function relativeDay(dateKey, todayKey, format = formatLong) {
  if (dateKey === todayKey) return 'Aujourd\'hui';
  if (dateKey === addDays(todayKey, -1)) return 'Hier';
  return format(dateKey);
}
