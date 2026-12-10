// Exports CSV / JSON, import de configuration, rappel de sauvegarde, conservation (Q28, Q29).
import { describe, expect, it } from 'vitest';
import { ErreurDroit } from '../../src/traca/comptes';
import { ajouterIncident, annuler, cloturer, creerExamen, validerPreparation } from '../../src/traca/examen';
import {
  configJson, dateLocale, examensAPurger, historiqueCsv, lireSauvegarde, preparerImportConfig, rappelSauvegarde, sauvegardeJson,
} from '../../src/traca/exports';
import { avec, config } from '../aides';
import { MANIP, REFERENT, T0, apres, dossier, examenInjecte, nouvelExamen } from './aides-traca';

const configs = new Map([[config.meta.version, config]]);
const injecterGrossesse = () => examenInjecte('urgence', (d) => { d.patient.sexe = 'F'; d.antecedents.grossessePossible = true; });
const jour = (j: number) => new Date(new Date(T0).getTime() + j * 86_400_000);

describe('Historique CSV', () => {
  const csv = historiqueCsv([cloturer(examenInjecte('urgence'), MANIP, apres(4))], configs);
  const [entete, ligne] = csv.replace('﻿', '').split('\r\n');
  const cellules = ligne.split(';');
  const col = (nom: string) => cellules[entete.split(';').indexOf(nom)];

  it('exporte la clairance sans estimation tant que la méthode n’est pas confirmée', () => {
    const examen = examenInjecte('urgence', (d) => { d.creatinine.clairanceCockcroft = 29; });
    const texte = historiqueCsv([examen], configs);
    const [titres, valeurs] = texte.replace('﻿', '').split('\r\n').map((l) => l.split(';'));
    expect(valeurs[titres.indexOf('Clairance de la créatinine (mL/min)')]).toBe('29');
    expect(valeurs[titres.indexOf('Créatinine estimée indicative (µmol/L)')]).toBe('');
  });

  it('est lisible par un tableur français : BOM, « ; », virgule décimale, CRLF', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(col('Iode proposé (gI)')).toBe('14,8');
  });

  it('contient les données de traçabilité : lot, volumes proposé / choisi / injecté, débit, anticoagulation, version', () => {
    expect(col('Lot')).toBe('LOT-A1');
    expect(col('Volume proposé (mL)')).toBe('40');
    expect(col('Volume choisi (mL)')).toBe('40');
    expect(col('Volume injecté (mL)')).toBe('40');
    expect(col('Débit injecté (mL/s)')).toBe('5');
    expect(col('Anticoagulation')).toBe('oui');
    expect(col('Version configuration')).toBe('1.0.0');
    expect(col('Statut')).toBe('Clôturé');
    expect(col('Clôturé par')).toBe(MANIP.nom);
  });

  it('neutralise les formules et protège les guillemets et les « ; »', () => {
    const piege = creerExamen({ id: 'p', numeroExamen: '=HYPERLINK("x";"y")', dossier: dossier('urgence') }, MANIP, T0, config);
    const l = historiqueCsv([piege], configs).split('\r\n')[1];
    expect(l.startsWith(`"'=HYPERLINK(""x"";""y"")"`)).toBe(true);
    for (const piege2 of [' =1+1', '\uFF1D1+1', '-2+3', '@SUM(A1)']) {
      const e = creerExamen({ id: 'q', numeroExamen: piege2, dossier: dossier('urgence') }, MANIP, T0, config);
      // Le numéro est enregistré sans les espaces de tête : c'est la valeur nettoyée qui est neutralisée.
      expect(historiqueCsv([e], configs).split('\r\n')[1].startsWith(`'${piege2.trim()}`)).toBe(true);
    }
  });

  it("donne l'iode choisi, l'auteur de la saisie de l'injection et les incidents datés et signés", () => {
    const e = ajouterIncident(examenInjecte('urgence'), 'Douleur', MANIP, apres(5));
    const [ent, li] = historiqueCsv([e], configs).replace('\uFEFF', '').split('\r\n');
    const c = (nom: string) => li.split(';')[ent.split(';').indexOf(nom)];
    expect(c('Iode choisi (gI)')).toBe('14,8');
    expect(c('Injection saisie par')).toBe(MANIP.nom);
    expect(c('Incidents')).toMatch(`${MANIP.nom} : Douleur`);
  });
});

