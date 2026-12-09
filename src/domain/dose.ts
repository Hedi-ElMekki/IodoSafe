// Dose proposée. La grandeur de référence est l'iode (choix phase 1, Q11) : la dose se calcule en gI,
// puis se convertit en volume selon le produit choisi (volume = dose d'iode ÷ concentration, §7.3).
// Fonctions pures : toutes les valeurs cliniques viennent de la configuration.

import type { ConfigClinique, Produit, ProtocoleExamen, TrancheGrille } from '../config/types';
import { DECIMALES as D } from './affichage';
import { categorie } from './egfr';
import { MG_PAR_G, arrondi, arrondiInferieur, comparer, estPositif, estPositifOuNul, fr, position } from './nombres';
import type { Categorie, Position } from './types';

/** Volume (mL) d'un produit pour une dose d'iode (gI). */
export function volumeMl(doseGI: number, concentrationMgIParMl: number): number {
  return (doseGI * MG_PAR_G) / concentrationMgIParMl;
}

/** Dose d'iode (gI) contenue dans un volume (mL) de produit. */
export function doseGI(volume: number, concentrationMgIParMl: number): number {
  return (volume * concentrationMgIParMl) / MG_PAR_G;
}

/**
 * Indice de la tranche de la grille adulte pour un poids. Les tranches sont triées : on prend la
 * première dont la borne haute n'est pas dépassée (≤ si borne incluse, < sinon) ; la dernière est ouverte.
 */
export function trancheAdulte(poidsKg: number, grille: TrancheGrille[]): number {
  const i = grille.findIndex((t) => {
    if (t.jusquaKg === null) return true;
    const c = comparer(poidsKg, t.jusquaKg);
    return t.borneIncluse ? c <= 0 : c < 0;
  });
  return i === -1 ? grille.length - 1 : i;
}

export function trouverProduit(produitId: string, config: ConfigClinique): Produit | null {
  return config.produits.valeur!.find((p) => p.id === produitId) ?? null;
}

export interface DetailPediatrique {
  /** Dose au poids avant plafond (gI). */
  doseAuPoidsGI: number;
  /** true si la dose au poids dépasse le plafond et a été ramenée au plafond. */
  plafonne: boolean;
  /** Plafond absent de la configuration : aucun plafond appliqué (choix phase 1, Q12 : alerte). */
  plafondNonConfigure: boolean;
  /**
   * Dose configurée exprimée en mL/kg avec le produit choisi (avant plafond), et sa position dans la
   * fourchette publiée (§7.3). C'est la dose du service qui est comparée à la littérature, pas le
   * volume d'un enfant plafonné.
   */
  mlParKg: number;
  positionMlParKg: Position;
}

export type RaisonDoseNonCalculee =
  | 'age_absent'
  | 'age_invalide'
  | 'poids_absent'
  | 'poids_invalide'
  | 'produit_inconnu'
  | 'protocole_incomplet'
  | 'dose_pediatrique_non_configuree';

export type PropositionDose =
  | {
      calculee: true;
      categorie: Categorie;
      produit: Produit;
      /** Poids utilisé, arrondi à la précision affichée (le classement suit ce que voit le manipulateur). */
      poidsKg: number;
      /** Dose d'iode calculée (gI). */
      doseGI: number;
      /**
       * Volume proposé, arrondi à la précision affichée : c'est lui que le manipulateur lit et programme.
       * La dose correspondante (doseProposeeGI) sert de référence pour l'écart : injecter exactement le
       * volume affiché ne crée donc pas d'écart.
       */
      volumeMl: number;
      doseProposeeGI: number;
      /** Adulte : indice de la tranche de grille utilisée. */
      tranche: number | null;
      /** Adulte : position du volume dans la fourchette du protocole (borne haute = plafond adulte). */
      positionVolume: Position | null;
      pediatrie: DetailPediatrique | null;
      detail: string[];
    }
  | { calculee: false; categorie: Categorie | null; raison: RaisonDoseNonCalculee };

