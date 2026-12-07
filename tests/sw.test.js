// Garde-fou de la convention CLAUDE.md : tout fichier de l'app doit être dans ASSETS de sw.js,
// sinon il manque hors ligne (dans le métro !).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

function filesIn(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? filesIn(join(dir, d.name)) : [join(dir, d.name)],
  );
}

test('sw.js met en cache tous les fichiers de l\'app', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const assets = new Set([...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]));
  const appFiles = ['index.html', 'manifest.webmanifest', ...['js', 'css', 'icons'].flatMap(filesIn)]
    .map((f) => relative('.', f).split('\\').join('/'))
    .filter((f) => !f.endsWith('.DS_Store'));
  const missing = appFiles.filter((f) => !assets.has(f));
  assert.deepEqual(missing, [], `À ajouter dans ASSETS de sw.js : ${missing.join(', ')}`);
});
