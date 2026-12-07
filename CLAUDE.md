# CLAUDE.md — Le Codex du Héros

Instructions pour Claude Code sur ce projet. À lire **avec `SPEC.md`** avant toute modification.

## Le projet en une phrase

PWA mobile, hors ligne, qui transforme la vie quotidienne (sport, études, réseau, routine, budget) en fiche de personnage RPG dark fantasy. Les règles du jeu sont dans `SPEC.md`.

## Stack (volontairement minimale)

- **HTML + CSS + JavaScript vanilla en modules ES.** Pas de framework, pas de bundler, **aucune dépendance npm**.
- Stockage : `localStorage`, via `js/core/store.js` uniquement.
- Hors ligne : service worker `sw.js` (cache-first sur les fichiers de l'app).
- Tests : runner intégré de Node (`node --test`), Node ≥ 20.
- Hébergement visé : GitHub Pages ou Netlify (site statique).

Ne pas ajouter de framework ni de dépendance sans en discuter d'abord avec l'utilisateur.

## Commandes

```bash
npm run dev     # serveur statique local sur http://localhost:5173 (scripts/serve.js, sans dépendance)
npm test        # tests unitaires (node --test sur tests/**/*.test.js)
```

Pour tester sur le téléphone en local : lancer `npm run dev`, puis ouvrir `http://<IP-du-PC>:5173` sur le même Wi-Fi.

## Structure

```
index.html              Coquille de l'app + barre de navigation du bas
manifest.webmanifest    Manifest PWA
sw.js                   Service worker (cache hors ligne)
css/theme.css           Variables du thème (couleurs, polices, espacements)
css/app.css             Styles des composants
js/app.js               Démarrage, routeur par hash (#fiche, #chronique, #tresor, #arbre, #reglages)
js/core/                LOGIQUE PURE — aucun accès au DOM
  catalog.js            Stats, actions, serments, classes (données de jeu de SPEC §3-5)
  xp.js                 Calculs : niveaux, XP par entrée, séries, classe, stats dérivées
  dates.js              Dates locales YYYY-MM-DD
  store.js              Lecture/écriture localStorage, migrations, événements de changement
  money.js              Montants en centimes : lecture « 12,50 » ↔ affichage « 12,50 € »
  tresor.js             Règles du Trésor : bilan du mois, Blessé, clôture des mois, paliers du coffre
  skills.js             Catalogue de l'Arbre des Savoirs (branches, nœuds, objectifs)
  arbre.js              Règles de l'Arbre : maîtrise, verrouillage, XP d'Intelligence
  budget.js             Synchro budget Claude (Sheet → app) : format du fichier, dettes
  ligne.js              Synchro Ligne Maîtrise (app de maths → branche Maths de l'Arbre)
js/ui/dom.js            Mini helper h() pour créer des éléments + toast + openSheet (feuille en bas d'écran)
js/views/               Un fichier par écran : renderX(root, store, { entering }) — UI uniquement
  fiche.js, chronique.js, tresor.js, arbre.js, reglages.js
tests/                  Tests de js/core/ + garde-fous : ASSETS de sw.js (sw.test.js), anti-fuite (privacy.test.js)
prive/                  IGNORÉ PAR GIT : fichiers budget générés depuis la Sheet (données personnelles)
scripts/serve.js        Serveur statique de dev
```

## Règles d'architecture

1. **`js/core/` est pur** : pas de `document`, pas de `window`, pas de `localStorage` (sauf `store.js`). Tout y est testable avec `node --test`.
2. **Les vues ne calculent pas de règles de jeu** : elles appellent `js/core/xp.js`. Aucune constante d'XP dans `js/views/`.
3. **L'XP n'est jamais stockée** : elle est dérivée des entrées (`SPEC.md` principe 4).
4. **Argent en centimes entiers**, jamais de flottants.
5. **Dates en heure locale** via `js/core/dates.js`, jamais `toISOString()` pour une date du jour (décalage UTC).
6. **Toute modification du schéma de stockage** = incrémenter `SCHEMA_VERSION` + ajouter une étape dans `migrate()` + un test.
7. Toute nouvelle règle de jeu est d'abord écrite dans `SPEC.md`, puis codée, puis testée.

## Données personnelles (dépôt PUBLIC)

- Le dépôt GitHub est public : **aucune donnée réelle** (montants, dettes, revenus) dans un fichier suivi par git, ni dans la SPEC, ni dans les tests (données fictives uniquement).
- « Synchronise le budget » = lire la Claude Sheet « Suivi budget, épargne et prêts » avec le connecteur Claude Docs (lecture seule), appliquer la correspondance de `SPEC.md` §7.5, écrire `prive/budget-AAAA-MM-JJ.json`, vérifier qu'il passe `validateBudget`, puis lancer `npm test` (le test anti-fuite compare ce fichier aux fichiers suivis).
- « Synchronise la ligne » = lire la base de l'artifact « Ligne Maîtrise » (slug `cd1fc8de-9d9a-4fba-8038-4d08f423d9f0`, document `progress/main`, lecture seule avec `db_get`), appliquer la correspondance de `SPEC.md` §8.4, écrire `prive/ligne-AAAA-MM-JJ.json`, vérifier qu'il passe `validateLigne`, puis lancer `npm test`. Si Ligne Maîtrise a de nouvelles stations, les ajouter d'abord au catalogue `skills.js` (sans changer les ids existants).
- Ne jamais forcer l'ajout d'un fichier ignoré (`git add -f`).

## Conventions

- Code et identifiants en anglais ; **textes affichés en français**.
- Pas de `alert` / `confirm` / `prompt` natifs : utiliser des éléments inline ou une feuille en bas d'écran.
- Mobile d'abord : zones tactiles ≥ 44 px, usage à une main, rien d'important en haut de l'écran.
- Après chaque modification d'un fichier mis en cache, incrémenter `CACHE_VERSION` dans `sw.js` (sinon le téléphone garde l'ancienne version).
- Ajouter un fichier à l'app = l'ajouter aussi à la liste `ASSETS` de `sw.js`.

## Façon de travailler

- Travailler **une phase de `SPEC.md` §10 à la fois**. Ne pas anticiper les phases suivantes.
- Avant de coder une phase : proposer un plan court (fichiers touchés, étapes) et attendre la validation.
- Après chaque étape : `npm test` doit passer. Ajouter des tests pour toute nouvelle logique dans `js/core/`.
- L'utilisateur apprend à coder (école 42) : expliquer brièvement les choix non évidents dans la réponse, pas dans des commentaires interminables.
