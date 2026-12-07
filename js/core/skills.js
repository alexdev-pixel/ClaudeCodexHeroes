// Catalogue de l'Arbre des Savoirs — SPEC.md §8.3. Données uniquement (à affiner avec l'utilisateur).
// ⚠️ Ne jamais changer l'id d'un nœud ou d'un objectif existant : la progression y est rattachée.

export const BRANCHES = [
  { id: 'maths', label: 'Maths', icon: '📐' },
  { id: 'code', label: 'Code', icon: '💻' },
  { id: 'ia', label: 'IA', icon: '🔮' },
  { id: 'langues', label: 'Langues', icon: '🗺️' },
];

const o = (...labels) => labels.map((label, i) => ({ id: `o${i + 1}`, label }));

export const NODES = [
  // ---------- Maths ----------
  {
    id: 'arithmetique', branch: 'maths', label: 'Arithmétique', prereqs: [],
    objectives: o(
      'Calculer avec fractions et puissances sans calculatrice',
      'Décomposer un nombre en facteurs premiers',
      'Calculer PGCD et PPCM',
      'Manipuler pourcentages et proportions',
    ),
  },
  {
    id: 'algebre', branch: 'maths', label: 'Algèbre', prereqs: ['arithmetique'],
    objectives: o(
      'Développer et factoriser (identités remarquables)',
      'Résoudre une équation du 1er degré',
      'Résoudre une équation du 2nd degré (discriminant)',
      'Résoudre un système de 2 équations à 2 inconnues',
    ),
  },
  {
    id: 'fonctions', branch: 'maths', label: 'Fonctions', prereqs: ['algebre'],
    objectives: o(
      'Lire et tracer une fonction affine et une parabole',
      'Calculer une dérivée simple',
      'Dresser un tableau de variations',
      'Connaître exp et ln et leurs propriétés',
    ),
  },
  {
    id: 'probas', branch: 'maths', label: 'Probabilités', prereqs: ['fonctions'],
    objectives: o(
      'Dénombrer avec permutations et combinaisons',
      'Calculer une probabilité conditionnelle',
      'Utiliser la formule des probabilités totales et Bayes',
      'Calculer espérance et variance d\'une variable aléatoire',
      'Reconnaître une loi binomiale et une loi normale',
    ),
  },
  {
    id: 'statistiques', branch: 'maths', label: 'Statistiques', prereqs: ['probas'],
    objectives: o(
      'Calculer moyenne, médiane, écart-type',
      'Lire un histogramme et une boîte à moustaches',
      'Calculer une corrélation et une régression linéaire',
      'Construire un intervalle de confiance',
      'Expliquer un test d\'hypothèse et la p-value',
    ),
  },
  {
    id: 'algebre-lineaire', branch: 'maths', label: 'Algèbre linéaire', prereqs: ['statistiques'],
    objectives: o(
      'Calculer avec vecteurs (somme, produit scalaire, norme)',
      'Multiplier deux matrices',
      'Résoudre un système avec le pivot de Gauss',
      'Calculer déterminant et inverse d\'une matrice 2×2 / 3×3',
      'Expliquer valeurs et vecteurs propres',
    ),
  },
  {
    id: 'maths-ml', branch: 'maths', label: 'Maths du ML', prereqs: ['algebre-lineaire'],
    objectives: o(
      'Calculer un gradient (dérivées partielles)',
      'Dérouler une descente de gradient à la main',
      'Expliquer une fonction de coût (MSE, entropie croisée)',
      'Appliquer la règle de dérivation en chaîne',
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
    id: 'ml', branch: 'ia', label: 'Machine Learning', prereqs: ['python', 'statistiques'],
    objectives: o(
      'Séparer jeu d\'entraînement et jeu de test',
      'Entraîner une régression avec scikit-learn',
      'Entraîner un classifieur et lire sa matrice de confusion',
      'Expliquer sur-apprentissage et validation croisée',
      'Mener un projet ML de bout en bout',
    ),
  },
  {
    id: 'deep-learning', branch: 'ia', label: 'Deep Learning', prereqs: ['ml', 'maths-ml'],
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
