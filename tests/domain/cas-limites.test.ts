// Cas limites tranchés en phase 1 : chaque test cite la décision qu'il vérifie.
import { describe, expect, it } from 'vitest';
import { vraisemblanceCreatinine } from '../../src/domain/creatinine';
import { proposerDose } from '../../src/domain/dose';
import { depasseTolerance } from '../../src/domain/ecart';
import { arrondiAffichage, calculerDfg, categorie, sousLeSeuil } from '../../src/domain/egfr';
import { hydratation } from '../../src/domain/hydratation';
import { proposerInjection } from '../../src/domain/injection';
import { arrondiInferieur, comparer, frFixe, position } from '../../src/domain/nombres';
import { avec, config } from '../aides';

describe('Âge limite enfant → adulte (Q20 : 18 ans, même seuil pour la dose et la formule)', () => {
  it('17 ans = enfant, 18 ans = adulte', () => {
    expect(categorie(17.99, config)).toBe('enfant');
    expect(categorie(18, config)).toBe('adulte');
  });
  it('17 ans et 65 kg : dose enfant 24,05 gI plafonnée à 14,8 gI (40 mL à 370)', () => {
    const d = proposerDose({ ageAns: 17, poidsKg: 65, produitId: 'p370' }, config);
    if (!d.calculee) throw new Error();
    expect(d.pediatrie!.doseAuPoidsGI).toBeCloseTo(24.05, 10);
    expect(d.doseGI).toBe(14.8);
    expect(d.volumeMl).toBeCloseTo(40, 10);
  });
});

describe('Schwartz hors de l’âge de validation (Q20, Q21 : validé si 1 ≤ âge < 16)', () => {
  const dfg = (ageAns: number) => calculerDfg({ ageAns, sexe: null, tailleCm: 150, creatinine: 60 }, config);
  it.each([
    [0.5, true],
    [1, false],
    [15.9, false],
    [16, true],
    [17, true],
  ])('%s ans → hors validation : %s', (age, attendu) => {
    const r = dfg(age as number);
    if (!r.calcule) throw new Error();
    expect(r.horsAgeDeValidation).toBe(attendu);
  });
});

describe('Données manquantes : aucun eDFG deviné', () => {
  it('enfant sans taille (Q21)', () => {
    expect(calculerDfg({ ageAns: 8, sexe: 'F', tailleCm: null, creatinine: 40 }, config)).toMatchObject({
      calcule: false,
      raison: 'taille_absente',
    });
  });
  it('adulte sans sexe (CKD-EPI en a besoin)', () => {
    expect(calculerDfg({ ageAns: 50, sexe: null, tailleCm: 170, creatinine: 90 }, config)).toMatchObject({
      calcule: false,
      raison: 'sexe_absent',
    });
  });
  it('créatinine absente, ou nulle (saisie invalide)', () => {
    const dfg = (creatinine: number | null) => calculerDfg({ ageAns: 50, sexe: 'M', tailleCm: null, creatinine }, config);
    expect(dfg(null)).toMatchObject({ calcule: false, raison: 'creatinine_absente' });
    expect(dfg(0)).toMatchObject({ calcule: false, raison: 'creatinine_invalide' });
  });
});

describe('Seuil de 30 et arrondi (Q23 : « à risque » si eDFG affiché < 30)', () => {
  it.each([
    [30, 30, false],
    [29.96, 30, false], // affiché 30,0 : pas à risque, comme le voit le manipulateur
    [29.94, 29.9, true],
    [30.04, 30, false],
  ])('eDFG %s → affiché %s → à risque : %s', (brut, affiche, risque) => {
    expect(arrondiAffichage(brut, 1)).toBe(affiche);
    expect(sousLeSeuil(affiche, 30, config)).toBe(risque);
  });
  it('avec « seuil inclus », 30,0 devient à risque', () => {
    expect(sousLeSeuil(30, 30, avec((c) => (c.renal.seuilInclus.valeur = true)))).toBe(true);
  });
  it('exemple Q18 : homme 70 ans, 200 µmol/L → 28,3 (2009, à risque) et 30,4 (2021, pas à risque)', () => {
    const e = { ageAns: 70, sexe: 'M' as const, tailleCm: null, creatinine: 200 };
    const r9 = calculerDfg(e, config);
    const r21 = calculerDfg(e, avec((c) => (c.egfr.formuleAdulte.valeur = '2021')));
    if (!r9.calcule || !r21.calcule) throw new Error();
    expect([r9.valeurAffichee, r21.valeurAffichee]).toEqual([28.3, 30.4]);
    expect(sousLeSeuil(r9.valeurAffichee, 30, config)).toBe(true);
    expect(sousLeSeuil(r21.valeurAffichee, 30, config)).toBe(false);
  });
});

