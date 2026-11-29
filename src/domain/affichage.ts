// Précisions d'affichage des calculs (nombre de décimales). Aucune valeur clinique.
// Seul fichier de src/ exempté du test « aucune valeur en dur », qui vérifie qu'il ne contient que ceci.
// La précision de l'eDFG, elle, est clinique (comparaison aux seuils) : elle est dans la configuration.

export const DECIMALES = {
  ageAns: 1,
  /** Le poids est aussi arrondi à cette précision avant le choix de la tranche de grille. */
  poidsKg: 1,
  tailleCm: 1,
  doseGI: 2,
  /** Le volume proposé est arrondi à cette précision : c'est la valeur affichée et comparée (écart). */
  volumeMl: 1,
  debitMlS: 1,
  dureeS: 1,
  creatinineMgDl: 3,
  coefficient: 3,
} as const;
