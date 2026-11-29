// Débit de filtration glomérulaire estimé (eDFG), en mL/min/1,73 m².
// Adulte : CKD-EPI 2009 ou 2021 (choix dans la configuration). Enfant : Schwartz révisée.
// Fonctions pures : toutes les constantes viennent de la configuration.

import type { CoefficientsCkdEpi, ConfigClinique, UniteCreatinine } from '../config/types';
import { DECIMALES as D } from './affichage';
import { LIBELLES_UNITE, type Vraisemblance, creatinineEnMgDl, vraisemblanceCreatinine } from './creatinine';
import { arrondi, estPositif, estPositifOuNul, fr, frFixe } from './nombres';
import type { Categorie, Sexe } from './types';

/** Adulte si l'âge atteint le seuil configuré (choix phase 1, Q20 : même seuil pour la dose et la formule). */
export function categorie(ageAns: number, config: ConfigClinique): Categorie {
  return ageAns >= config.patient.ageAdulteAns.valeur! ? 'adulte' : 'enfant';
}

/**
 * CKD-EPI créatinine, forme publiée :
 * constante × min(Scr/κ, 1)^α × max(Scr/κ, 1)^exposantMax × baseAge^âge × (facteur si femme).
 */
export function ckdEpi(scrMgDl: number, ageAns: number, sexe: Sexe, k: CoefficientsCkdEpi): number {
  const femme = sexe === 'F';
  const ratio = scrMgDl / (femme ? k.kappaFemme : k.kappaHomme);
  return (
    k.constante *
    Math.min(ratio, 1) ** (femme ? k.alphaFemme : k.alphaHomme) *
    Math.max(ratio, 1) ** k.exposantMax *
    k.baseAge ** ageAns *
    (femme ? k.facteurFemme : 1)
  );
}

/** Schwartz révisée (2009) : constante × taille (cm) ÷ créatinine (mg/dL). */
export function schwartz(tailleCm: number, scrMgDl: number, constante: number): number {
  return (constante * tailleCm) / scrMgDl;
}

/**
 * Arrondi d'affichage. Choix phase 1 (Q23) : l'eDFG est comparé aux seuils sur cette valeur affichée,
 * pour que l'écran et l'alerte disent toujours la même chose.
 */
export const arrondiAffichage = arrondi;

/** « À risque » si l'eDFG affiché est sous le seuil (strictement, sauf si le seuil est déclaré inclus). */
export function sousLeSeuil(dfgAffiche: number, seuil: number, config: ConfigClinique): boolean {
  return config.renal.seuilInclus.valeur ? dfgAffiche <= seuil : dfgAffiche < seuil;
}

export interface EntreeDfg {
  ageAns: number | null;
  sexe: Sexe | null;
  tailleCm: number | null;
  /** Créatinine dans l'unité du laboratoire (configuration). */
  creatinine: number | null;
}

export type RaisonDfgNonCalcule =
  | 'age_absent'
  | 'age_invalide'
  | 'creatinine_absente'
  | 'creatinine_invalide'
  | 'taille_absente'
  | 'taille_invalide'
  | 'sexe_absent';

export type ResultatDfg =
  | {
      calcule: true;
      /** Valeur exacte, pour la trace. */
      valeur: number;
      /** Valeur affichée et comparée aux seuils. */
      valeurAffichee: number;
      /** Texte affiché, à décimales fixes (« 30,0 »). */
      texte: string;
      formule: string;
      creatinineMgDl: number;
      /** Résultat du contrôle de vraisemblance de la créatinine (Q19), à utiliser par les alertes. */
      vraisemblance: Vraisemblance;
      /** Schwartz utilisée hors de l'âge de sa population de validation (choix phase 1, Q20 et Q21). */
      horsAgeDeValidation: boolean;
      /** Étapes lisibles du calcul. */
      detail: string[];
    }
  | { calcule: false; raison: RaisonDfgNonCalcule; formule: string | null };

/** Calcule l'eDFG avec la formule adaptée à l'âge. Ne devine jamais une donnée manquante ou invalide. */
export function calculerDfg(e: EntreeDfg, config: ConfigClinique): ResultatDfg {
  if (e.ageAns === null) return { calcule: false, raison: 'age_absent', formule: null };
  if (!estPositifOuNul(e.ageAns)) return { calcule: false, raison: 'age_invalide', formule: null };

  const cfg = config.egfr;
  const unite: UniteCreatinine = config.creatinine.uniteLaboratoire.valeur!;
  const enfant = categorie(e.ageAns, config) === 'enfant';
  const coeffs = (cfg.formuleAdulte.valeur === '2021' ? cfg.ckdEpi2021 : cfg.ckdEpi2009).valeur!;
  const formule = enfant ? 'Schwartz révisée' : coeffs.libelle;

  if (e.creatinine === null) return { calcule: false, raison: 'creatinine_absente', formule };
  if (!estPositif(e.creatinine)) return { calcule: false, raison: 'creatinine_invalide', formule };
  const scr = creatinineEnMgDl(e.creatinine, unite, config);
  const decimales = cfg.decimalesAffichage.valeur!;
  const detail = [`Créatinine : ${fr(e.creatinine, D.creatinineMgDl)} ${LIBELLES_UNITE[unite]} = ${fr(scr, D.creatinineMgDl)} mg/dL`];

  let valeur: number;
  let horsAgeDeValidation = false;
  if (enfant) {
    // Choix phase 1 (Q21) : pas d'eDFG sans taille ; on n'estime pas la taille à partir de l'âge.
    if (e.tailleCm === null) return { calcule: false, raison: 'taille_absente', formule };
    if (!estPositif(e.tailleCm)) return { calcule: false, raison: 'taille_invalide', formule };
    const constante = cfg.schwartzConstante.valeur!;
    valeur = schwartz(e.tailleCm, scr, constante);
    const age = cfg.schwartzAgeValideAns.valeur!;
    // Validée si min ≤ âge < max (note de la configuration).
    horsAgeDeValidation = e.ageAns < age.min || e.ageAns >= age.max;
    detail.push(`${formule} : ${fr(constante, D.coefficient)} × ${fr(e.tailleCm, D.tailleCm)} cm ÷ créatinine (mg/dL)`);
  } else {
    if (e.sexe === null) return { calcule: false, raison: 'sexe_absent', formule };
    valeur = ckdEpi(scr, e.ageAns, e.sexe, coeffs);
    detail.push(`${formule} : ${e.sexe === 'F' ? 'femme' : 'homme'}, ${fr(e.ageAns, D.ageAns)} ans`);
  }
  // Résultat non fini (créatinine ou taille absurdes) : on refuse plutôt que d'afficher « ∞ ».
  if (!Number.isFinite(valeur)) return { calcule: false, raison: enfant ? 'taille_invalide' : 'creatinine_invalide', formule };
  detail.push(`eDFG = ${frFixe(valeur, decimales)} mL/min/1,73 m²`);

  return {
    calcule: true,
    valeur,
    valeurAffichee: arrondi(valeur, decimales),
    texte: frFixe(valeur, decimales),
    formule,
    creatinineMgDl: scr,
    vraisemblance: vraisemblanceCreatinine(scr, config),
    horsAgeDeValidation,
    detail,
  };
}
