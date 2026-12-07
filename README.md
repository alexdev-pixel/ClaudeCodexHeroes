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
- 🔨 **Phase 1** : historique par jour, notes, serments personnalisés, export/import ✅ — reste : déploiement GitHub Pages + 7 jours d'usage réel.
- ⏳ Phase 2 : Trésor · Phase 3 : Arbre des Savoirs.

## Installer sur le téléphone

1. Déployer sur GitHub Pages : dépôt → Settings → Pages → « Deploy from a branch » → `main` / `(root)`.
   L'app est alors servie en HTTPS (obligatoire pour le mode hors ligne). Chaque `git push` met l'app à jour.
   Le fichier vide `.nojekyll` dit à GitHub de servir les fichiers tels quels.
2. **iPhone** : ouvrir l'URL dans Safari → Partager → « Sur l'écran d'accueil ».
   **Android** : ouvrir l'URL dans Chrome → menu ⋮ → « Installer l'application ».
3. Après une mise à jour, fermer puis rouvrir l'app (deux fois au besoin) : le service worker télécharge la nouvelle version au premier lancement et l'utilise au suivant.

## Sauvegarder ses données

Les données vivent uniquement dans le navigateur du téléphone. **Réglages → Exporter mes données** produit un fichier `codex-du-heros-AAAA-MM-JJ.json` ; **Importer** le restaure (remplace tout, après confirmation).
