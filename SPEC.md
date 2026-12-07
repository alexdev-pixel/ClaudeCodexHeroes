# SPEC — Le Codex du Héros

> Game design doc de l'app. C'est la **source de vérité** : toute règle de jeu (XP, niveaux, classes, budget, compétences) est définie ici avant d'être codée. Si le code et ce document divergent, on corrige l'un ou l'autre explicitement — jamais en silence.

---

## 1. Vision

Une web app (PWA) installée sur le téléphone qui transforme la vie quotidienne en **fiche de personnage RPG médiéval dark fantasy**, dans l'esprit de *Champions: Return to Arms* : des stats qui montent, une classe qui évolue, un trésor à protéger, un arbre de compétences à débloquer.

**Objectif réel derrière le jeu :** suivre de façon holistique le corps (force, endurance), l'esprit (compétences intellectuelles), les liens (réseau, amis), la discipline (routine) et l'argent (budget, épargne) — sans que ça devienne une corvée.

### Principes de design (non négociables)

1. **Saisie en moins de 30 secondes, dans le métro, d'une main.** Si une action demande plus, elle est mal conçue.
2. **Hors ligne d'abord.** Tout marche sans réseau ; les données vivent sur l'appareil.
3. **On ne retire jamais d'XP.** Un mauvais jour ne punit pas, il ne rapporte juste rien. Les « malus » sont visuels (état « Blessé »), jamais une perte de progression.
4. **L'XP est dérivée du journal.** On stocke ce qui s'est passé (les entrées), jamais l'XP elle-même. L'XP est recalculée à partir des entrées et des règles → annuler une entrée ou rééquilibrer une règle est trivial.
5. **Peu de choses, bien faites.** Chaque nouvelle fonctionnalité doit justifier sa place face au principe 1.

---

## 2. Périmètre V1

| Module | Nom en jeu | Statut |
|---|---|---|
| Fiche perso + journal quotidien | **La Fiche** + **La Chronique** | Phase 0 (squelette fonctionnel) → Phase 1 (finition) |
| Budget | **Le Trésor** | Phase 2 |
| Compétences intellectuelles | **L'Arbre des Savoirs** | Phase 3 |

**Hors V1 (plus tard, voir §9) :** quêtes & boss, titres, synchro multi-appareils, notifications.

---

## 3. Les stats

Cinq stats, chacune avec son XP et son niveau.

| Clé | Nom | Icône | Domaine de vie |
|---|---|---|---|
| `force` | Force | ⚔️ | Musculation |
| `endurance` | Endurance | 🏃 | Course, vélo, natation (route vers le triathlon) |
| `intelligence` | Intelligence | 🧠 | Maths, 42, data/IA, langues, lecture |
| `charisme` | Charisme | 🗣️ | Réseau, LinkedIn, temps avec les proches |
| `volonte` | Volonté | 🛡️ | Routine quotidienne (les Serments) |

L'**Or** n'est pas une stat : c'est une ressource gérée par le Trésor (§7).

### 3.1 Courbe de niveau d'une stat

XP cumulée nécessaire pour atteindre le niveau `L` :

```
xpToReach(L) = 50 × L × (L − 1)
```

| Niveau | 1 | 2 | 3 | 4 | 5 | 10 | 20 |
|---|---|---|---|---|---|---|---|
| XP cumulée | 0 | 100 | 300 | 600 | 1 000 | 4 500 | 19 000 |

Inverse : `level = floor((1 + √(1 + 0,08 × xp)) / 2)`.

### 3.2 Niveau du héros

Basé sur l'XP totale (somme des 5 stats), avec une courbe ×3 :

```
heroXpToReach(L) = 150 × L × (L − 1)
```

---

## 4. La Chronique (journal) — le cœur de l'app

L'utilisateur tape une **action** dans une grille de gros boutons. Certaines actions demandent une quantité (km…) via un petit champ inline (jamais de `window.prompt`). Chaque saisie crée une **entrée** et affiche un toast `+30 XP ⚔️ Force`.

### 4.1 Catalogue d'actions (valeurs initiales, à rééquilibrer à l'usage)

XP d'une action = `base + perUnit × min(qty, cap)`.

| id | Libellé | Stat | base | perUnit | unité | cap |
|---|---|---|---|---|---|---|
| `muscu-seance` | Séance de muscu | force | 30 | – | – | – |
| `muscu-record` | Nouveau record | force | 50 | – | – | – |
| `course` | Course | endurance | 10 | 5 | km | 42 |
| `velo` | Vélo | endurance | 5 | 1 | km | 200 |
| `nage` | Natation | endurance | 10 | 10 | km | 5 |
| `etude` | Session d'étude (25 min) | intelligence | 20 | – | – | – |
| `projet-42` | Projet 42 validé | intelligence | 100 | – | – | – |
| `lecture` | Lecture (30 min) | intelligence | 15 | – | – | – |
| `linkedin-post` | Post LinkedIn | charisme | 25 | – | – | – |
| `contact` | Nouveau contact pro | charisme | 15 | – | – | – |
| `proches` | Moment avec les frères | charisme | 20 | – | – | – |

