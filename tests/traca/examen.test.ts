// Circuit de validation et traçabilité d'un examen (§10.4, Q22, Q24, Q27).
import { describe, expect, it } from 'vitest';
import { ErreurDroit } from '../../src/traca/comptes';
import {
  ActionRefusee, type Examen, ajouterIncident, annuler, avisEnAttente, cloturer, completerInjection, creerExamen, enregistrerAvis, enregistrerInjection,
  modifierDossier, obstaclesCloture, validerPreparation,
} from '../../src/traca/examen';
import { construireFiche } from '../../src/traca/fiche';
import { avec, config } from '../aides';
import { MANIP, RADIO, REFERENT, T0, apres, dossier, examenInjecte, nouvelExamen } from './aides-traca';

/** Capture le refus d'une action et renvoie ses raisons. */
function raisons(f: () => unknown): string[] {
  try {
    f();
  } catch (e) {
    if (e instanceof ActionRefusee) return e.raisons;
    throw e;
  }
  throw new Error("L'action aurait dû être refusée.");
}
const codes = (e: Examen) => e.analyse.alertes.map((a) => a.code);
const injecter = (e: Examen, volumeMl: number, quand = apres(3), autres: Partial<{ lot: string | null; peremption: string | null; heure: string }> = {}) =>
  enregistrerInjection(e, { heure: apres(2), volumeMl, debitMlS: e.preparation!.debitMlS, lot: 'LOT-A1', peremption: null, ...autres }, MANIP, quand, config);

describe('Examen sans particularité, de bout en bout', () => {
  it('une alerte rouge de créatinine estimée reste traçable sans bloquer la préparation', () => {
    const c = avec((x) => { x.creatinine.seuilEstimeAlerteUmolL = { valeur: 200, unite: 'µmol/L', statut: 'a_valider', origine: 'Seuil fictif de test' }; });
    const d = dossier('programme', (x) => { x.creatinine.clairanceCockcroft = 25; x.creatinine.clairanceCompatibleCockcroft = true; });
    const e = creerExamen({ id: 'estimation-test', numeroExamen: 'ESTIMATION', dossier: d }, MANIP, T0, c);
    expect(e.analyse.alertes.find((a) => a.code === 'CREATININE_ESTIMEE_ELEVEE')).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup' });
    const prepare = validerPreparation(e, null, MANIP, apres(1), c);
    expect(prepare.statut).toBe('prepare');
    expect(avisEnAttente(prepare).some((a) => a.code === 'CREATININE_ESTIMEE_ELEVEE')).toBe(true);
  });
  it.each(['urgence', 'programme'] as const)('%s : créer → valider → injecter → clôturer, tout est tracé', (mode) => {
    const e0 = nouvelExamen(mode);
    expect(e0.statut).toBe('en_cours');
    expect(e0.configVersion).toBe(config.meta.version);
    const e1 = validerPreparation(e0, null, MANIP, apres(1), config);
    // Sans choix explicite, la proposition est retenue : 14,8 gI à 370 mgI/mL = 40 mL (grille de démo).
    expect(e1.preparation).toMatchObject({ volumeMl: e0.analyse.dose.calculee && e0.analyse.dose.volumeMl, par: MANIP });
    const e2 = injecter(e1, e1.preparation!.volumeMl);
    expect(codes(e2)).not.toContain('ECART_INJECTION');
    expect(avisEnAttente(e2)).toEqual([]);
    const e3 = cloturer(e2, MANIP, apres(4));
    expect(e3.statut).toBe('cloture');
    expect(e3.journal.map((j) => j.action)).toEqual(['creation', 'validation_preparation', 'injection', 'cloture']);
    expect(e3.journal.every((j) => j.par.id === MANIP.id)).toBe(true);
    expect(e3.injection).toMatchObject({ lot: 'LOT-A1', debitMlS: e1.preparation!.debitMlS, heure: apres(2) });
  });

  it("ne modifie jamais l'examen reçu (fonctions pures)", () => {
    const e0 = nouvelExamen('urgence');
    const copie = structuredClone(e0);
    validerPreparation(e0, null, MANIP, apres(1), config);
    expect(e0).toEqual(copie);
  });

  it('refuse un numéro d’examen vide et une heure invalide', () => {
    expect(raisons(() => creerExamen({ id: 'x', numeroExamen: '  ', dossier: dossier('urgence') }, MANIP, T0, config))[0]).toMatch('numéro');
    expect(raisons(() => validerPreparation(nouvelExamen('urgence'), null, MANIP, 'hier', config))[0]).toMatch('Heure invalide');
  });

  it('refuse une configuration différente de celle de l’examen', () => {
    const autre = avec((c) => { c.meta.version = '1.0.1'; });
    expect(raisons(() => validerPreparation(nouvelExamen('urgence'), null, MANIP, apres(1), autre))[0]).toMatch('configuration 1.0.0');
  });
});