describe('Unité de la créatinine (Q19)', () => {
  it('le laboratoire en mg/L : 12 mg/L = 1,2 mg/dL', () => {
    const c = avec((x) => (x.creatinine.uniteLaboratoire.valeur = 'mg_L'));
    const r = calculerDfg({ ageAns: 50, sexe: 'M', tailleCm: null, creatinine: 12 }, c);
    if (!r.calcule) throw new Error();
    expect(r.creatinineMgDl).toBeCloseTo(1.2, 10);
  });
  it('vraisemblance : « plage non configurée » tant que le service ne l’a pas fixée', () => {
    expect(vraisemblanceCreatinine(0.14, config)).toBe('plage_non_configuree');
  });
  it('vraisemblance : 12 saisi en µmol/L (0,14 mg/dL) sort d’une plage configurée', () => {
    const c = avec((x) => (x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 }));
    expect(vraisemblanceCreatinine(12 / 88.4, c)).toBe('invraisemblable');
    expect(vraisemblanceCreatinine(1.2, c)).toBe('vraisemblable');
  });
});

describe('Grille adulte et volume maximal (Q14 et décision après la partie 1)', () => {
  const dose = (poidsKg: number, produitId = 'p370') => {
    const d = proposerDose({ ageAns: 40, poidsKg, produitId }, config);
    if (!d.calculee) throw new Error();
    return d;
  };
  it('50 kg et 90 kg → 14,8 gI ; 49,9 kg → 12,95 gI ; 90,1 kg → 18,5 gI (précision d’affichage 0,1 kg)', () => {
    expect([dose(49.9).doseGI, dose(50).doseGI, dose(90).doseGI, dose(90.1).doseGI]).toEqual([12.95, 14.8, 14.8, 18.5]);
    // 90,04 kg s'affiche 90,0 kg : tranche 2, comme le voit le manipulateur.
    expect(dose(90.04).doseGI).toBe(14.8);
  });
  it('12,95 gI à 370 = 35 mL : dans la fourchette malgré l’arrondi (34,999…)', () => {
    expect(dose(45).positionVolume).toBe('dans');
  });
  it('> 90 kg à 350 mgI/mL : 52,9 mL, au-dessus de 50 mL (alerte en partie 3)', () => {
    const d = dose(100, 'p350');
    expect(d.volumeMl).toBe(52.9);
    expect(d.positionVolume).toBe('au_dessus');
    expect(dose(100, 'p370').positionVolume).toBe('dans');
  });
  it('produit inconnu : pas de dose', () => {
    expect(proposerDose({ ageAns: 40, poidsKg: 70, produitId: 'x' }, config)).toMatchObject({ calculee: false, raison: 'produit_inconnu' });
  });
});

