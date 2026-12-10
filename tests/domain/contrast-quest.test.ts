// Vérifications partielles inspirées de CONTRAST QUEST.pptx, sans assimiler clairance et DFGe.
// Les champs omis par les diapositives restent inconnus. Ces tests ne constituent pas une
// validation clinique ni une reproduction complète des cas du professeur.
import { describe, expect, it } from 'vitest';
import { analyser, type DossierExamen } from '../../src/domain/alertes';
import { dossierVide } from '../../src/ui/examen/dossier';
import { avec } from '../aides';

const config = avec((c) => { c.egfr.formuleAdulte.valeur = '2021'; });
const base = (mode: DossierExamen['mode'], age: number): DossierExamen => ({
  ...dossierVide(mode),
  maintenant: '2026-11-11T10:00:00Z',
  patient: { ageAns: age, sexe: null, poidsKg: null, tailleCm: null },
});
const alerte = (d: DossierExamen, code: string) => analyser(d, config).alertes.find((a) => a.code === code);

describe('CONTRAST QUEST : contrôles partiels sans données inventées', () => {
  it('cas 5 : la dialyse seule ne déclenche pas une interdiction automatique', () => {
    const d = base('urgence', 39);
    d.antecedents.dialyse = true;
    const a = analyser(d, config);
    expect(a.alertes.some((x) => x.gravite === 'bloquant')).toBe(false);
    expect(a.alertes.find((x) => x.code === 'FONCTION_RENALE_NON_EVALUEE')).toBeDefined();
  });

  it('cas 7 : une autre allergie ne devient pas une réaction antérieure au contraste iodé', () => {
    const d = base('programme', 45);
    d.antecedents.autresAllergies = true;
    expect(alerte(d, 'HYPERSENSIBILITE_AUTRE')?.gravite).toBe('info');
    expect(alerte(d, 'REACTION_ANTERIEURE')).toBeUndefined();
    expect(alerte(d, 'ALLERGIE_NON_RENSEIGNEE')).toBeDefined();
  });

  it('cas 8 : une réaction antérieure au contraste déclenche un avis avant injection programmée', () => {
    const d = base('programme', 50);
    d.antecedents.reactionContraste = true;
    expect(alerte(d, 'REACTION_ANTERIEURE')).toMatchObject({ gravite: 'bloquant', radiologue: 'avant_injection' });
  });

  it('cas 9 : la grossesse en urgence exige un avis avant la clôture', () => {
    const d = base('urgence', 25);
    d.patient.sexe = 'F';
    d.antecedents.grossessePossible = true;
    expect(alerte(d, 'GROSSESSE_POSSIBLE')).toMatchObject({ gravite: 'attention', clotureSansAvisInterdite: true });
  });

  it('cas 10 : sans créatinine ni état de dialyse, ne conclut pas que le délai est suffisant', () => {
    const d = base('urgence', 19);
    d.contrasteRecent = true;
    d.dernierContraste = '2026-11-10';
    expect(alerte(d, 'DELAI_A_VERIFIER')).toBeDefined();
    expect(analyser(d, config).dfg.calcule).toBe(false);
  });
});

describe('CONTRAST QUEST : saisie informative des clairances', () => {
  const cas = [
    { numero: 1, age: 32, clairance: 100 },
    { numero: 2, age: 60, clairance: 25 },
    { numero: 3, age: 63, clairance: 54 },
    { numero: 4, age: 50, clairance: 29 },
    { numero: 6, age: 80, clairance: 20 },
    { numero: 7, age: 45, clairance: 75 },
    { numero: 8, age: 50, clairance: 75 },
    { numero: 9, age: 25, clairance: 70 },
    { numero: 10, age: 19, clairance: 80 },
  ] as const;
  it.each(cas)('cas $numero : aucune incidence de la clairance sur les règles', ({ age, clairance }) => {
    const d = base('urgence', age);
    const avant = analyser(d, config);
    d.creatinine.clairanceCockcroft = clairance;
    const apres = analyser(d, config);
    expect(apres.dfg.calcule).toBe(false);
    expect(apres.alertes).toEqual(avant.alertes);
  });
});