describe('Programmé : avis du radiologue AVANT l’injection (§10.3, §10.4)', () => {
  const reaction = () => nouvelExamen('programme', (d) => { d.antecedents.reactionContraste = true; });

  it('bloque la validation du manipulateur seul en cas de réaction antérieure', () => {
    expect(raisons(() => validerPreparation(reaction(), null, MANIP, apres(1), config)).join(' ')).toMatch('accord du radiologue requis');
  });

  it("refuse l'avis donné par un manipulateur ou un référent", () => {
    expect(() => enregistrerAvis(reaction(), { decision: 'accord', commentaire: '' }, MANIP, apres(1))).toThrow(ErreurDroit);
    expect(() => enregistrerAvis(reaction(), { decision: 'accord', commentaire: '' }, REFERENT, apres(1))).toThrow(ErreurDroit);
  });

  it("après l'accord du radiologue, le manipulateur peut valider ; l'avis est daté « avant injection »", () => {
    const e = enregistrerAvis(reaction(), { decision: 'accord', commentaire: 'Prémédication faite' }, RADIO, apres(1));
    expect(e.avis[0]).toMatchObject({ moment: 'avant_injection', decision: 'accord', par: RADIO });
    expect(e.avis[0].alertes.map((a) => a.code)).toEqual(['REACTION_ANTERIEURE']);
    expect(validerPreparation(e, null, MANIP, apres(2), config).statut).toBe('prepare');
  });

  it("le radiologue peut donner un avis différent sur chaque alerte", () => {
    const deux = nouvelExamen('programme', (d) => { d.antecedents.reactionContraste = true; d.antecedents.thyroide = true; });
    const reac = deux.analyse.alertes.find((a) => a.code === 'REACTION_ANTERIEURE')!;
    const thyr = deux.analyse.alertes.find((a) => a.code === 'THYROIDE')!;
    const a1 = enregistrerAvis(deux, { decision: 'accord', commentaire: '', alertes: [reac] }, RADIO, apres(1));
    expect(avisEnAttente(a1).map((a) => a.code)).toEqual(['THYROIDE']);
    const a2 = enregistrerAvis(a1, { decision: 'refus', commentaire: 'Iode radioactif prévu', alertes: [thyr] }, RADIO, apres(2));
    expect(raisons(() => validerPreparation(a2, null, MANIP, apres(3), config)).join(' ')).toMatch('Antécédent thyroïdien');
    expect(raisons(() => enregistrerAvis(a2, { decision: 'accord', commentaire: '', alertes: [{ code: 'GROSSESSE_POSSIBLE', regle: 'x' }] }, RADIO, apres(4)))[0])
      .toMatch("n'attend pas");
  });

  it('un refus garde le blocage, doit être motivé, et peut être suivi d’un accord', () => {
    expect(raisons(() => enregistrerAvis(reaction(), { decision: 'refus', commentaire: ' ' }, RADIO, apres(1)))[0]).toMatch('motivé');
    const refuse = enregistrerAvis(reaction(), { decision: 'refus', commentaire: 'Changer de produit' }, RADIO, apres(1));
    expect(raisons(() => validerPreparation(refuse, null, MANIP, apres(2), config)).join(' ')).toMatch('accord du radiologue');
    const accord = enregistrerAvis(refuse, { decision: 'accord', commentaire: 'Après discussion' }, RADIO, apres(3));
    expect(validerPreparation(accord, null, MANIP, apres(4), config).statut).toBe('prepare');
  });

  it("une donnée manquante ne se règle pas par un avis : il faut la compléter", () => {
    const e = nouvelExamen('programme', (d) => { d.antecedents.reactionContraste = null; });
    expect(raisons(() => validerPreparation(e, null, MANIP, apres(1), config)).join(' ')).toMatch('Allergie non renseignée : à compléter');
    expect(raisons(() => enregistrerAvis(e, { decision: 'accord', commentaire: '' }, RADIO, apres(1)))[0]).toMatch('Aucune alerte');
    const complete = modifierDossier(e, dossier('programme'), MANIP, apres(2), config);
    expect(validerPreparation(complete, null, MANIP, apres(3), config).statut).toBe('prepare');
  });

  it("un écart de dose choisi est validé par le radiologue, et l'avis ne couvre que CE choix", () => {
    const e = nouvelExamen('programme');
    const choix = { volumeMl: 45, debitMlS: 5 };
    expect(raisons(() => validerPreparation(e, choix, MANIP, apres(1), config)).join(' ')).toMatch('Écart');
    // Le radiologue voit le choix (saisie modifiée) et donne son accord.
    const avecChoix = modifierDossier(e, { ...e.dossier, choix }, MANIP, apres(1), config);
    const accord = enregistrerAvis(avecChoix, { decision: 'accord', commentaire: '' }, RADIO, apres(2));
    expect(validerPreparation(accord, choix, MANIP, apres(3), config).preparation?.volumeMl).toBe(45);
    // Un autre volume crée une autre règle (autre écart) : l'accord précédent ne la couvre pas.
    expect(raisons(() => validerPreparation(accord, { volumeMl: 46, debitMlS: 5 }, MANIP, apres(3), config)).join(' ')).toMatch('Écart');
  });
});

