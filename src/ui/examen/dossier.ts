// Outils de saisie : dossier vide d'un nouvel examen et lecture des nombres tapés (virgule acceptée).
import type { ConfigClinique } from '../../config/types';
import type { DossierExamen, Mode } from '../../domain/alertes';
import type { Examen } from '../../traca/examen';

/**
 * Dossier d'un nouvel examen : rien n'est présupposé (antécédents « non renseignés », produit à choisir).
 * Seule la voie veineuse est préremplie : c'est la voie du protocole de perfusion AVC (§10).
 */
export function dossierVide(mode: Mode): DossierExamen {
  return {
    parcoursActualise: true,
    mode,
    maintenant: '',
    patient: { ageAns: null, poidsKg: null, tailleCm: null, sexe: null },
    poidsEstime: false,
    creatinine: { valeur: null, clairanceCockcroft: null, dateDosage: null, patientAigu: false, confirmeeMalgreInvraisemblance: false },
    voie: 'veineuse',
    antecedents: {
      reactionContraste: null, asthme: null, maladieCardiaqueSevere: null, autresAllergies: null, thyroide: null,
      insuffisanceCardiaque: null, pathologieRenaleHtaDiabete: null, insuffisanceRenaleAigue: null, dialyse: null,
      metformine: null, grossessePossible: null, anticoagulation: null, betabloquant: null, antecedentRenal: null, hta: null, diabete: null,
    },
    antecedentsInconnus: [],
    autresTraitements: '',
    dernierContraste: null,
    contrasteRecent: null,
    produitId: '',
    produitAutre: null,
    calibre: null,
    sitePonction: null,
    veinesFragiles: false,
    choix: null,
    injecte: null,
  };
}

/** Nombre tapé par l'utilisateur (« 74,5 » ou « 74.5 ») ; null si vide ou illisible. */
export function lireNombre(texte: string): number | null {
  const t = texte.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Affichage d'un nombre saisi, avec la virgule française. */
export const ecrireNombre = (n: number | null): string => (n === null ? '' : String(n).replace('.', ','));

export const UNITES_CREATININE: Record<string, string> = { umol_L: 'µmol/L', mg_L: 'mg/L', mg_dL: 'mg/dL' };

export const uniteCreatinine = (config: ConfigClinique) => UNITES_CREATININE[config.creatinine.uniteLaboratoire.valeur ?? ''] ?? '';

/** Étape de l'examen (1 à 5) d'après son statut. */
export function etapeDuStatut(e: Examen): 'saisie' | 'injection' | 'cloture' {
  if (e.statut === 'en_cours') return 'saisie';
  if (e.statut === 'prepare') return 'injection';
  return 'cloture';
}

export const libelleMode = (m: Mode, protocole?: string) => (m === 'urgence' ? (!protocole || protocole === 'perfusion' ? 'Urgence AVC' : 'Urgence') : 'Programmé');
