// Aides des tests de traçabilité : auteurs fictifs, dossier type, examen à une étape donnée.
import type { DossierExamen, Mode } from '../../src/domain/alertes';
import type { Auteur } from '../../src/traca/comptes';
import { type Examen, creerExamen, enregistrerInjection, validerPreparation } from '../../src/traca/examen';
import { config } from '../aides';

export const MANIP: Auteur = { id: 'm1', nom: 'Manip Test', role: 'manipulateur' };
export const RADIO: Auteur = { id: 'r1', nom: 'Radio Test', role: 'radiologue' };
export const REFERENT: Auteur = { id: 'f1', nom: 'Référent Test', role: 'referent' };

export const T0 = '2026-11-11T10:00:00Z';
/** T0 + n minutes. */
export const apres = (min: number) => new Date(new Date(T0).getTime() + min * 60_000).toISOString();

/** Adulte de 60 ans, 70 kg, créatinine récente et normale, rien de particulier. */
export function dossier(mode: Mode, modif: (d: DossierExamen) => void = () => {}): DossierExamen {
  const d: DossierExamen = {
    mode,
    maintenant: T0,
    patient: { ageAns: 60, poidsKg: 70, tailleCm: null, sexe: 'M' },
    creatinine: { valeur: 90, dateDosage: '2026-11-10', patientAigu: false, confirmeeMalgreInvraisemblance: false },
    voie: 'veineuse',
    antecedents: {
      reactionContraste: false, asthme: false, maladieCardiaqueSevere: false, autresAllergies: false, thyroide: false,
      insuffisanceCardiaque: false, pathologieRenaleHtaDiabete: false, insuffisanceRenaleAigue: false, dialyse: false,
      metformine: false, grossessePossible: false, anticoagulation: true,
    },
    dernierContraste: null,
    produitId: 'p370',
    calibre: '18G',
    sitePonction: 'pli_du_coude',
    veinesFragiles: false,
    choix: null,
    injecte: null,
  };
  modif(d);
  return d;
}

let n = 0;
export function nouvelExamen(mode: Mode, modif?: (d: DossierExamen) => void, numero = `EX-${++n}`): Examen {
  return creerExamen({ id: `id-${numero}`, numeroExamen: numero, dossier: dossier(mode, modif) }, MANIP, T0, config);
}

/** Examen sans particularité, préparé avec la proposition puis injecté comme prévu. */
export function examenInjecte(mode: Mode, modif?: (d: DossierExamen) => void, volumeInjecte?: number): Examen {
  const e = validerPreparation(nouvelExamen(mode, modif), null, MANIP, apres(1), config);
  return enregistrerInjection(e, {
    heure: apres(2), volumeMl: volumeInjecte ?? e.preparation!.volumeMl, debitMlS: e.preparation!.debitMlS, lot: 'LOT-A1', peremption: '2027-06-30',
  }, MANIP, apres(3), config);
}
