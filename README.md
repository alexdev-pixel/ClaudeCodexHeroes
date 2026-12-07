# ⚔️ Le Codex du Héros

Ta vie en fiche de personnage RPG dark fantasy : stats, serments quotidiens, chronique, trésor et arbre des savoirs.
PWA hors ligne, à installer sur l'écran d'accueil du téléphone.

## Lancer

```bash
npm run dev    # http://localhost:5173  (+ l'adresse à ouvrir sur le téléphone, même Wi-Fi)
npm test       # tests du moteur de jeu
```

Aucune dépendance à installer : il faut juste Node ≥ 20.11.

## Documents

- **`SPEC.md`** : le game design doc (règles d'XP, niveaux, classes, trésor, arbre, phases). C'est la source de vérité.
- **`CLAUDE.md`** : les instructions pour Claude Code (stack, structure, conventions).

## Où on en est

- ✅ **Phase 0** : squelette, thème, Fiche + Chronique fonctionnelles, moteur d'XP testé, hors ligne.
- ✅ **Phase 1** : historique par jour, notes, serments personnalisés, export/import, déploiement GitHub Pages.
- ✅ **Phase 2** : le Trésor (tributs, butin, limites, état Blessé, mois tenu, trésor de guerre).
- ✅ **Phase 3** : l'Arbre des Savoirs (Maths, Code, IA, Langues ; objectifs, verrouillage, XP d'Intelligence).
- 🔨 En cours : usage réel au quotidien et retours de l'utilisateur.

## Installer sur le téléphone

1. Déployer sur GitHub Pages : dépôt → Settings → Pages → « Deploy from a branch » → `main` / `(root)`.
   L'app est alors servie en HTTPS (obligatoire pour le mode hors ligne). Chaque `git push` met l'app à jour.
   Le fichier vide `.nojekyll` dit à GitHub de servir les fichiers tels quels.
2. **iPhone** : ouvrir l'URL dans Safari → Partager → « Sur l'écran d'accueil ».
   **Android** : ouvrir l'URL dans Chrome → menu ⋮ → « Installer l'application ».
3. Après une mise à jour, fermer puis rouvrir l'app (deux fois au besoin) : le service worker télécharge la nouvelle version au premier lancement et l'utilise au suivant.

## Synchroniser le budget (Claude Sheet → Trésor)

Le budget prévisionnel et les dettes vivent dans une Claude Sheet. Pour les amener dans le Trésor :

1. Demander à Claude Code : **« synchronise le budget »**. Il lit la Sheet et écrit `prive/budget-AAAA-MM-JJ.json`.
2. Envoyer ce fichier sur le téléphone (AirDrop, Fichiers, Drive…).
3. Dans l'app : **Trésor → 📜 Budget Claude → Importer**.

Le dossier `prive/` est ignoré par git et `npm test` échoue si une donnée personnelle se retrouve dans un fichier suivi : le dépôt étant public, rien ne doit y fuiter. Règles complètes : `SPEC.md` §7.5.

## Synchroniser les maths (Ligne Maîtrise → Arbre)

La branche Maths de l'Arbre reprend les 7 lignes et 41 stations de l'app Ligne Maîtrise.

1. Demander à Claude Code : **« synchronise la ligne »**. Il lit ta progression et écrit `prive/ligne-AAAA-MM-JJ.json`.
2. Envoyer ce fichier sur le téléphone.
3. Dans l'app : **Arbre → 🚇 Ligne Maîtrise → Importer**. Chaque nouvelle station validée rapporte +15 XP d'Intelligence, chaque ligne terminée +100.

La synchro n'ajoute que des stations : elle ne retire jamais d'XP. Règles complètes : `SPEC.md` §8.4.

## Sauvegarder ses données

Les données vivent uniquement dans le navigateur du téléphone. **Réglages → Exporter mes données** produit un fichier `codex-du-heros-AAAA-MM-JJ.json` ; **Importer** le restaure (remplace tout, après confirmation).