/** Propose une dose d'iode et le volume correspondant pour le produit choisi. */
export function proposerDose(
  e: { ageAns: number | null; poidsKg: number | null; produitId: string; produitAutre?: Produit | null; sansPropositionPediatrique?: boolean; protocole?: ProtocoleExamen },
  config: ConfigClinique,
): PropositionDose {
  if (e.ageAns === null) return { calculee: false, categorie: null, raison: 'age_absent' };
  if (!estPositifOuNul(e.ageAns)) return { calculee: false, categorie: null, raison: 'age_invalide' };
  const cat = categorie(e.ageAns, config);
  if (cat === 'enfant' && e.sansPropositionPediatrique) return { calculee: false, categorie: cat, raison: 'dose_pediatrique_non_configuree' };
  if (e.poidsKg === null) return { calculee: false, categorie: cat, raison: 'poids_absent' };
  if (!estPositif(e.poidsKg) || !estPositif(arrondi(e.poidsKg, D.poidsKg))) {
    return { calculee: false, categorie: cat, raison: 'poids_invalide' };
  }
  const produit = e.produitAutre && e.produitId === e.produitAutre.id && e.produitAutre.nom.trim() && estPositif(e.produitAutre.concentrationMgIParMl)
    ? e.produitAutre : trouverProduit(e.produitId, config);
  if (!produit) return { calculee: false, categorie: cat, raison: 'produit_inconnu' };

  const poids = arrondi(e.poidsKg, D.poidsKg);
  const conc = produit.concentrationMgIParMl;
  if (e.protocole) {
    const volume = e.protocole.volumeMl?.min ?? (e.protocole.volumeMlParKg !== null ? e.protocole.volumeMlParKg * poids : null);
    if (volume === null || !estPositif(volume)) return { calculee: false, categorie: cat, raison: 'protocole_incomplet' };
    const volumeArrondi = arrondi(volume, D.volumeMl);
    const dose = doseGI(volumeArrondi, conc);
    return { calculee: true, categorie: cat, produit, poidsKg: poids, doseGI: dose, volumeMl: volumeArrondi,
      doseProposeeGI: dose, tranche: null, positionVolume: e.protocole.volumeMl ? position(volumeArrondi, e.protocole.volumeMl) : null,
      pediatrie: null, detail: [`${e.protocole.nom} : ${fr(volumeArrondi, D.volumeMl)} mL (protocole à valider)`, `Dose d’iode : ${fr(dose, D.doseGI)} gI`] };
  }
  const detail: string[] = [];
  let dose: number;
  let tranche: number | null = null;
  let pediatrie: DetailPediatrique | null = null;

  if (cat === 'adulte') {
    const grille = config.dose.grilleAdulte.valeur!;
    tranche = trancheAdulte(poids, grille);
    dose = grille[tranche].doseGI;
    detail.push(`Adulte, ${fr(poids, D.poidsKg)} kg : tranche ${tranche + 1} de la grille → ${fr(dose, D.doseGI)} gI`);
  } else {
    const mgIParKg = config.dose.pediatrieMgIParKg.valeur;
    if (mgIParKg === null) return { calculee: false, categorie: cat, raison: 'dose_pediatrique_non_configuree' };
    const doseAuPoids = (poids * mgIParKg) / MG_PAR_G;
    if (!estPositif(doseAuPoids)) return { calculee: false, categorie: cat, raison: 'poids_invalide' };
    const plafond = config.dose.plafondPediatriqueGI.valeur;
    const plafonne = plafond !== null && comparer(doseAuPoids, plafond) > 0;
    dose = plafonne ? plafond! : doseAuPoids;
    const mlParKg = mgIParKg / conc;
    detail.push(`Enfant : ${fr(poids, D.poidsKg)} kg × ${mgIParKg} mgI/kg = ${fr(doseAuPoids, D.doseGI)} gI`);
    if (plafonne) detail.push(`Plafond pédiatrique appliqué : ${fr(plafond!, D.doseGI)} gI`);
    if (plafond === null) detail.push('Plafond pédiatrique non configuré : aucun plafond appliqué');
    pediatrie = {
      doseAuPoidsGI: doseAuPoids,
      plafonne,
      plafondNonConfigure: plafond === null,
      mlParKg,
      positionMlParKg: position(mlParKg, config.dose.pediatrieFourchetteMlParKg.valeur!),
    };
  }

  // Le volume est arrondi à la précision affichée ; chez l'enfant, si l'arrondi ferait dépasser le
  // plafond (ex. 14,8 gI à 350 = 42,29 → 42,3 mL = 14,805 gI), on arrondit vers le bas (42,2 mL).
  const plafondEnfant = cat === 'enfant' ? config.dose.plafondPediatriqueGI.valeur : null;
  let volume = arrondi(volumeMl(dose, conc), D.volumeMl);
  if (plafondEnfant !== null && comparer(doseGI(volume, conc), plafondEnfant) > 0) {
    volume = arrondiInferieur(volumeMl(dose, conc), D.volumeMl);
  }
  detail.push(`Volume = ${fr(dose, D.doseGI)} gI ÷ ${conc} mgI/mL = ${fr(volume, D.volumeMl)} mL (${produit.nom})`);
  return {
    calculee: true,
    categorie: cat,
    produit,
    poidsKg: poids,
    doseGI: dose,
    volumeMl: volume,
    doseProposeeGI: doseGI(volume, conc),
    tranche,
    positionVolume: cat === 'adulte' ? position(volume, config.protocoleAvc.volumeMl.valeur!) : null,
    pediatrie,
    detail,
  };
}
