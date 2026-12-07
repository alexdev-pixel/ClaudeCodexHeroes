// Catalogue de l'Arbre des Savoirs — SPEC.md §8.3. Données uniquement (à affiner avec l'utilisateur).
// ⚠️ Ne jamais changer l'id d'un nœud ou d'un objectif existant : la progression y est rattachée.

export const BRANCHES = [
  { id: 'maths', label: 'Maths', icon: '📐' },
  { id: 'code', label: 'Code', icon: '💻' },
  { id: 'ia', label: 'IA', icon: '🔮' },
  { id: 'langues', label: 'Langues', icon: '🗺️' },
];

const o = (...labels) => labels.map((label, i) => ({ id: `o${i + 1}`, label }));
const st = (...pairs) => pairs.map(([id, label]) => ({ id, label }));

export const NODES = [
  // ---------- Maths : miroir de Ligne Maîtrise (SPEC §8.4) ----------
  // 1 nœud = 1 ligne de métro, 1 objectif = 1 station (id de station = id d'objectif).
  // Ces objectifs ne se cochent pas à la main : ils viennent de la synchro (source: 'ligne').
  {
    id: 'fondations', branch: 'maths', label: 'Fondations', prereqs: [], source: 'ligne',
    objectives: st(
      ['f1', 'Fractions sans peur'],
      ['f2', 'Puissances et racines'],
      ['f3', 'Développer et factoriser'],
      ['f4', 'Équations et inéquations'],
      ['f5', 'Systèmes de deux équations'],
    ),
  },
  {
    id: 'analyse', branch: 'maths', label: 'Analyse', prereqs: [], source: 'ligne',
    objectives: st(
      ['a1', 'Fonctions et droites'],
      ['a2', 'Le second degré'],
      ['a3', 'Dérivées : l\'idée et les règles'],
      ['a4', 'Produit, quotient, composée et variations'],
      ['a5', 'La fonction exponentielle'],
      ['a6', 'Le logarithme népérien'],
      ['a7', 'Limites de fonctions'],
      ['a8', 'Développements limités'],
      ['a9', 'Primitives et intégrales'],
      ['a10', 'Intégration par parties'],
      ['a11', 'Équations différentielles d\'ordre 1'],
      ['a12', 'Équations différentielles d\'ordre 2'],
    ),
  },
  {
    id: 'suites', branch: 'maths', label: 'Suites', prereqs: [], source: 'ligne',
    objectives: st(
      ['s1', 'Suites arithmétiques et géométriques'],
      ['s2', 'Limites de suites'],
      ['s3', 'Récurrence et sommes Σ'],
    ),
  },
  {
    id: 'trigo-complexes', branch: 'maths', label: 'Trigo et complexes', prereqs: [], source: 'ligne',
    objectives: st(
      ['t1', 'Le cercle trigonométrique'],
      ['t2', 'Formules trigonométriques et équations'],
      ['t3', 'Nombres complexes : les bases'],
      ['t4', 'Forme exponentielle et géométrie'],
      ['t5', 'Équations dans ℂ et racines n-ièmes'],
    ),
  },
  {
    id: 'lineaire', branch: 'maths', label: 'Algèbre linéaire', prereqs: [], source: 'ligne',
    objectives: st(
      ['v1', 'Vecteurs et produit scalaire'],
      ['v2', 'Matrices'],
      ['v3', 'Systèmes linéaires et pivot de Gauss'],
      ['v4', 'Déterminant et matrice inverse'],
      ['v5', 'Applications linéaires : noyau, image, rang'],
      ['v6', 'Valeurs propres et vecteurs propres'],
    ),
  },
  {
    id: 'probabilites', branch: 'maths', label: 'Probabilités', prereqs: [], source: 'ligne',
    objectives: st(
      ['p1', 'Dénombrement'],
      ['p2', 'Probabilités conditionnelles et indépendance'],
      ['p3', 'La formule de Bayes'],
      ['p4', 'Variables aléatoires, espérance, variance'],
      ['p5', 'La loi binomiale'],
      ['p6', 'Statistiques et loi normale'],
    ),
  },
  {
    id: 'maths-ia', branch: 'maths', label: 'Maths de l\'IA', prereqs: [], source: 'ligne',
    objectives: st(
      ['i1', 'Dérivées partielles et gradient'],
      ['i2', 'La descente de gradient'],
      ['i3', 'Règle de la chaîne et rétropropagation'],
      ['i4', 'Sigmoïde, softmax et entropie croisée'],
    ),
  },

  // ---------- Code ----------
  {
    id: 'c', branch: 'code', label: 'C (tronc commun 42)', prereqs: [],
    objectives: o(
      'Écrire et compiler un programme avec une Makefile',
      'Maîtriser pointeurs et tableaux',
      'Allouer et libérer la mémoire sans fuite (valgrind)',
      'Valider la Libft',
      'Valider get_next_line',
    ),
  },
  {
    id: 'algorithmique', branch: 'code', label: 'Algorithmique', prereqs: ['c'],
    objectives: o(
      'Évaluer une complexité en notation O',
      'Implémenter un tri rapide et un tri fusion',
      'Utiliser piles, files et listes chaînées',
      'Écrire une fonction récursive correcte',
      'Valider push_swap',
    ),
  },
  {
    id: 'python', branch: 'code', label: 'Python', prereqs: ['algorithmique'],
    objectives: o(
      'Maîtriser listes, dictionnaires et compréhensions',
      'Écrire fonctions et classes',
      'Lire et écrire des fichiers (CSV, JSON)',
      'Gérer un environnement virtuel et pip',
      'Tester son code avec pytest',
    ),
  },
  {
    id: 'data', branch: 'code', label: 'Data (pandas, SQL)', prereqs: ['python'],
    objectives: o(
      'Charger, filtrer et grouper un DataFrame pandas',
      'Nettoyer des données manquantes ou aberrantes',
      'Écrire des requêtes SQL avec JOIN et GROUP BY',
      'Tracer un graphique avec matplotlib',
      'Mener une analyse exploratoire complète d\'un jeu de données',
    ),
  },

  // ---------- IA ----------
  {
    id: 'ml', branch: 'ia', label: 'Machine Learning', prereqs: ['python', 'probabilites'],
    objectives: o(
      'Séparer jeu d\'entraînement et jeu de test',
      'Entraîner une régression avec scikit-learn',
      'Entraîner un classifieur et lire sa matrice de confusion',
      'Expliquer sur-apprentissage et validation croisée',
      'Mener un projet ML de bout en bout',
    ),
  },
  {
    id: 'deep-learning', branch: 'ia', label: 'Deep Learning', prereqs: ['ml', 'maths-ia'],
    objectives: o(
      'Expliquer neurone, couche et fonction d\'activation',
      'Expliquer la rétropropagation',
      'Entraîner un réseau avec PyTorch',
      'Entraîner un réseau convolutif sur des images',
      'Expliquer le principe des Transformers',
    ),
  },
  {
    id: 'agents', branch: 'ia', label: 'Agents', prereqs: ['deep-learning'],
    objectives: o(
      'Appeler l\'API d\'un modèle de langage',
      'Écrire un prompt système efficace',
      'Donner un outil à un modèle (tool use)',
      'Construire un agent qui enchaîne plusieurs outils',
      'Évaluer les réponses d\'un agent',
    ),
  },

  // ---------- Langues ----------
  {
    id: 'arabe-alphabet', branch: 'langues', label: 'Arabe · Alphabet', prereqs: [],
    objectives: o(
      'Reconnaître les 28 lettres',
      'Écrire chaque lettre dans ses 4 formes',
      'Lire les voyelles courtes (harakat)',
      'Lire un mot voyellé lettre par lettre',
    ),
  },
  {
    id: 'arabe-presenter', branch: 'langues', label: 'Arabe · Se présenter', prereqs: ['arabe-alphabet'],
    objectives: o(
      'Saluer et prendre congé',
      'Dire son nom, son âge et d\'où l\'on vient',
      'Compter de 1 à 100',
      'Parler de sa famille en 3 phrases',
    ),
  },
  {
    id: 'arabe-quotidien', branch: 'langues', label: 'Arabe · Phrases du quotidien', prereqs: ['arabe-presenter'],
    objectives: o(
      'Commander à manger et demander un prix',
      'Demander et comprendre un chemin',
      'Parler de ses journées au présent',
      'Raconter un événement au passé',
    ),
  },
  {
    id: 'arabe-texte', branch: 'langues', label: 'Arabe · Lire un texte court', prereqs: ['arabe-quotidien'],
    objectives: o(
      'Lire un texte non voyellé de 5 lignes',
      'Comprendre l\'idée principale d\'un court article',
      'Écrire un paragraphe sur soi',
    ),
  },
];

const BY_ID = new Map(NODES.map((n) => [n.id, n]));

export function getNode(id) {
  return BY_ID.get(id) ?? null;
}

/** Anciens nœuds Maths (avant la synchro Ligne Maîtrise) → nouveau nœud, pour la migration v5. */
export const RETIRED_MATHS = {
  arithmetique: 'fondations',
  algebre: 'fondations',
  fonctions: 'analyse',
  probas: 'probabilites',
  statistiques: 'probabilites',
  'algebre-lineaire': 'lineaire',
  'maths-ml': 'maths-ia',
};