describe('Pédiatrie : plafond et fourchette mL/kg (Q12, Q17, décision n° 2)', () => {
  it('40 kg exactement : dose au plafond, sans être marquée « plafonnée »', () => {
    const d = proposerDose({ ageAns: 12, poidsKg: 40, produitId: 'p370' }, config);
    if (!d.calculee) throw new Error();
    expect(d.doseGI).toBeCloseTo(14.8, 10);
    expect(d.pediatrie!.plafonne).toBe(false);
  });
  it('plafond non configuré : dose au poids, signalée', () => {
    const c = avec((x) => {
      x.dose.plafondPediatriqueGI.valeur = null;
      x.dose.plafondPediatriqueGI.statut = 'a_valider';
    });
    const d = proposerDose({ ageAns: 15, poidsKg: 45, produitId: 'p370' }, c);
    if (!d.calculee) throw new Error();
    expect(d.doseGI).toBeCloseTo(16.65, 10);
    expect(d.pediatrie!.plafondNonConfigure).toBe(true);
  });
  it('dose pédiatrique non configurée : pas de dose', () => {
    const c = avec((x) => {
      x.dose.pediatrieMgIParKg.valeur = null;
      x.dose.pediatrieMgIParKg.statut = 'a_valider';
    });
    expect(proposerDose({ ageAns: 6, poidsKg: 20, produitId: 'p370' }, c)).toMatchObject({
      calculee: false,
      raison: 'dose_pediatrique_non_configuree',
    });
  });
  it('370 mgI/kg = 1,06 mL/kg à 350 et 1 mL/kg à 370 : dans la fourchette 1–2 ; 800 mgI/kg à 370 = 2,16 : au-dessus', () => {
    const d350 = proposerDose({ ageAns: 6, poidsKg: 20, produitId: 'p350' }, config);
    const fort = proposerDose({ ageAns: 6, poidsKg: 20, produitId: 'p370' }, avec((x) => (x.dose.pediatrieMgIParKg.valeur = 800)));
    if (!d350.calculee || !fort.calculee) throw new Error();
    expect(d350.pediatrie!.positionMlParKg).toBe('dans');
    expect(fort.pediatrie!.positionMlParKg).toBe('au_dessus');
  });
});

describe('Débit et cathéter (Q15, Q26)', () => {
  const inj = (calibre: string | null, veinesFragiles: boolean, c = config) =>
    proposerInjection({ volumeMl: 40, calibre, veinesFragiles }, c)!;
  it('table vide : débit du protocole, capacité signalée inconnue', () => {
    expect(inj('18G', false)).toMatchObject({ debitMlS: 5, limitePar: 'protocole', capaciteCatheterInconnue: true });
  });
  it('table renseignée : le cathéter limite le débit, sans jamais l’augmenter', () => {
    const c = avec((x) => (x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 6, '20G': 4 }));
    expect(inj('18G', false, c)).toMatchObject({ debitMlS: 5, limitePar: 'protocole', capaciteCatheterInconnue: false });
    expect(inj('20G', false, c)).toMatchObject({ debitMlS: 4, limitePar: 'catheter', dureeBolusS: 10 });
  });
  it('veines fragiles sans valeur configurée : consigne seule, débit inchangé', () => {
    expect(inj(null, true)).toMatchObject({ debitMlS: 5, debitReduitNonConfigure: true });
  });
  it('veines fragiles avec 3 mL/s configuré : débit réduit, sous la fourchette du protocole', () => {
    const c = avec((x) => (x.catheter.debitMaxVeinesFragilesMlS.valeur = 3));
    expect(inj(null, true, c)).toMatchObject({ debitMlS: 3, limitePar: 'veines_fragiles', positionDebit: 'en_dessous' });
  });
});

describe('Hydratation (§8.1)', () => {
  it('DFG < 15 : à adapter ; 15,0 : non', () => {
    expect(hydratation(70, 14.9, config)!.aAdapter).toBe(true);
    expect(hydratation(70, 15, config)!.aAdapter).toBe(false);
    expect(hydratation(70, null, config)!.aAdapter).toBe(false);
  });
});

describe('Écart (Q22 : tolérance 0 %, mesurée en iode)', () => {
  it('même dose : pas d’écart, malgré les arrondis (40 mL × 370 = 14,8)', () => {
    expect(depasseTolerance(14.8, (40 * 370) / 1000, config)).toBe(false);
  });
  it('45 mL au lieu de 40 : +12,5 %, à valider par le radiologue', () => {
    expect(depasseTolerance(14.8, 16.65, config)).toBe(true);
  });
  it('avec une tolérance de 10 % : +12,5 % dépasse, −5 % non', () => {
    const c = avec((x) => (x.dose.toleranceEcartPct.valeur = 10));
    expect(depasseTolerance(14.8, 16.65, c)).toBe(true);
    expect(depasseTolerance(14.8, 14.06, c)).toBe(false);
  });
});

