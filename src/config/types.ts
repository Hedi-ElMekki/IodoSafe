// Types de la configuration clinique du service.
// Règle du projet : toute valeur clinique vit dans la configuration, jamais dans le code de calcul.
// Chaque valeur est un « Parametre » qui porte sa source et son statut, pour qu'on sache toujours
// d'où elle vient et si elle peut être utilisée.

/**
 * - source    : valeur reprise du document de référence, d'une publication ou d'un choix validé en
 *               phase 1 (champ origine).
 * - demo      : valeur de démonstration pour tester l'application, ne pas utiliser sur patient.
 * - a_valider : valeur à fournir ou à confirmer par le service ; elle peut être vide (null).
 */
export type Statut = 'source' | 'demo' | 'a_valider';

export interface Parametre<T> {
  /** null = non renseigné : l'application alerte au lieu de deviner. */
  valeur: T | null;
  unite: string;
  statut: Statut;
  /** D'où vient la valeur : section du document, publication, ou choix de la phase 1. */
  origine: string;
  note?: string;
}

/** Coefficients d'une version de CKD-EPI créatinine (forme publiée, sans coefficient ethnique). */
export interface CoefficientsCkdEpi {
  libelle: string;
  constante: number;
  kappaFemme: number;
  kappaHomme: number;
  alphaFemme: number;
  alphaHomme: number;
  /** Exposant appliqué à max(Scr/κ, 1). */
  exposantMax: number;
  /** Base élevée à la puissance de l'âge. */
  baseAge: number;
  facteurFemme: number;
}

/**
 * Tranche de la grille adulte. Les tranches sont triées par poids croissant ; la borne basse d'une
 * tranche est la borne haute de la précédente (exclue si celle-ci était incluse, et inversement).
 */
export interface TrancheGrille {
  /** Borne haute en kg ; null pour la dernière tranche (sans limite). */
  jusquaKg: number | null;
  /** true : poids ≤ jusquaKg ; false : poids < jusquaKg. */
  borneIncluse: boolean;
  doseGI: number;
}

export interface Produit {
  id: string;
  nom: string;
  concentrationMgIParMl: number;
}

export interface Fourchette {
  min: number;
  max: number;
}

export interface ProtocoleExamen {
  id: string;
  nom: string;
  statut: 'a_valider';
  volumeMl: Fourchette | null;
  volumeMlParKg: number | null;
  concentrationMinMgIMl: number;
  concentrationSupposee?: boolean;
  debitMlS: Fourchette | null;
  debitProposeMlS: number | null;
}

export type FormuleCkdEpi = '2009' | '2021';
export type UniteCreatinine = 'umol_L' | 'mg_L' | 'mg_dL';

export interface ConfigClinique {
  /** Absent des configurations historiques, qui restent inchangées. */
  protocolesExamens?: Parametre<ProtocoleExamen[]>;
  meta: {
    /** Version de la configuration (x.y.z), imprimée sur chaque fiche d'injection. */
    version: string;
    date: string;
    auteur: string;
    commentaire: string;
  };

  patient: {
    /** Âge à partir duquel le patient est traité comme adulte (dose et formule). */
    ageAdulteAns: Parametre<number>;
    /** Plage de poids plausible ; hors plage → alerte « Vérification ». */
    poidsValideKg: Parametre<Fourchette>;
  };

  produits: Parametre<Produit[]>;

  dose: {
    grilleAdulte: Parametre<TrancheGrille[]>;
    pediatrieMgIParKg: Parametre<number>;
    /** Fourchette publiée en mL/kg : information si la dose pédiatrique (au produit choisi) en sort. */
    pediatrieFourchetteMlParKg: Parametre<Fourchette>;
    plafondPediatriqueGI: Parametre<number>;
    /** Tolérance d'écart (en % de la dose d'iode) au-delà de laquelle le radiologue valide. */
    toleranceEcartPct: Parametre<number>;
    /** Réduction proposée pour un patient à risque rénal (consigne « dose minimale »). */
    reductionRisqueRenalPct: Parametre<number>;
  };

  protocoleAvc: {
    concentrationMgIParMl: Parametre<Fourchette>;
    volumeMl: Parametre<Fourchette>;
    debitMlS: Parametre<Fourchette>;
    debitProposeMlS: Parametre<number>;
    serumMl: Parametre<Fourchette>;
    serumProposeMl: Parametre<number>;
    delaiAcquisitionS: Parametre<Fourchette>;
    delaiProposeS: Parametre<number>;
    dureeAcquisitionS: Parametre<Fourchette>;
    tensionKv: Parametre<number>;
  };

  catheter: {
    /** Débit maximal par calibre ; null tant que le service ne l'a pas renseigné (notice). */
    debitMaxMlSParCalibre: Parametre<Record<string, number | null>>;
    /** Débit maximal conseillé en cas de veines fragiles (consigne « débit réduit »). */
    debitMaxVeinesFragilesMlS: Parametre<number>;
  };

  egfr: {
    formuleAdulte: Parametre<FormuleCkdEpi>;
    ckdEpi2009: Parametre<CoefficientsCkdEpi>;
    ckdEpi2021: Parametre<CoefficientsCkdEpi>;
    schwartzConstante: Parametre<number>;
    schwartzAgeValideAns: Parametre<Fourchette>;
    /** Nombre de décimales affichées ; la comparaison aux seuils se fait sur la valeur affichée. */
    decimalesAffichage: Parametre<number>;
  };

  creatinine: {
    /** Absent des versions historiques ; aucun seuil tant que le service ne l'a pas fixé. */
    seuilEstimeAlerteUmolL?: Parametre<number>;
    uniteLaboratoire: Parametre<UniteCreatinine>;
    umolLParMgDl: Parametre<number>;
    mgLParMgDl: Parametre<number>;
    /** Plage attendue, toujours en mg/dL ; hors plage → demande de confirmation. */
    plageVraisemblableMgDl: Parametre<Fourchette>;
    validitePatientStableMois: Parametre<number>;
    validitePatientAiguJours: Parametre<number>;
  };

  renal: {
    seuilVeineuxOuSecondPassage: Parametre<number>;
    seuilArterielPremierPassage: Parametre<number>;
    /** false : « à risque » si eDFG < seuil ; true : si eDFG ≤ seuil. */
    seuilInclus: Parametre<boolean>;
    hydratationMlParKg: Parametre<Fourchette>;
    seuilAdapterHydratation: Parametre<number>;
  };

  metformine: {
    dureeArretHeures: Parametre<number>;
  };

  delaiEntreInjections: {
    normalHeures: Parametre<number>;
    risqueRenalHeures: Parametre<number>;
  };

  application: {
    rappelSauvegardeJours: Parametre<number>;
    conservationJours: Parametre<number>;
  };
}
