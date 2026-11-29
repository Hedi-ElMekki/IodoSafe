// Débit, durée du bolus, rinçage et délai d'acquisition (§7.2, §7.3 étape 5, §10.2).
// Choix phase 1 : la table des débits par cathéter et le débit « veines fragiles » sont vides tant que
// le service ne les a pas renseignés (Q15, Q26) ; on signale alors l'absence, sans inventer de valeur.

import type { ConfigClinique } from '../config/types';
import { DECIMALES as D } from './affichage';
import { comparer, estPositif, fr, position } from './nombres';
import type { Position } from './types';

export interface PropositionInjection {
  debitMlS: number;
  /** Ce qui a fixé le débit : la valeur proposée du protocole, le cathéter, ou les veines fragiles. */
  limitePar: 'protocole' | 'catheter' | 'veines_fragiles';
  /** Calibre non choisi, inconnu de la table, ou débit maximal non renseigné pour ce calibre. */
  capaciteCatheterInconnue: boolean;
  /** Veines fragiles signalées mais aucun débit réduit configuré : consigne seule. */
  debitReduitNonConfigure: boolean;
  /** Position du débit retenu dans la fourchette du protocole. */
  positionDebit: Position;
  dureeBolusS: number;
  serumMl: number;
  dureeSerumS: number;
  delaiAcquisitionS: number;
  detail: string[];
}

/** Durée du bolus (s) = volume (mL) ÷ débit (mL/s). */
export function dureeBolusS(volume: number, debitMlS: number): number {
  return volume / debitMlS;
}

/** Propose débit, rinçage et délai pour un volume de contraste donné. */
export function proposerInjection(
  e: { volumeMl: number; calibre: string | null; veinesFragiles: boolean },
  config: ConfigClinique,
): PropositionInjection | null {
  // Volume invalide (absent, nul, négatif) : pas de proposition, plutôt qu'une durée absurde.
  if (!estPositif(e.volumeMl)) return null;
  const pr = config.protocoleAvc;
  const detail: string[] = [];
  let debit = pr.debitProposeMlS.valeur!;
  let limitePar: PropositionInjection['limitePar'] = 'protocole';
  detail.push(`Débit proposé par le protocole : ${fr(debit, D.debitMlS)} mL/s`);

  const table = config.catheter.debitMaxMlSParCalibre.valeur!;
  const maxCatheter = e.calibre !== null && Object.hasOwn(table, e.calibre) ? table[e.calibre] : null;
  if (maxCatheter !== null) {
    detail.push(`Débit maximal du cathéter ${e.calibre} : ${fr(maxCatheter, D.debitMlS)} mL/s`);
    if (comparer(maxCatheter, debit) < 0) {
      debit = maxCatheter;
      limitePar = 'catheter';
    }
  } else {
    detail.push('Capacité du cathéter non renseignée : vérifier la notice');
  }

  const maxFragiles = config.catheter.debitMaxVeinesFragilesMlS.valeur;
  if (e.veinesFragiles) {
    if (maxFragiles === null) {
      detail.push('Veines fragiles : envisager un débit réduit (aucune valeur configurée)');
    } else if (comparer(maxFragiles, debit) < 0) {
      debit = maxFragiles;
      limitePar = 'veines_fragiles';
      detail.push(`Veines fragiles : débit réduit à ${fr(debit, D.debitMlS)} mL/s`);
    }
  }

  const duree = dureeBolusS(e.volumeMl, debit);
  const serum = pr.serumProposeMl.valeur!;
  detail.push(`Durée du bolus = ${fr(e.volumeMl, D.volumeMl)} mL ÷ ${fr(debit, D.debitMlS)} mL/s = ${fr(duree, D.dureeS)} s`);
  // §7.2 : le sérum de rinçage est injecté au même débit que le contraste.
  detail.push(`Rinçage : ${serum} mL au même débit (${fr(serum / debit, D.dureeS)} s)`);

  return {
    debitMlS: debit,
    limitePar,
    capaciteCatheterInconnue: maxCatheter === null,
    debitReduitNonConfigure: e.veinesFragiles && maxFragiles === null,
    positionDebit: position(debit, pr.debitMlS.valeur!),
    dureeBolusS: duree,
    serumMl: serum,
    dureeSerumS: serum / debit,
    delaiAcquisitionS: pr.delaiProposeS.valeur!,
    detail,
  };
}
