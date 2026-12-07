// Garde-fou anti-fuite (SPEC §7.5) : le dépôt est PUBLIC sur GitHub.
// 1. Aucun fichier de budget ou de sauvegarde ne doit être suivi par git.
// 2. Aucun libellé de dette ni montant à centimes des fichiers de prive/ ne doit
//    apparaître dans un fichier suivi (ex. un exemple copié dans la SPEC ou un test).
// Les « secrets » sont lus dans prive/ (ignoré par git) : ce test n'en contient aucun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const PRIVATE_PATTERNS = [/^prive\//, /(^|\/)budget-[^/]*\.json$/, /(^|\/)codex-du-heros-[^/]*\.json$/, /(^|\/)ligne-[^/]*\.json$/];

function trackedFiles() {
  try {
    // Fichiers suivis + fichiers ajoutés à l'index (git add) mais pas encore commités
    const out = execFileSync('git', ['ls-files', '--cached'], { cwd: ROOT, encoding: 'utf8' });
    return out.split('\n').filter(Boolean);
  } catch {
    return null; // pas de git ici : rien à vérifier
  }
}

test('.gitignore protège les données personnelles', () => {
  const ignore = readFileSync(join(ROOT, '.gitignore'), 'utf8');
  for (const p of ['prive/', 'budget-*.json', 'codex-du-heros-*.json', 'ligne-*.json']) {
    assert.ok(ignore.split('\n').includes(p), `${p} manque dans .gitignore`);
  }
});

test('aucun fichier de budget ou de sauvegarde suivi par git', (t) => {
  const files = trackedFiles();
  if (!files) return t.skip('git indisponible');
  const leaked = files.filter((f) => PRIVATE_PATTERNS.some((re) => re.test(f)));
  assert.deepEqual(leaked, [], `Fichiers privés suivis par git : git rm --cached ${leaked.join(' ')}`);
});

/** Libellés de dettes et montants à centimes (ex. « 12,34 ») des budgets de prive/. */
function secretsFromPrivate() {
  const dir = join(ROOT, 'prive');
  if (!existsSync(dir)) return [];
  const secrets = new Set();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    let b;
    try {
      b = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    } catch {
      continue;
    }
    for (const d of b.debts ?? []) {
      if (d.label?.length >= 6) secrets.add(d.label);
    }
    const cents = [];
    const walk = (v) => {
      if (Number.isInteger(v)) cents.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk({ months: b.months, debts: b.debts, warChest: b.warChest });
    // Seuls les montants avec centimes sont assez distinctifs (500 € apparaît partout).
    for (const c of cents.filter((n) => n % 100 !== 0 && n >= 1000)) {
      const euros = `${Math.floor(c / 100)}${String(c % 100).padStart(2, '0')}`;
      secrets.add(`${euros.slice(0, -2)},${euros.slice(-2)}`);
      secrets.add(`${euros.slice(0, -2)}.${euros.slice(-2)}`);
    }
  }
  return [...secrets];
}

test('aucune donnée de prive/ recopiée dans un fichier suivi par git', (t) => {
  const files = trackedFiles();
  const secrets = secretsFromPrivate();
  if (!files || secrets.length === 0) return t.skip('pas de git ou pas de budget dans prive/');
  const hits = [];
  for (const f of files) {
    if (!existsSync(join(ROOT, f)) || /\.(png|jpg|ico)$/.test(f)) continue;
    const text = readFileSync(join(ROOT, f), 'utf8');
    for (const s of secrets) if (text.includes(s)) hits.push(`${f} contient « ${s.slice(0, 3)}… »`);
  }
  assert.deepEqual(hits, [], 'Données personnelles trouvées dans des fichiers publics');
});