describe('Sauvegarde JSON restaurable', () => {
  const examens = [examenInjecte('urgence'), nouvelExamen('programme')];

  it('se relit à l’identique', () => {
    const texte = sauvegardeJson(examens, [config], MANIP, T0);
    const { sauvegarde, erreurs } = lireSauvegarde(texte, new Set());
    expect(erreurs).toEqual([]);
    expect(sauvegarde!.examens).toEqual(examens);
    expect(sauvegarde!.exportePar).toEqual(MANIP);
  });

  it('refuse un fichier qui n’est pas une sauvegarde, abîmé, ou sans la configuration de ses examens', () => {
    expect(lireSauvegarde('pas du json', new Set()).erreurs[0]).toMatch('illisible');
    expect(lireSauvegarde('{"format":"autre"}', new Set()).erreurs[0]).toMatch("n'est pas une sauvegarde");
    const s = JSON.parse(sauvegardeJson(examens, [config], MANIP, T0));
    delete s.examens[0].journal;
    expect(lireSauvegarde(JSON.stringify(s), new Set()).erreurs[0]).toMatch('journal invalide');
    // La configuration de chaque examen doit être dans le fichier, même si la tablette a ce numéro (R2).
    const sansConfig = sauvegardeJson(examens, [], MANIP, T0);
    expect(lireSauvegarde(sansConfig, new Set()).erreurs[0]).toMatch('absente du fichier');
    expect(lireSauvegarde(sansConfig, new Set(['1.0.0'])).erreurs[0]).toMatch('absente du fichier');
  });

  it('refuse un examen forgé qui casserait l’interface ou fausserait la trace (constat n° 1)', () => {
    const forge = { id: 'f', numeroExamen: 'F', statut: 'cloture', mode: 'urgence', journal: [], avis: [], incidents: [], dossier: {}, analyse: {},
      creePar: {}, creeLe: T0, modifieLe: T0, configVersion: '1.0.0' };
    const texte = (e: unknown) => JSON.stringify({ ...JSON.parse(sauvegardeJson([], [config], MANIP, T0)), examens: [e] });
    expect(lireSauvegarde(texte(forge), new Set()).sauvegarde).toBeNull();
    const vrai = JSON.parse(JSON.stringify(examenInjecte('urgence')));
    expect(lireSauvegarde(texte(vrai), new Set()).erreurs).toEqual([]);
    expect(lireSauvegarde(texte({ ...vrai, dossier: {} }), new Set()).erreurs[0]).toMatch('saisie illisible');
    expect(lireSauvegarde(texte({ ...vrai, statut: 'cloture' }), new Set()).erreurs[0]).toMatch('clôture incohérente');
    expect(lireSauvegarde(texte({ ...vrai, injection: null }), new Set()).erreurs[0]).toMatch('injection incohérente');
    expect(lireSauvegarde(texte({ ...vrai, analyse: { ...vrai.analyse, alertes: null } }), new Set()).erreurs[0]).toMatch('analyse invalide');
    expect(lireSauvegarde(texte({ ...vrai, journal: vrai.journal.slice(1) }), new Set()).erreurs[0]).toMatch('création');
  });

  it('relit une vraie sauvegarde avec les six statuts, dont « annulé après préparation » (R1)', () => {
    const prog = nouvelExamen('programme');
    const tous = [
      prog,
      validerPreparation(nouvelExamen('urgence'), null, MANIP, apres(1), config),
      examenInjecte('programme'),
      cloturer(examenInjecte('urgence'), MANIP, apres(4)),
      annuler(nouvelExamen('urgence'), 'Patient transféré', MANIP, apres(1)),
      annuler(validerPreparation(prog, null, MANIP, apres(1), config), 'Patient parti', MANIP, apres(2)),
    ];
    expect(new Set(tous.map((e) => e.statut)).size).toBe(5);
    const { sauvegarde, erreurs } = lireSauvegarde(sauvegardeJson(tous, [config], MANIP, T0), new Set());
    expect(erreurs).toEqual([]);
    expect(sauvegarde!.examens).toHaveLength(tous.length);
  });

  it('refuse une sauvegarde dont les alertes enregistrées ne sont pas celles du moteur (R3)', () => {
    const g = injecterGrossesse();
    const texte = (e: unknown) => JSON.stringify({ ...JSON.parse(sauvegardeJson([], [config], MANIP, T0)), examens: [e] });
    expect(lireSauvegarde(texte(g), new Set()).erreurs).toEqual([]);
    const falsifie = { ...JSON.parse(JSON.stringify(g)), analyse: { ...g.analyse, alertes: [] } };
    expect(lireSauvegarde(texte(falsifie), new Set()).erreurs[0]).toMatch('trace altérée');
    expect(lireSauvegarde(texte({ ...g, statut: 'toString' }), new Set()).erreurs[0]).toMatch('statut');
  });

  it('accepte, avec un avertissement, une sauvegarde relue dans un autre fuseau horaire (régression R3)', () => {
    const tzAvant = process.env.TZ;
    try {
      // Créé à 00:30 le 18 à Tunis (23:30 le 17 en UTC) : la validité de 7 jours de la créatinine du 10
      // n'est pas jugée le même jour selon le fuseau.
      process.env.TZ = 'Africa/Tunis';
      const e = creerExamen({ id: 'tz', numeroExamen: 'TZ', dossier: dossier('urgence', (d) => { d.creatinine.dateDosage = '2026-11-10'; }) },
        MANIP, '2026-11-17T23:30:00Z', config);
      const texte = sauvegardeJson([e], [config], MANIP, T0);
      expect(lireSauvegarde(texte, new Set()).avertissements).toEqual([]);
      process.env.TZ = 'UTC';
      const r = lireSauvegarde(texte, new Set());
      expect(r.erreurs).toEqual([]);
      expect(r.avertissements[0]).toMatch('fuseau horaire');
      expect(r.sauvegarde!.examens[0]).toEqual(e);
    } finally {
      process.env.TZ = tzAvant;
    }
  });

  it('refuse une configuration invalide dans la sauvegarde', () => {
    const mauvaise = avec((c) => { c.renal.seuilVeineuxOuSecondPassage.valeur = null; });
    expect(lireSauvegarde(sauvegardeJson([], [mauvaise], MANIP, T0), new Set()).erreurs[0]).toMatch('invalide');
  });
});