describe('Urgence : rien ne bloque, avis après coup (§9.4, Q22, Q24)', () => {
  const grossesse = () => nouvelExamen('urgence', (d) => { d.patient.sexe = 'F'; d.antecedents.grossessePossible = true; });

  it("grossesse possible : validation et injection permises, clôture interdite tant que l'avis manque", () => {
    const e = injecter(validerPreparation(grossesse(), null, MANIP, apres(1), config), 40);
    expect(obstaclesCloture(e).join(' ')).toMatch('Grossesse possible');
    expect(raisons(() => cloturer(e, MANIP, apres(4)))[0]).toMatch('avis du radiologue obligatoire');
    const avis = enregistrerAvis(e, { decision: 'accord', commentaire: '' }, RADIO, apres(5));
    expect(avis.avis[0].moment).toBe('apres_coup');
    expect(cloturer(avis, MANIP, apres(6)).statut).toBe('cloture');
  });

  it("fonction rénale non évaluée : l'examen se clôture, l'avis reste en attente et peut venir après", () => {
    const e = examenInjecte('urgence', (d) => { d.creatinine.valeur = null; d.creatinine.dateDosage = null; });
    expect(avisEnAttente(e).map((a) => a.code)).toContain('FONCTION_RENALE_NON_EVALUEE');
    const clos = cloturer(e, MANIP, apres(4));
    expect(clos.journal.at(-1)!.detail).toMatch('toujours en attente');
    const aPosteriori = enregistrerAvis(clos, { decision: 'accord', commentaire: '' }, RADIO, apres(60));
    expect(aPosteriori.journal.at(-1)!.detail).toMatch('a posteriori, examen clôturé');
    expect(avisEnAttente(aPosteriori)).toEqual([]);
  });

  it.each(['urgence', 'programme'] as const)("%s : écart entre le volume prévu et le volume injecté → avis après coup, sans bloquer la clôture", (mode) => {
    const e = examenInjecte(mode, undefined, 45);
    expect(codes(e)).toContain('ECART_INJECTION');
    expect(avisEnAttente(e).map((a) => a.code)).toEqual(['ECART_INJECTION']);
    expect(obstaclesCloture(e)).toEqual([]);
  });
});

