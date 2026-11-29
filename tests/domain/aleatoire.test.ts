// Essai aléatoire reproductible (graine fixe) : en urgence, quelles que soient les données — même
// absurdes —, l'analyse ne bloque jamais l'examen, ne lève pas d'exception et n'affiche pas « NaN ».
import { describe, expect, it } from 'vitest';
import { type DossierExamen, analyser } from '../../src/domain/alertes';
import { avec, config } from '../aides';

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function generateur(graine: number) {
  let t = graine;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const hasard = generateur(20261111);
const parmi = <T,>(valeurs: T[]): T => valeurs[Math.floor(hasard() * valeurs.length)];
const nombre = () => parmi([null, 0, -3, Number.NaN, Number.POSITIVE_INFINITY, 1e300, 0.04, 2, 17.5, 45, 70, 90, 120, 230, 500]);
const ouiNon = () => parmi([true, false, null]);
const date = () => parmi([null, 'abc', '2026-02-30', '2025-01-01', '2026-11-01', '2026-11-11', '2026-12-25', '2026-11-11T09:00:00Z']);

function dossierAleatoire(): DossierExamen {
  return {
    mode: 'urgence',
    maintenant: '2026-11-11T10:00:00Z',
    patient: { ageAns: nombre(), poidsKg: nombre(), tailleCm: nombre(), sexe: parmi(['F', 'M', null]) },
    creatinine: { valeur: nombre(), dateDosage: date(), patientAigu: hasard() < 0.5, confirmeeMalgreInvraisemblance: hasard() < 0.5 },
    voie: parmi(['veineuse', 'arterielle_premier_passage', 'arterielle_second_passage']),
    antecedents: {
      reactionContraste: ouiNon(), asthme: ouiNon(), maladieCardiaqueSevere: ouiNon(), autresAllergies: ouiNon(),
      thyroide: ouiNon(), insuffisanceCardiaque: ouiNon(), pathologieRenaleHtaDiabete: ouiNon(),
      insuffisanceRenaleAigue: ouiNon(), dialyse: ouiNon(), metformine: ouiNon(), grossessePossible: ouiNon(),
      anticoagulation: ouiNon(),
    },
    dernierContraste: date(),
    produitId: parmi(['p350', 'p370', 'inconnu']),
    calibre: parmi(['18G', '20G', null, 'toString']),
    sitePonction: parmi(['pli_du_coude', 'avant_bras', 'main_poignet', null]),
    veinesFragiles: hasard() < 0.3,
    choix: hasard() < 0.5 ? { volumeMl: nombre() ?? 40, debitMlS: nombre() ?? 5 } : null,
    injecte: hasard() < 0.5 ? { volumeMl: nombre() ?? 40 } : null,
  };
}

const configs = [
  config,
  avec((x) => {
    x.renal.seuilInclus.valeur = true;
    x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 4, '20G': 3 };
    x.catheter.debitMaxVeinesFragilesMlS.valeur = 3;
    x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 };
    x.patient.poidsValideKg.valeur = { min: 2, max: 250 };
    x.dose.reductionRisqueRenalPct.valeur = 20;
  }),
];

describe('Essai aléatoire en urgence (2 000 dossiers × 2 configurations)', () => {
  const dossiers = Array.from({ length: 2000 }, dossierAleatoire);
  it('jamais bloquant, jamais d’avis avant l’injection, jamais d’exception, jamais « NaN »', () => {
    for (const c of configs) {
      for (const d of dossiers) {
        const r = analyser(d, c);
        expect(r.alertes.some((x) => x.gravite === 'bloquant')).toBe(false);
        expect(r.exigences.radiologueAvantInjection).toBe(false);
        expect(r.alertes.some((x) => /NaN|Infinity|undefined/.test(`${x.titre} ${x.message} ${x.regle}`))).toBe(false);
        for (const x of r.alertes.filter((y) => y.clotureSansAvisInterdite)) expect(x.code).toBe('GROSSESSE_POSSIBLE');
      }
    }
  });
});