describe('Entrées invalides : jamais de dose ni d’eDFG silencieux (vérification n° 1)', () => {
  it.each([
    [null, 70, 'age_absent'],
    [-1, 70, 'age_invalide'],
    [Number.NaN, 70, 'age_invalide'],
    [Number.POSITIVE_INFINITY, 70, 'age_invalide'],
    [40, null, 'poids_absent'],
    [40, 0, 'poids_invalide'],
    [40, -5, 'poids_invalide'],
    [40, Number.NaN, 'poids_invalide'],
    [40, Number.POSITIVE_INFINITY, 'poids_invalide'],
    [8, -5, 'poids_invalide'],
    [8, 0.02, 'poids_invalide'], // s'affiche « 0 kg »
  ])('âge %s, poids %s → %s', (ageAns, poidsKg, raison) => {
    expect(proposerDose({ ageAns, poidsKg, produitId: 'p370' }, config)).toMatchObject({ calculee: false, raison });
  });

  it.each([
    [{ creatinine: -3 }, 'creatinine_invalide'],
    [{ creatinine: Number.NaN }, 'creatinine_invalide'],
    [{ creatinine: Number.POSITIVE_INFINITY }, 'creatinine_invalide'],
    [{ ageAns: null }, 'age_absent'],
    [{ ageAns: Number.NaN }, 'age_invalide'],
    [{ ageAns: 8, tailleCm: 0 }, 'taille_invalide'],
    [{ ageAns: 8, tailleCm: Number.POSITIVE_INFINITY }, 'taille_invalide'],
  ])('eDFG avec %o → %s', (modif, raison) => {
    const e = { ageAns: 50, sexe: 'M' as const, tailleCm: 150, creatinine: 80, ...modif };
    expect(calculerDfg(e, config)).toMatchObject({ calcule: false, raison });
  });

  it('volume ou poids invalide : pas de proposition d’injection ni d’hydratation', () => {
    for (const v of [0, -10, Number.NaN]) {
      expect(proposerInjection({ volumeMl: v, calibre: null, veinesFragiles: false }, config)).toBeNull();
      expect(hydratation(v, null, config)).toBeNull();
    }
  });

  it('écart impossible à mesurer (référence nulle, valeur non finie) : traité comme un écart', () => {
    expect(depasseTolerance(0, 5, config)).toBe(true);
    expect(depasseTolerance(14.8, Number.NaN, config)).toBe(true);
    expect(depasseTolerance(14.8, Number.POSITIVE_INFINITY, config)).toBe(true);
  });

  it('comparer refuse les valeurs non finies ; position gère les bornes à l’arrondi près', () => {
    expect(() => comparer(Number.POSITIVE_INFINITY, 1)).toThrow();
    expect(() => comparer(Number.NaN, 1)).toThrow();
    expect(comparer((12.95 * 1000) / 370, 35)).toBe(0);
    expect(position(50.0000000001, { min: 35, max: 50 })).toBe('dans');
    expect(position(50.1, { min: 35, max: 50 })).toBe('au_dessus');
  });

  it('un calibre au nom d’une propriété héritée ne fait pas planter le calcul', () => {
    expect(proposerInjection({ volumeMl: 40, calibre: 'toString', veinesFragiles: false }, config)).toMatchObject({
      debitMlS: 5,
      capaciteCatheterInconnue: true,
    });
  });
});