describe('Refus du radiologue avant l’injection : confirmation tracée, sans blocage (décisions a et b)', () => {
  const thyroide = () => nouvelExamen('urgence', (d) => { d.antecedents.thyroide = true; });
  const refus = (e: Examen, quand: string) => enregistrerAvis(e, { decision: 'refus', commentaire: 'Iode radioactif prévu' }, RADIO, quand);

  it('urgence : la validation demande de confirmer « malgré l’avis défavorable », puis le trace', () => {
    const r = refus(thyroide(), apres(1));
    expect(raisons(() => validerPreparation(r, null, MANIP, apres(2), config)).join(' ')).toMatch("malgré l'avis défavorable");
    expect(raisons(() => validerPreparation(r, null, MANIP, apres(2), config, { malgreRefus: true })).join(' ')).toMatch('Motif requis');
    const v = validerPreparation(r, null, MANIP, apres(2), config, { malgreRefus: true, motifMalgreRefus: 'Décision urgente' });
    expect(v.preparation!.motifMalgreRefus).toBe('Décision urgente');
    expect(v.preparation!.malgreRefus.map((c) => c.code)).toEqual(['THYROIDE']);
    expect(v.journal.at(-1)!.detail).toMatch("CONFIRMÉ MALGRÉ L'AVIS DÉFAVORABLE");
    // Déjà confirmé à la validation : pas de seconde confirmation à l'injection.
    const i = injecter(v, 40);
    expect(i.injection!.malgreRefus).toEqual([]);
    const lignes = construireFiche(i, config, apres(4)).rubriques.find((x) => x.titre === 'Validations')!.lignes;
    expect(lignes.find((l) => l.libelle === 'Malgré l’avis défavorable')).toMatchObject({ signale: true });
  });

  it("un refus donné après la validation mais avant l'heure d'injection demande la confirmation à l'injection", () => {
    const v = validerPreparation(thyroide(), null, MANIP, apres(1), config);
    const r = refus(v, apres(2));
    expect(raisons(() => injecter(r, 40, apres(4), { heure: apres(3) })).join(' ')).toMatch('injecté malgré');
    expect(raisons(() => enregistrerInjection(r, { heure: apres(3), volumeMl: 40, debitMlS: 5, lot: 'L', peremption: null, malgreRefus: true }, MANIP, apres(4), config)).join(' ')).toMatch('Motif requis');
    const i = enregistrerInjection(r, { heure: apres(3), volumeMl: 40, debitMlS: 5, lot: 'L', peremption: null, malgreRefus: true, motifMalgreRefus: 'Décision urgente' }, MANIP, apres(4), config);
    expect(i.injection!.malgreRefus.map((c) => c.code)).toEqual(['THYROIDE']);
    expect(i.journal.at(-1)!.detail).toContain('Décision urgente');
  });

  it("un refus postérieur à l'heure déclarée de l'injection (saisie après coup) ne demande pas de confirmation", () => {
    const v = validerPreparation(thyroide(), null, MANIP, apres(1), config);
    const r = refus(v, apres(20));
    expect(injecter(r, 40, apres(22), { heure: apres(2) }).statut).toBe('injecte');
  });

  it('un accord ultérieur lève le refus : plus de confirmation demandée', () => {
    const r = enregistrerAvis(refus(thyroide(), apres(1)), { decision: 'accord', commentaire: 'Après discussion' }, RADIO, apres(2));
    expect(validerPreparation(r, null, MANIP, apres(3), config).preparation!.malgreRefus).toEqual([]);
  });

  it('grossesse : un avis, même défavorable, permet de clôturer (décision b)', () => {
    const g = injecter(validerPreparation(nouvelExamen('urgence', (d) => { d.patient.sexe = 'F'; d.antecedents.grossessePossible = true; }),
      null, MANIP, apres(1), config), 40);
    const r = enregistrerAvis(g, { decision: 'refus', commentaire: 'Aurait préféré une IRM' }, RADIO, apres(5));
    expect(cloturer(r, MANIP, apres(6)).statut).toBe('cloture');
  });
});

