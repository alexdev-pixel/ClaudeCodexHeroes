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
| Budget | **Le Trésor** | Phase 2 ✅ |
| Compétences intellectuelles | **L'Arbre des Savoirs** | Phase 3 ✅ |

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
  "version": 5,
  "profile": { "name": "Alexandre" },
  "serments": [
    { "id": "lever-tot", "label": "Lever tôt", "icon": "🌅", "since": "2000-01-01" }
  ],
  "entries": [
    { "id": "e_…", "date": "2026-12-07", "ts": 1765100000000, "actionId": "course", "qty": 8, "note": "Bois de Vincennes" }
  ],
  "tresor": { "transactions": [], "categories": [ … 8 catégories par défaut … ], "warChest": { … }, "closedMonths": [] },
  "arbre": { "progress": {}, "ligneSyncedAt": null }
}
```

Une entrée peut aussi porter `ref` (bonus du Trésor, §7.3) et `skillId` (lien vers un nœud de l'Arbre, §8.2).

- Les dates sont des chaînes `YYYY-MM-DD` en **heure locale**.
- Toute évolution du schéma passe par une **migration** (`version` incrémentée, fonction `migrate`).
  - v1 → v2 : ajout de `serments` (les 3 serments par défaut, `since = "2000-01-01"`).
  - v2 → v3 : `tresor` complété (catégories par défaut, `warChest` avec un `id`, `closedMonths: []`) ; les données Trésor existantes sont conservées.
  - v3 → v4 : `tresor.plan = null` (plan importé du budget Claude, §7.5).
  - v4 → v5 : branche Maths remplacée par les lignes de Ligne Maîtrise, `arbre.ligneSyncedAt = null` (§8.4).

### 6.1 Export / import (Phase 1)

Le stockage du navigateur peut être vidé : l'utilisateur doit pouvoir sauvegarder ses données.

- **Export** : télécharge tout l'état dans `codex-du-heros-YYYY-MM-DD.json`.
- **Import** : remplace **toutes** les données (pas de fusion), après une confirmation inline.
- Un fichier est **refusé** (données actuelles intactes, message d'erreur clair) si : JSON illisible ; pas un objet ; `entries` absent ou pas un tableau ; une entrée sans `id`/`actionId` texte ou sans `date` au format `YYYY-MM-DD` ; `serments` présent mais pas une liste non vide de serments valides (`id`, `label` texte, `since` date) ; `tresor.transactions` présent mais pas un tableau ; `version` supérieure à celle de l'app.
- Un fichier valide d'une version antérieure passe par `migrate`.

---

## 7. Le Trésor (Phase 2)

Vocabulaire : revenus = **butin**, dépenses = **tributs**, épargne = **coffre**.

### 7.1 Données

```json
{
  "transactions": [
    { "id": "t_…", "date": "2026-12-07", "type": "tribut", "amount": 1250, "categoryId": "courses", "note": "Marché" },
    { "id": "t_…", "date": "2026-12-01", "type": "butin", "amount": 150000, "note": "Salaire" }
  ],
  "categories": [
    { "id": "courses", "label": "Courses", "icon": "🍖", "monthlyLimit": 30000 }
  ],
  "warChest": { "id": "w_…", "label": "Trésor de guerre", "target": 0, "saved": 0 },
  "closedMonths": ["2026-11"]
}
```

- **Tous les montants en centimes (entiers).** Jamais de flottants pour l'argent.
- Un **tribut** a une catégorie ; un **butin** n'en a pas. `note` facultative (mêmes règles que §4.3).
- Catégories par défaut, `monthlyLimit: null` (= pas de limite) jusqu'à ce que l'utilisateur en fixe une :
  Logement 🏰, Courses 🍖, Transport 🐎, Sorties 🍺, Sport ⚔️, Abonnements 📜, Remboursements 🤝, Divers 🎲.
- **Saisie d'un montant** : `12`, `12,5`, `12,50`, `12.50` → 1250 centimes. Refusé si vide, nul, négatif, plus de 2 décimales ou > 1 000 000 €.
- **Affichage** : `1 234,56 €` (espace des milliers, virgule décimale).

### 7.2 Écran

- Barre d'action fixée sous le pouce (comme la barre de jour de la Chronique) : **➖ Tribut** (principal) et **➕ Butin**.
- Saisie express d'un tribut : montant → toucher la catégorie (gros boutons) = enregistré. < 10 secondes. Toujours daté d'aujourd'hui.
- Pour le mois affiché (par défaut le mois en cours, navigation ‹ › vers les mois passés) : butin, tributs, solde ; par catégorie une barre « dépensé / limite » ; liste des transactions (toucher = note ou effacer).
- Toucher une catégorie = régler sa limite mensuelle (vide = pas de limite).
- **Trésor de guerre** : nom, objectif, montant épargné (saisi à la main), barre de progression.

### 7.3 Règles de jeu

Les bonus du Trésor sont des **entrées du journal créées au moment où ils sont gagnés** (actions `mois-tenu` et `coffre-palier`, catalogue §7.4). L'XP reste dérivée des entrées (principe 4) et un bonus gagné n'est jamais repris (principe 3), même si l'on change ensuite une limite ou que l'on retire de l'argent du coffre. Ces entrées sont en lecture seule (ni note, ni suppression).

- **Blessé** : une catégorie *avec limite* dont les tributs du mois dépassent la limite → barre rouge + 🩸. Aucun retrait d'XP. La Fiche affiche 🩸 Blessé si au moins une catégorie l'est ce mois-ci.
- **Mois tenu** (+50 XP Volonté) :
  - À l'ouverture de l'app, chaque mois **antérieur au mois en cours**, non encore clôturé et contenant au moins un tribut, est **clôturé une seule fois** (ajouté à `closedMonths`).
  - Il est **tenu** si au moins une catégorie a une limite et qu'aucune catégorie avec limite n'est dépassée (limites en vigueur au moment de la clôture). Une catégorie sans limite ne fait jamais échouer le mois.
  - Mois tenu → entrée `mois-tenu` datée du jour de la clôture, `note` = nom du mois (« Novembre 2026 »).
  - Un mois clôturé n'est jamais réévalué, même si l'on y ajoute des tributs ensuite.
- **Paliers du trésor de guerre** (+30 XP Volonté chacun) :
  - Palier atteint = `floor(10 × saved / target)`, plafonné à 10 (rien si `target = 0`).
  - Quand l'utilisateur met à jour le coffre, chaque palier **plus haut que le meilleur déjà récompensé pour cet objectif** crée une entrée `coffre-palier` (`qty` = n° du palier, `ref` = id de l'objectif). Redescendre puis remonter ne rapporte rien de plus.
  - **Nouvel objectif** : nouvel `id`, épargne remise à 0, les paliers repartent de zéro.

### 7.5 Synchro avec le budget Claude (Sheet → app)

L'utilisateur tient son budget prévisionnel et ses dettes dans une Claude Sheet (« Suivi budget, épargne et prêts »). La Sheet est la **source de vérité** des prévisions ; l'app ne fait que la lire, par fichier.

**Pourquoi par fichier :** l'app est un site statique public. Un accès direct à la Sheet demanderait un jeton dans le code JavaScript, donc lisible par tous. À la place, Claude lit la Sheet et génère un fichier que l'utilisateur importe. Les montants ne passent jamais par GitHub.

**Procédure :** demander à Claude « synchronise le budget » → Claude écrit `prive/budget-AAAA-MM-JJ.json` (dossier ignoré par git) → l'utilisateur l'importe depuis le Trésor.

**Format du fichier** (montants en centimes, mois `YYYY-MM`) :

```json
{
  "kind": "codex-budget",
  "version": 1,
  "generatedAt": "2026-12-07",
  "source": "Mon budget",
  "warChest": { "label": "Objectif d'épargne", "target": 500000, "saved": null },
  "debts": [
    { "id": "credit-velo", "label": "Crédit vélo", "monthly": 5000, "first": "2026-01", "last": "2026-06", "type": "Prêt" }
  ],
  "months": {
    "2026-12": { "revenus": 200000, "sorties": 150000, "reste": 50000, "limits": { "logement": 80000, "courses": 25000 } }
  }
}
```

**Correspondance postes de la Sheet → catégories** (appliquée par Claude à la génération) :

| Catégorie | Postes de la Sheet (feuille Prévisionnel) |
|---|---|
| Logement | Loyer + EDF / eau |
| Courses | Courses et vie courante |
| Transport | Navigo (avancé) |
| Sport | Salle de sport |
| Abonnements | Apple + AppleCare + Abonnement Claude |
| Remboursements | Prêts et 4x PayPal (calculé) |
| Divers | Don + Achats comptant et imprévus |
| Sorties | — (pas de limite) |

Un poste à 0 € donne « pas de limite » pour ce mois.

**Règles d'import :**

- Fichier refusé (rien ne change, message clair) si : JSON illisible ; `kind` ≠ `codex-budget` ; `version` inconnue ; un montant qui n'est pas un entier de centimes ≥ 0 ; un mois ou une échéance qui n'est pas `YYYY-MM` ; une catégorie inconnue ; une dette sans `id`/`label`.
- L'import remplace `tresor.plan` (prévisions + dettes). Il **ne touche jamais** aux transactions, aux entrées ni à l'XP déjà gagnée.
- **Limite effective** d'une catégorie pour un mois : celle du plan pour ce mois si elle existe, sinon la limite réglée à la main. Pour un mois couvert par le plan, la limite se modifie dans la Sheet (l'app l'affiche en lecture seule).
- **Trésor de guerre** : nom et objectif repris du fichier (même objectif : l'`id` ne change pas). L'épargne n'est remplacée que si `saved` n'est pas `null` ; les paliers franchis donnent leurs bonus comme une mise à jour manuelle (§7.3).
- **Prévu vs réel** : le bilan du mois affiche le « reste du mois » prévu par la Sheet à côté du solde réel des saisies.

**Dettes :**

- Échéances totales = nombre de mois de `first` à `last` inclus. Le mois en cours compte comme payé (comme la Sheet) : payées = mois de `first` au mois en cours inclus, bornées à [0, total]. Reste à payer = `(total − payées) × monthly`.
- **Dette vaincue** (+50 XP Volonté) : à l'ouverture de l'app, chaque dette du plan dont `last` est **antérieur** au mois en cours et qui n'a pas encore son entrée `dette-vaincue` (`ref` = id de la dette) en reçoit une, une seule fois, `note` = libellé de la dette. L'`id` d'une dette est stable d'une synchro à l'autre.

**Sécurité :** `prive/`, `budget-*.json` et `codex-du-heros-*.json` sont ignorés par git. `npm test` échoue si l'un d'eux est suivi par git, ou si un libellé de dette ou un montant à centimes d'un fichier de `prive/` apparaît dans un fichier suivi.

### 7.4 Actions bonus (non affichées dans la grille de la Chronique)

| id | Libellé | Stat | base |
|---|---|---|---|
| `mois-tenu` | Mois tenu | volonte | 50 |
| `coffre-palier` | Palier du trésor de guerre | volonte | 30 |
| `dette-vaincue` | Dette vaincue | volonte | 50 |

---

## 8. L'Arbre des Savoirs (Phase 3)

Compétences intellectuelles organisées en **branches** de **nœuds** avec prérequis. Le catalogue des nœuds est une donnée de jeu (`js/core/skills.js`), pas une donnée utilisateur.

### 8.1 Données

```json
{
  "id": "fondations",
  "branch": "maths",
  "label": "Fondations",
  "prereqs": [],
  "source": "ligne",
  "objectives": [
    { "id": "f1", "label": "Fractions sans peur" },
    { "id": "f2", "label": "Puissances et racines" }
  ]
}
```

`source: "ligne"` (facultatif) : nœud alimenté par Ligne Maîtrise (§8.4), objectifs non cochables à la main.

Progression stockée dans `arbre.progress[nodeId] = { validated: ["o1"], completedAt?: "2026-12-07" }`, plus `arbre.ligneSyncedAt` (date de la dernière synchro §8.4, ou `null`).

### 8.2 Règles

- **Maîtrise** d'un nœud = % d'objectifs (du catalogue actuel) validés, 0–100 %.
- Un nœud est **verrouillé** tant qu'un de ses prérequis n'est pas à 100 % (`MASTERY_THRESHOLD = 100`). On ne peut pas valider d'objectif dans un nœud verrouillé. Principe : on maîtrise à fond avant d'avancer.
- Valider un objectif → `+15 XP Intelligence`. Dévalider = annuler (l'XP correspondante disparaît, comme supprimer une entrée).
- Quand un nœud atteint 100 % → `completedAt` = aujourd'hui → bonus `+100 XP Intelligence`. Le bonus reste acquis si le catalogue évolue (nouvel objectif ajouté) ; il n'est retiré que si l'utilisateur dévalide lui-même un objectif de ce nœud.
- XP d'Intelligence de l'Arbre = `15 × (objectifs validés enregistrés) + 100 × (nœuds avec completedAt)`, dérivée de `arbre.progress` et ajoutée à celle du journal.
- Une « Session d'étude » de la Chronique peut être liée à un nœud (champ `skillId` de l'entrée, choisi après coup en touchant l'entrée), pour l'historique : le nœud affiche le nombre de sessions liées. Pas d'XP en plus.

### 8.3 Branches de départ (à affiner avec l'utilisateur)

- **Maths** : les 7 lignes de Ligne Maîtrise (§8.4) : Fondations, Analyse, Suites, Trigo et complexes, Algèbre linéaire, Probabilités, Maths de l'IA. Sans prérequis entre elles (comme dans l'app de métro).
- **Code** : C (tronc commun 42) → Algorithmique → Python → Data (pandas, SQL)
- **IA** : Machine Learning (prérequis : Python + Probabilités) → Deep Learning (+ Maths de l'IA) → Agents
- **Langues** : Arabe — Alphabet → Se présenter → Phrases du quotidien → Lire un texte court

Chaque nœud a 3 à 5 objectifs concrets et vérifiables (les nœuds Maths : une station par objectif).

### 8.4 Synchro avec Ligne Maîtrise (app de maths → branche Maths)

Ligne Maîtrise (artifact Claude de l'utilisateur, plan de métro des maths) enregistre sa progression sur le compte Claude. **1 ligne = 1 nœud Maths, 1 station = 1 objectif** (l'id de station sert d'id d'objectif : `f1`, `a12`, `v3`…).

- **Déclencheur** : l'utilisateur dit à Claude « synchronise la ligne ». Claude lit la base de l'artifact (document `progress/main`, lecture seule), écrit `prive/ligne-AAAA-MM-JJ.json`, vérifie qu'il passe `validateLigne`, lance `npm test`. L'utilisateur importe le fichier dans l'Arbre.
- **Format** :

```json
{
  "kind": "codex-ligne",
  "version": 1,
  "generatedAt": "2026-12-07",
  "source": "Ligne Maîtrise",
  "stations": [
    { "id": "f1", "validatedOn": "2026-10-26" },
    { "id": "f2" }
  ]
}
```

- **Correspondance** : `stations` = les stations dont `state.lessons[id].done` est vrai. `validatedOn` = date locale de la première réussite du contrôle (`log` : même `id`, `score ≥ 9`, mode `lesson` ou `test`) ; absente si inconnue (positionnement).
- **Règles** :
  - La synchro **ajoute** les stations validées (+15 XP Intelligence chacune), jamais n'en retire (principe 3) : réinitialiser Ligne Maîtrise ne fait rien perdre ici.
  - Ligne terminée (100 %) → `completedAt` = date de sa dernière station (ou date d'import) → +100 XP.
  - Les objectifs des nœuds `source: "ligne"` ne se cochent pas à la main.
  - Station inconnue du catalogue (Ligne Maîtrise plus récente) : ignorée, sans erreur.
- **Migration v4 → v5** : l'ancienne branche Maths (Arithmétique… Maths du ML) disparaît avec sa progression ; les sessions d'étude liées (`skillId`) passent au nouveau nœud correspondant.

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
| **1 — Finition du cœur** ✅ (code) | Historique par jour (naviguer entre les jours), notes sur les entrées, réglages (nom, serments perso), export/import JSON, déploiement (GitHub Pages ou Netlify), installation testée sur le téléphone | Utilisée 7 jours d'affilée dans le métro sans friction |
| **2 — Trésor** ✅ (code) | §7 complet | Un mois entier suivi |
| **3 — Arbre des Savoirs** ✅ (code) | §8 complet, avec les branches validées avec l'utilisateur | Une branche entière utilisable |