### 4.2 Les Serments (routine quotidienne → Volonté)

Trois serments par défaut, cochables une fois par jour depuis la Fiche :

| id | Libellé | base |
|---|---|---|
| `lever-tot` | Lever tôt | 10 |
| `sport-matin` | Sport du matin | 10 |
| `douche-froide` | Douche froide | 10 |

- Un **jour tenu** = tous les serments du jour cochés.
- **Série (streak)** = nombre de jours tenus consécutifs.
- **Multiplicateur de série** appliqué à l'XP d'un serment le jour `d` :
  `mult = 1 + 0,5 × min(série des jours tenus jusqu'à la veille de d, 30) / 30` → de ×1 à ×1,5 (atteint après 30 jours).
- XP arrondie à l'entier inférieur.

#### Serments personnalisés (Phase 1)

Les serments sont modifiables dans les Réglages. Pour ne **jamais retirer d'XP a posteriori** (principe 3), chaque serment est daté :

- Un serment = `{ id, label, icon, since, until? }` (dates `YYYY-MM-DD`).
- Il est **actif** le jour `d` si `since ≤ d` et (pas de `until` ou `d < until`).
- Un **jour tenu** = tous les serments **actifs ce jour-là** sont cochés. Ajouter un serment aujourd'hui ne change donc rien aux jours passés.
- **Ajouter** un serment : `since` = aujourd'hui. Icône par défaut 🕯️. XP de base : `SERMENT_BASE_XP = 10`.
- **Renommer** : seul le libellé change (l'`id` est stable, l'historique reste lié). Libellé non vide, 40 caractères max.
- **Retirer** = archiver : `until` = aujourd'hui. Un serment n'est jamais supprimé ; ses anciennes entrées gardent leur XP.
- Il faut toujours **au moins 1** serment actif, et **au plus 7** (principe 5).
- Les 3 serments par défaut ont `since = "2000-01-01"` (actifs depuis toujours).

### 4.3 Règles d'entrée

