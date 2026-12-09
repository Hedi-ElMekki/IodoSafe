import type { ConfigClinique, Parametre, Fourchette } from './types';

/** Paramètres du service modifiables sans changer les formules publiées ni les règles de décision. */
export const REGLES_CLINIQUES = [
  { chemin: 'patient.poidsValideKg', libelle: 'Plage de poids', genre: 'fourchette' },
  { chemin: 'catheter.debitMaxVeinesFragilesMlS', libelle: 'Débit maximal pour veines fragiles', genre: 'nombre' },
  { chemin: 'catheter.debitMaxMlSParCalibre', libelle: 'Débit maximal par calibre de cathéter', genre: 'table' },
  { chemin: 'renal.seuilVeineuxOuSecondPassage', libelle: 'Seuil rénal veineux ou artériel de second passage', genre: 'nombre' },
  { chemin: 'renal.seuilArterielPremierPassage', libelle: 'Seuil rénal artériel de premier passage', genre: 'nombre' },
  { chemin: 'renal.seuilAdapterHydratation', libelle: 'Seuil d’adaptation de l’hydratation', genre: 'nombre' },
  { chemin: 'renal.hydratationMlParKg', libelle: 'Hydratation par kilogramme', genre: 'fourchette' },
  { chemin: 'creatinine.plageVraisemblableMgDl', libelle: 'Plage de vraisemblance de la créatinine', genre: 'fourchette' },
  { chemin: 'creatinine.validitePatientStableMois', libelle: 'Validité de la créatinine chez un patient stable', genre: 'nombre' },
  { chemin: 'creatinine.validitePatientAiguJours', libelle: 'Validité de la créatinine chez un patient aigu ou hospitalisé', genre: 'nombre' },
  { chemin: 'metformine.dureeArretHeures', libelle: 'Durée d’arrêt de la metformine', genre: 'nombre' },
  { chemin: 'delaiEntreInjections.normalHeures', libelle: 'Délai entre injections sans risque rénal', genre: 'nombre' },
  { chemin: 'delaiEntreInjections.risqueRenalHeures', libelle: 'Délai entre injections avec risque rénal', genre: 'nombre' },
  { chemin: 'dose.toleranceEcartPct', libelle: 'Tolérance d’écart de dose', genre: 'nombre' },
] as const;

export type ParametreClinique = Parametre<number | Fourchette | Record<string, number | null>>;

export function lireRegle(config: ConfigClinique, chemin: string): ParametreClinique {
  const [section, cle] = chemin.split('.');
  return (config as unknown as Record<string, Record<string, ParametreClinique>>)[section][cle];
}

export function ecrireRegle(config: ConfigClinique, chemin: string, parametre: ParametreClinique): void {
  if (!REGLES_CLINIQUES.some((r) => r.chemin === chemin)) throw new Error('Paramètre clinique non modifiable.');
  const [section, cle] = chemin.split('.');
  (config as unknown as Record<string, Record<string, ParametreClinique>>)[section][cle] = parametre;
}