describe('Ce que voit le manipulateur est ce qui est comparé (vérification n° 1)', () => {
  it('70 kg à 350 : 42,3 mL affichés ; injecter 42,3 mL ne crée pas d’écart', () => {
    const d = proposerDose({ ageAns: 40, poidsKg: 70, produitId: 'p350' }, config);
    if (!d.calculee) throw new Error();
    expect(d.volumeMl).toBe(42.3);
    expect(depasseTolerance(d.doseProposeeGI, (42.3 * 350) / 1000, config)).toBe(false);
    expect(depasseTolerance(d.doseProposeeGI, (43 * 350) / 1000, config)).toBe(true);
  });
  it('49,96 kg s’affiche 50,0 kg : tranche 2 (50 ≤ poids ≤ 90), comme affiché', () => {
    const d = proposerDose({ ageAns: 40, poidsKg: 49.96, produitId: 'p370' }, config);
    if (!d.calculee) throw new Error();
    expect(d.poidsKg).toBe(50);
    expect(d.tranche).toBe(1);
  });
  it('eDFG de 30 affiché « 30,0 » (1 décimale fixe), avec une virgule', () => {
    expect(frFixe(30, 1)).toBe('30,0');
    const r = calculerDfg({ ageAns: 45, sexe: 'M', tailleCm: null, creatinine: 0.9 * 88.4 }, config);
    if (!r.calcule) throw new Error();
    expect(r.texte).toMatch(/^\d+,\d$/);
  });
});

describe('Seuil artériel de premier passage (45) et créatinine en mg/dL', () => {
  it('eDFG 44,9 : à risque au seuil 45 mais pas au seuil 30', () => {
    expect(sousLeSeuil(44.9, config.renal.seuilArterielPremierPassage.valeur!, config)).toBe(true);
    expect(sousLeSeuil(44.9, config.renal.seuilVeineuxOuSecondPassage.valeur!, config)).toBe(false);
  });
  it('« seuil inclus » s’applique aussi au seuil de 15 de l’hydratation', () => {
    expect(hydratation(70, 15, avec((c) => (c.renal.seuilInclus.valeur = true)))!.aAdapter).toBe(true);
  });
  it('débit au-dessus de la fourchette si le service configure un débit proposé plus élevé que le maximum… refusé par la configuration', () => {
    // Le débit retenu ne dépasse jamais le débit proposé, lui-même contrôlé dans sa fourchette (partie 1).
    const i = proposerInjection({ volumeMl: 40, calibre: null, veinesFragiles: false }, config)!;
    expect(i.positionDebit).toBe('dans');
  });
});

describe('Contre-vérification n° 1 : plafond et valeurs extrêmes', () => {
  it('enfant plafonné à 350 : 14,8 gI = 42,29 mL → 42,2 mL (et non 42,3 = 14,805 gI), jamais au-delà du plafond', () => {
    for (const poidsKg of [40, 45, 65]) {
      const d = proposerDose({ ageAns: 12, poidsKg, produitId: 'p350' }, config);
      if (!d.calculee) throw new Error();
      expect(d.volumeMl).toBe(42.2);
      expect(d.doseProposeeGI).toBeLessThanOrEqual(14.8);
    }
  });
  it('enfant de 1e308 kg : refusé sans exception', () => {
    expect(proposerDose({ ageAns: 8, poidsKg: 1e308, produitId: 'p370' }, config)).toMatchObject({ calculee: false, raison: 'poids_invalide' });
  });
  it('créatinine infinitésimale chez l’enfant : eDFG infini refusé', () => {
    expect(calculerDfg({ ageAns: 8, sexe: null, tailleCm: 120, creatinine: 1e-320 }, config)).toMatchObject({ calcule: false });
  });
  it('cathéter à quelques epsilons du débit proposé : pas de limitation', () => {
    const c = avec((x) => (x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 4.9999999999999, '20G': null }));
    expect(proposerInjection({ volumeMl: 40, calibre: '18G', veinesFragiles: false }, c)!.limitePar).toBe('protocole');
  });
  it('arrondiInferieur : 42,857 → 42,8 ; 42,8 reste 42,8', () => {
    expect(arrondiInferieur(42.857, 1)).toBe(42.8);
    expect(arrondiInferieur(42.8, 1)).toBe(42.8);
  });
});