describe('Import de configuration par le référent', () => {
  const maintenant = new Date(T0);

  it('crée la version suivante, signée par le référent, en gardant la trace du fichier', () => {
    const fichier = avec((c) => { c.application.rappelSauvegardeJours.valeur = 3; c.meta.version = '9.9.9'; });
    const r = preparerImportConfig(configJson(fichier), config, REFERENT, maintenant);
    expect(r.erreurs).toEqual([]);
    expect(r.config!.meta).toMatchObject({ version: '1.0.1', auteur: REFERENT.nom, date: dateLocale(maintenant) });
    expect(r.config!.meta.commentaire).toMatch('version 9.9.9');
    expect(r.config!.application.rappelSauvegardeJours.valeur).toBe(3);
  });

  it('refuse un fichier illisible, une configuration invalide, ou identique à l’active', () => {
    expect(preparerImportConfig('{', config, REFERENT, maintenant).erreurs[0]).toMatch('illisible');
    const invalide = avec((c) => { c.dose.toleranceEcartPct.valeur = -1; });
    expect(preparerImportConfig(configJson(invalide), config, REFERENT, maintenant).config).toBeNull();
    expect(preparerImportConfig(configJson(config), config, REFERENT, maintenant).erreurs[0]).toMatch('Aucune modification');
  });

  it('saute les numéros déjà pris sur la tablette (version restaurée d’une autre tablette)', () => {
    const fichier = avec((c) => { c.application.rappelSauvegardeJours.valeur = 3; });
    const r = preparerImportConfig(configJson(fichier), config, REFERENT, maintenant, ['1.0.0', '1.0.1', '1.0.2']);
    expect(r.config!.meta.version).toBe('1.0.3');
  });

  it("est réservé au référent", () => {
    expect(() => preparerImportConfig(configJson(config), config, MANIP, maintenant)).toThrow(ErreurDroit);
  });
});

describe('Rappel de sauvegarde (Q28, délai configuré)', () => {
  const delai = config.application.rappelSauvegardeJours.valeur!;
  const e = [{ modifieLe: T0 }];

  it('ne rappelle rien sans examen, ni avant le délai', () => {
    expect(rappelSauvegarde([], null, jour(delai * 2), config).du).toBe(false);
    expect(rappelSauvegarde(e, null, jour(delai - 1), config).du).toBe(false);
  });

  it('rappelle au délai, compté depuis le plus ancien examen non sauvegardé', () => {
    const r = rappelSauvegarde(e, null, jour(delai), config);
    expect(r.du).toBe(true);
    expect(r.message).toMatch('aucune sauvegarde');
  });

  it('compte depuis la dernière sauvegarde, et se tait si rien n’a changé depuis', () => {
    const sauvegarde = jour(1).toISOString();
    expect(rappelSauvegarde(e, sauvegarde, jour(delai * 3), config).du).toBe(false);
    const modifie = [{ modifieLe: jour(2).toISOString() }];
    expect(rappelSauvegarde(modifie, sauvegarde, jour(delai), config).du).toBe(false);
    expect(rappelSauvegarde(modifie, sauvegarde, jour(delai + 1), config).du).toBe(true);
  });
});

describe('Conservation (Q29 : durée à fixer avec le DPO)', () => {
  it('ne propose aucune suppression tant que la durée est vide', () => {
    expect(config.application.conservationJours.valeur).toBeNull();
    expect(examensAPurger([cloturer(examenInjecte('urgence'), MANIP, apres(4))], jour(10_000), config)).toBeNull();
  });

  it('ne propose que les examens clôturés ou annulés plus anciens que la durée', () => {
    const c = avec((x) => { x.application.conservationJours.valeur = 100; x.application.conservationJours.statut = 'a_valider'; });
    const clos = cloturer(examenInjecte('urgence'), MANIP, apres(4));
    const ouvert = examenInjecte('urgence');
    expect(examensAPurger([clos, ouvert], jour(100), c)).toEqual([]);
    expect(examensAPurger([clos, ouvert], jour(101), c)).toEqual([clos]);
  });
});