describe('Enregistrement de l’injection (§10.4 : volume, débit, lot, heure)', () => {
  it('nouveau parcours : exige un avis de grossesse avant la clôture même en urgence', () => {
    const e = nouvelExamen('urgence', (d) => { d.parcoursActualise = true; d.contrasteRecent = false; d.patient.sexe = 'F'; d.antecedents.grossessePossible = true; });
    const p = validerPreparation(e, null, MANIP, apres(1), config);
    const i = injecter(p, p.preparation!.volumeMl, apres(3), { peremption: '2027-06-30' });
    expect(obstaclesCloture(i).join(' ')).toMatch('avis du radiologue obligatoire');
    const avis = enregistrerAvis(i, { decision: 'accord', commentaire: '' }, RADIO, apres(4));
    expect(cloturer(avis, MANIP, apres(5)).statut).toBe('cloture');
  });
  it('exige les informations manquantes avant clôture et accepte un complément tracé après injection', () => {
    const e = validerPreparation(nouvelExamen('urgence', (d) => { d.parcoursActualise = true; d.calibre = null; }), null, MANIP, apres(1), config);
    const inj = injecter(e, e.preparation!.volumeMl, apres(3), { lot: null, peremption: null });
    expect(obstaclesCloture(inj).join(' ')).toMatch('lot');
    expect(raisons(() => completerInjection(inj, { lot: 'L1', peremption: 'invalid', calibre: '18G' }, MANIP, apres(4))).join(' ')).toMatch('requis');
    const complete = completerInjection(inj, { lot: 'L1', peremption: '2027-06-30', calibre: '18G' }, MANIP, apres(4));
    expect(complete.injection?.lot).toBeNull();
    expect(complete.complementInjection).toMatchObject({ lot: 'L1', calibre: '18G', par: MANIP });
    expect(construireFiche(complete, config, apres(5)).rubriques.find((r) => r.titre === 'Produit')?.lignes).toEqual(expect.arrayContaining([expect.objectContaining({ libelle: 'Lot', valeur: 'L1' })]));
    expect(cloturer(complete, MANIP, apres(5)).statut).toBe('cloture');
  });
  const prepare = () => validerPreparation(nouvelExamen('urgence'), null, MANIP, apres(1), config);

  it("refuse une heure future, une date sans heure, un volume ou un débit invalide, une péremption illisible", () => {
    const e = prepare();
    expect(raisons(() => injecter(e, 40, apres(3), { heure: apres(10) }))[0]).toMatch('futur');
    expect(raisons(() => injecter(e, 40, apres(3), { heure: '2026-11-11' }))[0]).toMatch('invalide');
    expect(raisons(() => injecter(e, 0))[0]).toMatch('Volume');
    expect(raisons(() => enregistrerInjection(e, { heure: apres(2), volumeMl: 40, debitMlS: Number.NaN, lot: null, peremption: null }, MANIP, apres(3), config))[0])
      .toMatch('Débit');
    expect(raisons(() => injecter(e, 40, apres(3), { peremption: '2027-02-30' }))[0]).toMatch('péremption');
  });

  it('programmé : refuse une injection datée avant la validation (et donc avant l’accord du radiologue)', () => {
    const p = validerPreparation(nouvelExamen('programme'), null, MANIP, apres(10), config);
    expect(raisons(() => injecter(p, 40, apres(12), { heure: apres(5) }))[0]).toMatch('précède la validation');
    expect(injecter(p, 40, apres(12), { heure: apres(11) }).statut).toBe('injecte');
  });

  it('programmé : accepte une injection saisie dans la même minute que la validation', () => {
    const p = validerPreparation(nouvelExamen('programme'), null, MANIP, '2026-11-11T10:01:30Z', config);
    const i = enregistrerInjection(p, { heure: '2026-11-11T10:01:00Z', volumeMl: 40, debitMlS: 5, lot: 'L', peremption: null }, MANIP, '2026-11-11T10:01:40Z', config);
    expect(i.statut).toBe('injecte');
  });

  it("garde l'auteur et l'heure de la saisie de l'injection", () => {
    expect(injecter(prepare(), 40).injection).toMatchObject({ par: MANIP, saisiLe: apres(3) });
  });

  it('refuse un examen créé avec un volume injecté déjà rempli (constat n° 6)', () => {
    expect(raisons(() => creerExamen({ id: 'i', numeroExamen: 'I', dossier: dossier('urgence', (d) => { d.injecte = { volumeMl: 999 }; }) }, MANIP, T0, config))[0])
      .toMatch('injection');
  });

  it('accepte une injection antérieure à la saisie (urgence) et un lot manquant, signalé', () => {
    const e = injecter(prepare(), 40, apres(3), { heure: apres(-30), lot: '  ' });
    expect(e.injection?.lot).toBeNull();
    expect(e.journal.at(-1)!.detail).toMatch('lot non renseigné');
  });

  it("signale un produit périmé le jour de l'injection ; le dernier jour reste valable", () => {
    expect(injecter(prepare(), 40, apres(3), { peremption: '2026-11-10' }).injection?.perime).toBe(true);
    expect(injecter(prepare(), 40, apres(3), { peremption: '2026-11-11' }).injection?.perime).toBe(false);
  });

  it("ne s'enregistre qu'après la validation, et une seule fois", () => {
    expect(raisons(() => injecter({ ...nouvelExamen('urgence'), preparation: { quand: T0, par: MANIP, volumeMl: 40, debitMlS: 5, malgreRefus: [] } }, 40))[0])
      .toMatch('après la validation');
    expect(raisons(() => injecter(examenInjecte('urgence'), 40))[0]).toMatch('après la validation');
  });
});

