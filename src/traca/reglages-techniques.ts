// Réglages techniques de sécurité et de stockage. Aucune valeur clinique : ce sont des choix
// informatiques (protection du PIN, verrouillage de session). Ce fichier est exempté du test
// « aucune valeur en dur » parce que ses nombres peuvent coïncider avec une valeur clinique
// (ex. 5 essais = 5 mL/s) ; le test vérifie qu'il ne contient que cet objet.

export const REGLAGES_TECHNIQUES = {
  /**
   * PBKDF2-SHA256 : nombre d'itérations pour dériver l'empreinte du PIN. Il ralentit une attaque
   * mais un PIN de 4 à 6 chiffres (au plus un million de combinaisons) ne résiste pas à quelqu'un
   * qui copie la base : voir README, « Limites ».
   */
  iterationsPbkdf2: 100_000,
  /** Taille du sel aléatoire propre à chaque compte (octets). */
  octetsSel: 16,
  /** Longueur de l'empreinte dérivée (bits). */
  bitsEmpreinte: 256,
  /** Essais de PIN ratés avant une attente obligatoire (sur ce compte seulement). */
  essaisAvantAttente: 5,
  /** Durée de l'attente après trop d'essais ratés (secondes). */
  attenteApresEchecsS: 30,
  /** Déconnexion automatique après cette durée sans action (minutes) : tablette partagée. */
  inactiviteMaxMin: 15,
} as const;