- Une entrée = `{ id, date, ts, actionId, qty?, note? }`.
- Un serment ne peut être enregistré qu'une fois par jour (cocher deux fois = décocher).
- Supprimer une entrée = annuler (l'XP se recalcule, principe 4).
- **Note** : texte libre facultatif, ajouté ou modifié après coup en touchant l'entrée. Espaces de début/fin retirés, 200 caractères max ; une note vide supprime le champ.

### 4.4 Historique par jour (Phase 1)

- La Chronique affiche un jour choisi (par défaut aujourd'hui) ; on navigue ‹ jour précédent / jour suivant ›. Pas de jour futur.
- Sur un jour passé, on peut **ajouter des actions** oubliées (l'entrée prend la date du jour affiché) et supprimer ou annoter ses entrées.
- Les **serments ne se cochent que le jour même**, depuis la Fiche. Sur un jour passé, les entrées de serment sont en lecture seule (ni ajout, ni suppression).

---

## 5. La Fiche

Écran d'accueil. Affiche :

1. **Bandeau du héros** : nom, classe, niveau du héros + barre d'XP vers le niveau suivant.
2. **Les 5 stats** : icône, niveau, barre d'XP vers le niveau suivant.
3. **Serments du jour** : une case par serment actif + série en cours (🔥 N jours).
4. Un accès aux **Réglages** (⚙️) : nom du héros, serments, export/import.

### 5.1 Classe

Déterminée à partir des niveaux de stats :

- **Paladin** si toutes les stats sont ≥ 3 et que l'écart entre la plus haute et la plus basse est ≤ 2 (héros équilibré).
- **Novice** si toutes les stats sont au niveau 1.
- Sinon, classe de la stat dominante (égalité → ordre du tableau) :

| Stat dominante | Classe |
|---|---|
| force | Guerrier |
| endurance | Rôdeur |
| intelligence | Mage |
| charisme | Barde |
| volonte | Moine |

---

## 6. Modèle de données (stockage local)

Un seul objet JSON versionné dans `localStorage` (clé `codex-du-heros`) :

```json
{
  "version": 2,
  "profile": { "name": "Alexandre" },
  "serments": [
    { "id": "lever-tot", "label": "Lever tôt", "icon": "🌅", "since": "2000-01-01" }
  ],
  "entries": [
    { "id": "e_…", "date": "2026-12-07", "ts": 1765100000000, "actionId": "course", "qty": 8, "note": "Bois de Vincennes" }
  ],
  "tresor": { "transactions": [], "categories": [], "warChest": null },
  "arbre": { "progress": {} }
}
```

- Les dates sont des chaînes `YYYY-MM-DD` en **heure locale**.
- Toute évolution du schéma passe par une **migration** (`version` incrémentée, fonction `migrate`).
  - v1 → v2 : ajout de `serments` (les 3 serments par défaut, `since = "2000-01-01"`).

### 6.1 Export / import (Phase 1)

Le stockage du navigateur peut être vidé : l'utilisateur doit pouvoir sauvegarder ses données.

- **Export** : télécharge tout l'état dans `codex-du-heros-YYYY-MM-DD.json`.
- **Import** : remplace **toutes** les données (pas de fusion), après une confirmation inline.
- Un fichier est **refusé** (données actuelles intactes, message d'erreur clair) si : JSON illisible ; pas un objet ; `entries` absent ou pas un tableau ; une entrée sans `id`/`actionId` texte ou sans `date` au format `YYYY-MM-DD` ; `serments` présent mais pas une liste non vide de serments valides (`id`, `label` texte, `since` date) ; `version` supérieure à celle de l'app.
- Un fichier valide d'une version antérieure passe par `migrate`.

---

## 7. Le Trésor (Phase 2)

Vocabulaire : revenus = **butin**, dépenses = **tributs**, épargne = **coffre**.

### 7.1 Données

```json
{
  "transactions": [
    { "id": "t_…", "date": "2026-12-07", "type": "tribut", "amount": 1250, "categoryId": "courses", "note": "" }
  ],
  "categories": [
    { "id": "courses", "label": "Courses", "icon": "🍖", "monthlyLimit": 30000 }
  ],
  "warChest": { "label": "Trésor de guerre", "target": 0, "saved": 0 }
}
```

- **Tous les montants en centimes (entiers).** Jamais de flottants pour l'argent.
- Catégories par défaut (limites à renseigner par l'utilisateur) : Logement, Courses, Transport, Sorties, Sport, Abonnements, Remboursements, Divers.

### 7.2 Écran

- Saisie express d'un tribut : montant → catégorie (gros boutons) → validé. < 10 secondes.
- Pour le mois en cours : butin, tributs, solde, et par catégorie une barre « dépensé / limite ».
- **Trésor de guerre** : objectif d'épargne avec barre de progression (montant épargné saisi à la main).

### 7.3 Règles de jeu

- Catégorie au-delà de sa limite → état **« Blessé »** (barre rouge, icône), aucun retrait d'XP.
- À la clôture d'un mois où **toutes** les catégories sont sous leur limite → entrée bonus `+50 XP Volonté` (« Mois tenu »).
- Chaque palier de 10 % du trésor de guerre atteint → `+30 XP Volonté` (une seule fois par palier).

---

## 8. L'Arbre des Savoirs (Phase 3)

Compétences intellectuelles organisées en **branches** de **nœuds** avec prérequis.

### 8.1 Données

```json
{
  "id": "probas",
  "branch": "maths",
  "label": "Probabilités",
  "prereqs": ["algebre"],
  "objectives": [
    { "id": "o1", "label": "Calculer une probabilité conditionnelle" },
    { "id": "o2", "label": "Utiliser la formule des probabilités totales" }
  ]
}
```

Progression stockée dans `arbre.progress[nodeId] = { validated: ["o1"] }`.

### 8.2 Règles

- **Maîtrise** d'un nœud = % d'objectifs validés (0–100 %).
- Un nœud est **verrouillé** tant que ses prérequis ne sont pas à 100 % (`MASTERY_THRESHOLD = 100`, constante modifiable). Principe : on maîtrise à fond avant d'avancer.
- Valider un objectif → `+15 XP Intelligence`. Nœud complété à 100 % → bonus `+100 XP Intelligence`.
- Une « Session d'étude » de la Chronique peut être liée à un nœud (champ `skillId`), pour l'historique.

### 8.3 Branches de départ (à affiner avec l'utilisateur)

- **Maths** : Arithmétique → Algèbre → Fonctions → Probabilités → Statistiques → Algèbre linéaire → Bases du ML
- **Code** : C (tronc commun 42) → Algorithmique → Python → Data (pandas, SQL)
- **IA** : Python + Statistiques → Machine Learning → Deep Learning → Agents
- **Langues** : Arabe (lire l'alphabet → se présenter → …)

---

## 9. Plus tard (hors V1)

- **Quêtes & boss** : quête principale, quêtes secondaires, échéances datées avec compte à rebours.
- **Titres** débloquables (« Finisher 20 km », « Mois tenu ×3 »…).
- Synchro multi-appareils (backend léger).
- Rappels / notifications.
- Écran « Bilan de la semaine ».

---

## 10. Phases de développement

| Phase | Contenu | Fini quand… |
|---|---|---|
| **0 — Squelette** ✅ | Structure, thème dark fantasy, store + migrations, moteur d'XP testé, Fiche + Chronique fonctionnelles, Trésor et Arbre en écrans d'attente, PWA hors ligne | L'app tourne en local, les tests passent |
| **1 — Finition du cœur** | Historique par jour (naviguer entre les jours), notes sur les entrées, réglages (nom, serments perso), export/import JSON, déploiement (GitHub Pages ou Netlify), installation testée sur le téléphone | Utilisée 7 jours d'affilée dans le métro sans friction |
| **2 — Trésor** | §7 complet | Un mois entier suivi |
| **3 — Arbre des Savoirs** | §8 complet, avec les branches validées avec l'utilisateur | Une branche entière utilisable |
