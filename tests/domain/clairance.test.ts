import { describe, expect, it } from 'vitest';
import { analyser } from '../../src/domain/alertes';
import { dossier } from '../traca/aides-traca';
import { avec, config } from '../aides';
import { calculerDfg } from '../../src/domain/egfr';
import { creatinineDepuisCockcroft } from '../../src/domain/clairance';

describe('Clairance saisie manuellement', () => {
  it('calcule la formule inverse avec des données fictives valides', () => {
    expect(creatinineDepuisCockcroft({ clairance: 29, ageAns: 50, poidsKg: 70, sexe: 'M', ageAdulteAns: 18 })).toBeCloseTo(267.20689655);
    expect(creatinineDepuisCockcroft({ clairance: 0, ageAns: 50, poidsKg: 70, sexe: 'M', ageAdulteAns: 18 })).toBeNull();
    expect(creatinineDepuisCockcroft({ clairance: 29, ageAns: 10, poidsKg: 30, sexe: 'M', ageAdulteAns: 18 })).toBeNull();
  });
  it('calcule 252,4 µmol/L pour 55 ans, 70 kg et une clairance de 29 mL/min', () => {
    const estimation = creatinineDepuisCockcroft({ clairance: 29, ageAns: 55, poidsKg: 70, sexe: 'M', ageAdulteAns: 18 });
    expect(estimation).toBeCloseTo(252.3620689655, 5);
  });
  it('ne calcule pas le DFGe depuis une clairance saisie et ne modifie pas les alertes', () => {
    const d = dossier('urgence', (x) => { x.creatinine.valeur = null; x.creatinine.dateDosage = null; });
    const avant = analyser(d, config);
    const apres = analyser({ ...d, creatinine: { ...d.creatinine, clairanceCockcroft: 25 } }, config);
    expect(apres.dfg.calcule).toBe(false);
    expect(apres.alertes).toEqual(avant.alertes);
  });
  it('ne déclenche aucune alerte chiffrée si le seuil du service est absent', () => {
    const d = dossier('urgence', (x) => { x.creatinine.clairanceCockcroft = 25; x.creatinine.clairanceCompatibleCockcroft = true; });
    expect(analyser(d, config).alertes.some((a) => a.code === 'CREATININE_ESTIMEE_ELEVEE')).toBe(false);
  });
  it.each(['umol_L', 'mg_L', 'mg_dL'] as const)('calcule un DFGe indirect depuis la clairance en unité %s sans le traiter comme un dosage', (unite) => {
    const c = avec((x) => { x.creatinine.uniteLaboratoire.valeur = unite; });
    const d = dossier('urgence', (x) => {
      x.patient = { ageAns: 55, poidsKg: 70, tailleCm: null, sexe: 'M' };
      x.creatinine.valeur = null; x.creatinine.clairanceCockcroft = 29; x.creatinine.clairanceCompatibleCockcroft = true;
    });
    const r = analyser(d, c);
    const mgdl = 252.3620689655 / c.creatinine.umolLParMgDl.valeur!;
    const expected = calculerDfg({ ageAns: 55, sexe: 'M', tailleCm: null, creatinine: unite === 'umol_L' ? 252.3620689655 : unite === 'mg_L' ? mgdl * c.creatinine.mgLParMgDl.valeur! : mgdl }, c);
    expect(r.dfgIndirect?.calcule).toBe(true);
    if (r.dfgIndirect?.calcule && expected.calcule) expect(r.dfgIndirect.valeur).toBeCloseTo(expected.valeur, 8);
    expect(r.dfgFiable).toBe(false);
    d.creatinine.clairanceCompatibleCockcroft = false;
    expect(analyser(d, c).dfgIndirect).toBeNull();
    d.creatinine.clairanceCompatibleCockcroft = true; d.creatinine.valeur = 1;
    expect(analyser(d, c).dfgIndirect).toBeNull();
  });
});
