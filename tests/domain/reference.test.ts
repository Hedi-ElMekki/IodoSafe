// Comparaison avec l'implémentation de référence indépendante en Python (tests/reference/).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creatinineEnMgDl } from '../../src/domain/creatinine';
import { proposerDose } from '../../src/domain/dose';
import { depasseTolerance, ecartPct } from '../../src/domain/ecart';
import { calculerDfg, sousLeSeuil } from '../../src/domain/egfr';
import { hydratation } from '../../src/domain/hydratation';
import { proposerInjection } from '../../src/domain/injection';
import { avec, config } from '../aides';

const cas: Record<string, Record<string, any>[]> = JSON.parse(
  readFileSync(join(__dirname, '../reference/cas_attendus.json'), 'utf8'),
);
/** Égalité à 1e-9 près (en relatif). */
const proche = (obtenu: number, attendu: number) =>
  expect(Math.abs(obtenu - attendu)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(attendu)));
const produit = (conc: number) => (conc === 350 ? 'p350' : 'p370');
const seuil = config.renal.seuilVeineuxOuSecondPassage.valeur!;

describe('eDFG adulte (CKD-EPI) = référence Python', () => {
  const c2021 = avec((c) => (c.egfr.formuleAdulte.valeur = '2021'));
  it.each(cas.egfr)('$sexe $age ans, $creatinine_umol µmol/L', (k) => {
    const e = { ageAns: k.age, sexe: k.sexe, tailleCm: null, creatinine: k.creatinine_umol };
    for (const [cfg, an] of [[config, '2009'], [c2021, '2021']] as const) {
      const r = calculerDfg(e, cfg);
      if (!r.calcule) throw new Error('non calculé');
      proche(r.valeur, k[`ckd${an}`]);
      expect(r.valeurAffichee).toBe(k[`affiche${an}`]);
      expect(sousLeSeuil(r.valeurAffichee, seuil, cfg)).toBe(k[`risque${an}`]);
      expect(r.formule).toContain(an);
    }
  });
});

describe('eDFG enfant (Schwartz révisée) = référence Python', () => {
  it.each(cas.schwartz)('$age ans, $taille cm, $creatinine_umol µmol/L', (k) => {
    const r = calculerDfg({ ageAns: k.age, sexe: null, tailleCm: k.taille, creatinine: k.creatinine_umol }, config);
    if (!r.calcule) throw new Error('non calculé');
    proche(r.valeur, k.dfg);
    expect(r.valeurAffichee).toBe(k.affiche);
    expect(r.horsAgeDeValidation).toBe(k.hors_validation);
    expect(r.formule).toBe('Schwartz révisée');
  });
});

describe('Conversion de la créatinine = référence Python', () => {
  it.each(cas.conversion)('$valeur $unite', (k) => {
    proche(creatinineEnMgDl(k.valeur, k.unite, config), k.mgdl);
    // Même résultat en passant par calculerDfg avec cette unité de laboratoire.
    const c = avec((x) => (x.creatinine.uniteLaboratoire.valeur = k.unite));
    const r = calculerDfg({ ageAns: 50, sexe: 'M', tailleCm: null, creatinine: k.valeur }, c);
    if (!r.calcule) throw new Error('non calculé');
    proche(r.creatinineMgDl, k.mgdl);
  });
});

describe('Dose adulte = référence Python', () => {
  it.each(cas.dose_adulte)('$poids kg à $conc mgI/mL', (k) => {
    const d = proposerDose({ ageAns: 40, poidsKg: k.poids, produitId: produit(k.conc) }, config);
    if (!d.calculee) throw new Error('non calculée');
    expect(d.tranche! + 1).toBe(k.tranche);
    proche(d.doseGI, k.dose_gi);
    expect(d.volumeMl).toBe(k.volume_ml);
    proche(d.doseProposeeGI, k.dose_proposee_gi);
    expect(d.positionVolume).toBe(k.position_volume);
  });
});

describe('Dose enfant = référence Python', () => {
  it.each(cas.dose_enfant)('$age ans, $poids kg à $conc mgI/mL', (k) => {
    const d = proposerDose({ ageAns: k.age, poidsKg: k.poids, produitId: produit(k.conc) }, config);
    if (!d.calculee) throw new Error('non calculée');
    expect(d.categorie).toBe('enfant');
    proche(d.doseGI, k.dose_gi);
    expect(d.volumeMl).toBe(k.volume_ml);
    proche(d.doseProposeeGI, k.dose_proposee_gi);
    expect(d.pediatrie!.plafonne).toBe(k.plafonne);
    proche(d.pediatrie!.mlParKg, k.ml_par_kg);
    expect(d.pediatrie!.positionMlParKg).toBe(k.position_ml_kg);
  });
});

describe('Injection = référence Python', () => {
  it.each(cas.injection)('$volume mL, calibre $calibre, veines fragiles $fragiles', (k) => {
    const c = avec((x) => {
      x.catheter.debitMaxMlSParCalibre.valeur = { '18G': null, '20G': null, ...k.table };
      x.catheter.debitMaxVeinesFragilesMlS.valeur = k.max_fragiles;
    });
    const i = proposerInjection({ volumeMl: k.volume, calibre: k.calibre, veinesFragiles: k.fragiles }, c);
    if (!i) throw new Error('pas de proposition');
    proche(i.debitMlS, k.debit);
    expect(i.limitePar).toBe(k.limite);
    proche(i.dureeBolusS, k.duree_bolus);
    proche(i.serumMl!, k.serum);
    proche(i.dureeSerumS!, k.duree_serum);
    proche(i.delaiAcquisitionS!, k.delai);
    expect(i.positionDebit).toBe(k.position_debit);
  });
});

describe('Hydratation et écart = référence Python', () => {
  it.each(cas.hydratation)('$poids kg, eDFG $dfg', (k) => {
    const h = hydratation(k.poids, k.dfg, config);
    if (!h) throw new Error('pas de proposition');
    proche(h.minMl, k.min);
    proche(h.maxMl, k.max);
    expect(h.aAdapter).toBe(k.a_adapter);
  });
  it.each(cas.ecart)('$reference → $choisi gI', (k) => {
    proche(ecartPct(k.reference, k.choisi), k.ecart_pct);
    expect(depasseTolerance(k.reference, k.choisi, config)).toBe(k.depasse_0);
    expect(depasseTolerance(k.reference, k.choisi, avec((x) => (x.dose.toleranceEcartPct.valeur = 10)))).toBe(k.depasse_10);
  });
});