describe('Saisie, annulation, incidents', () => {
  it('la saisie et le mode sont figés après la validation', () => {
    const e = nouvelExamen('urgence');
    expect(raisons(() => modifierDossier(e, dossier('programme'), MANIP, apres(1), config))[0]).toMatch('mode');
    const v = validerPreparation(e, null, MANIP, apres(1), config);
    expect(raisons(() => modifierDossier(v, v.dossier, MANIP, apres(2), config))[0]).toMatch('ne peut plus');
  });

  it("l'annulation est motivée et impossible après l'injection", () => {
    expect(raisons(() => annuler(nouvelExamen('urgence'), '', MANIP, apres(1)))[0]).toMatch('motif');
    const a = annuler(nouvelExamen('urgence'), 'Patient transféré', MANIP, apres(1));
    expect(a.statut).toBe('annule');
    expect(a.annulation?.motif).toBe('Patient transféré');
    expect(raisons(() => annuler(examenInjecte('urgence'), 'x', MANIP, apres(4)))[0]).toMatch('non injecté');
  });

  it('un incident peut être ajouté même après la clôture (réaction retardée), et il est tracé', () => {
    const clos = cloturer(examenInjecte('urgence'), MANIP, apres(4));
    const e = ajouterIncident(clos, 'Urticaire à H+2', RADIO, apres(120));
    expect(e.incidents).toHaveLength(1);
    expect(e.journal.at(-1)).toMatchObject({ action: 'incident', par: RADIO });
    expect(e.journal.at(-1)!.detail).toMatch('après la clôture');
    expect(raisons(() => ajouterIncident(clos, ' ', MANIP, apres(5)))[0]).toMatch('Décrire');
  });

  it('le référent ne réalise pas d’examen', () => {
    expect(() => creerExamen({ id: 'z', numeroExamen: 'Z', dossier: dossier('urgence') }, REFERENT, T0, config)).toThrow(ErreurDroit);
  });
});
