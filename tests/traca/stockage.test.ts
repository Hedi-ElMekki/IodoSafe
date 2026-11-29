// Stockage local (IndexedDB simulée) : premier lancement, PIN, garde-fous du journal, versions,
// restauration, purge (Q27, Q28, Q29).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nouvelleVersion } from '../../src/config/config';
import { COMPTES_DEMO, ErreurDroit, auteurDe } from '../../src/traca/comptes';
import { ajouterIncident, cloturer, creerExamen, enregistrerAvis, enregistrerInjection, validerPreparation } from '../../src/traca/examen';
import { lireSauvegarde, sauvegardeJson } from '../../src/traca/exports';
import { REGLAGES_TECHNIQUES as T } from '../../src/traca/reglages-techniques';
import { Depot, NOM_BASE } from '../../src/traca/stockage';
import { avec, config } from '../aides';
import { MANIP, RADIO, REFERENT, T0, apres, dossier, examenInjecte, nouvelExamen } from './aides-traca';

let depot: Depot;
let n = 0;
beforeEach(async () => {
  depot = new Depot(`test-${++n}`);
  await depot.initialiser(T0);
});
afterEach(async () => {
  await depot.db.delete();
});

const compteDe = async (role: string) => (await depot.listerComptes()).find((c) => c.role === role)!;
const pinDe = (role: string) => COMPTES_DEMO.find((c) => c.role === role)!.pin;

describe('Premier lancement', () => {
  it("n'utilise pas le nom de base de la V1 (« iodosafe », structure différente sur la même adresse)", () => {
    expect(NOM_BASE).not.toBe('iodosafe');
    expect(new Depot().db.name).toBe(NOM_BASE);
  });

  it('installe la configuration par défaut et trois comptes de démonstration, une seule fois', async () => {
    await depot.initialiser(apres(1));
    expect((await depot.configActive()).meta.version).toBe(config.meta.version);
    const comptes = await depot.listerComptes();
    expect(comptes).toHaveLength(COMPTES_DEMO.length);
    expect(comptes.every((c) => c.demo && !JSON.stringify(c).includes(pinDe(c.role)))).toBe(true);
  });
});

describe('PIN', () => {
  it('connecte avec le bon PIN et trace la connexion et l’échec', async () => {
    const m = await compteDe('manipulateur');
    expect((await depot.verifier(m.id, '9999', new Date(T0), 'connexion')).ok).toBe(false);
    expect((await depot.verifier(m.id, pinDe('manipulateur'), new Date(T0), 'connexion')).ok).toBe(true);
    const journal = await depot.journalApp();
    expect(journal.slice(-2).map((j) => j.detail)).toEqual([expect.stringMatching('refusée'), 'Connexion réussie.']);
  });

  it("garde l'attente après trop d'échecs d'une ouverture à l'autre", async () => {
    const m = await compteDe('manipulateur');
    for (let i = 0; i < T.essaisAvantAttente; i++) await depot.verifier(m.id, '9999', new Date(T0), 'connexion');
    const r = await depot.verifier(m.id, pinDe('manipulateur'), new Date(T0), 'connexion');
    expect(r.ok === false && r.raison).toBe('attente');
    // Un collègue n'est pas bloqué (urgence).
    const radio = await compteDe('radiologue');
    expect((await depot.verifier(radio.id, pinDe('radiologue'), new Date(T0), 'connexion')).ok).toBe(true);
  });

  it("l'avis exige un compte radiologue", async () => {
    const m = await compteDe('manipulateur');
    expect((await depot.verifier(m.id, pinDe('manipulateur'), new Date(T0), 'avis', 'radiologue')).ok).toBe(false);
  });

  it('le référent crée un compte et réinitialise un PIN ; un manipulateur ne le peut pas', async () => {
    const c = await depot.creerCompte({ nom: 'Nouvelle Manip', role: 'manipulateur', pin: '864209' }, REFERENT, T0);
    expect((await depot.verifier(c.id, '864209', new Date(T0), 'connexion')).ok).toBe(true);
    await depot.changerPin(c.id, '1928', REFERENT, T0);
    expect((await depot.verifier(c.id, '1928', new Date(T0), 'connexion')).ok).toBe(true);
    await expect(depot.creerCompte({ nom: 'X', role: 'radiologue', pin: '1234' }, MANIP, T0)).rejects.toThrow(ErreurDroit);
    await expect(depot.changerPin(c.id, '1234', MANIP, T0)).rejects.toThrow(ErreurDroit);
    // Chacun peut changer son propre PIN.
    await depot.changerPin(c.id, '5050', auteurDe(c), T0);
  });
});

describe('Examens : garde-fous de traçabilité', () => {
  it('enregistre et relit un examen', async () => {
    const e = examenInjecte('urgence');
    await depot.sauverExamen(e);
    expect(await depot.lireExamen(e.id)).toEqual(e);
  });

  it('refuse un journal réécrit ou raccourci', async () => {
    const e = examenInjecte('urgence');
    await depot.sauverExamen(e);
    const reecrit = { ...e, journal: e.journal.map((j, i) => (i === 0 ? { ...j, detail: 'falsifié' } : j)) };
    await expect(depot.sauverExamen(reecrit)).rejects.toThrow('journal');
    await expect(depot.sauverExamen({ ...e, journal: e.journal.slice(1) })).rejects.toThrow('journal');
    await depot.sauverExamen(ajouterIncident(e, 'Douleur au point de ponction', MANIP, apres(5)));
  });

  it('refuse de réécrire un avis, une injection, ou de faire reculer le statut, même avec une ligne de journal en plus', async () => {
    const e = examenInjecte('urgence', (d) => { d.creatinine.valeur = null; d.creatinine.dateDosage = null; });
    const avis = enregistrerAvis(e, { decision: 'accord', commentaire: '' }, RADIO, apres(5));
    await depot.sauverExamen(avis);
    const plus = (x: typeof avis) => ({ ...x, journal: [...x.journal, { ...x.journal[0], detail: 'ajout' }] });
    await expect(depot.sauverExamen(plus({ ...avis, avis: [{ ...avis.avis[0], decision: 'refus' }] }))).rejects.toThrow('avis réécrit');
    await expect(depot.sauverExamen(plus({ ...avis, injection: { ...avis.injection!, volumeMl: 10 } }))).rejects.toThrow('injection modifié');
    await expect(depot.sauverExamen(plus({ ...avis, statut: 'en_cours' }))).rejects.toThrow('statut');
    await expect(depot.sauverExamen({ ...avis, incidents: [] , modifieLe: apres(9) })).rejects.toThrow('sans ligne de journal');
  });

  it('fige la saisie et son analyse après la validation ; seule l’injection y ajoute le volume injecté (R4)', async () => {
    const e = nouvelExamen('urgence');
    await depot.sauverExamen(e);
    const prep = validerPreparation(e, null, MANIP, apres(1), config);
    await depot.sauverExamen(prep);
    const ligne = { ...prep.journal[0], detail: 'ajout' };
    const falsifie = { ...prep, dossier: { ...prep.dossier, patient: { ...prep.dossier.patient, poidsKg: 200 } }, journal: [...prep.journal, ligne] };
    await expect(depot.sauverExamen(falsifie)).rejects.toThrow('saisie figée');
    await expect(depot.sauverExamen({ ...prep, analyse: { ...prep.analyse, alertes: [] }, journal: [...prep.journal, ligne] })).rejects.toThrow('saisie figée');
    const inj = enregistrerInjection(prep, { heure: apres(2), volumeMl: 45, debitMlS: 5, lot: 'L', peremption: null }, MANIP, apres(3), config);
    await depot.sauverExamen(inj);
    await depot.sauverExamen(cloturer(ajouterIncident(inj, 'RAS', MANIP, apres(4)), MANIP, apres(5)));
  });

  it("refuse un changement d'identité ou une configuration inconnue", async () => {
    const e = examenInjecte('urgence');
    await depot.sauverExamen(e);
    await expect(depot.sauverExamen({ ...e, numeroExamen: 'AUTRE' })).rejects.toThrow('identité');
    await expect(depot.sauverExamen({ ...nouvelExamen('urgence'), configVersion: '7.7.7' })).rejects.toThrow('inconnue');
  });
});

describe('Configuration versionnée', () => {
  const modifiee = () =>
    nouvelleVersion(config, { ...structuredClone(config), metformine: { dureeArretHeures: { ...config.metformine.dureeArretHeures, note: 'relu' } } },
      { auteur: REFERENT.nom, commentaire: 'Note ajoutée', date: '2026-11-11' }).config!;

  it('active une nouvelle version sans effacer l’ancienne (les anciennes fiches restent imprimables)', async () => {
    await depot.enregistrerConfig(modifiee(), REFERENT, T0);
    expect((await depot.configActive()).meta.version).toBe('1.0.1');
    expect((await depot.config('1.0.0'))?.meta.version).toBe('1.0.0');
  });

  it("donne toujours la configuration de l'examen, même après l'activation d'une autre version", async () => {
    const e = nouvelExamen('urgence');
    await depot.enregistrerConfig(modifiee(), REFERENT, T0);
    expect((await depot.configExamen(e)).meta.version).toBe('1.0.0');
    await expect(depot.configExamen({ configVersion: '8.8.8' })).rejects.toThrow('introuvable');
    expect((await depot.versions()).sort()).toEqual(['1.0.0', '1.0.1']);
  });

  it('refuse un manipulateur, un numéro déjà utilisé et une configuration invalide', async () => {
    await expect(depot.enregistrerConfig(modifiee(), MANIP, T0)).rejects.toThrow(ErreurDroit);
    await depot.enregistrerConfig(modifiee(), REFERENT, T0);
    await expect(depot.enregistrerConfig(modifiee(), REFERENT, T0)).rejects.toThrow('existe déjà');
    const invalide = { ...modifiee(), meta: { ...modifiee().meta, version: '1.0.2', auteur: '' } };
    await expect(depot.enregistrerConfig(invalide, REFERENT, T0)).rejects.toThrow('refusée');
  });
});

describe('Restauration et purge', () => {
  it('restaure les examens absents sans écraser ceux de la tablette', async () => {
    const a = examenInjecte('urgence');
    const b = nouvelExamen('programme');
    await depot.sauverExamen(a);
    const modifieSurTablette = ajouterIncident(a, 'Incident local', MANIP, apres(5));
    await depot.sauverExamen(modifieSurTablette);
    const { sauvegarde } = lireSauvegarde(sauvegardeJson([a, b], [config], MANIP, T0), new Set());
    expect(await depot.restaurer(sauvegarde!, REFERENT, apres(6))).toEqual({ examens: 1, configs: 0, ignores: 1 });
    expect(await depot.lireExamen(a.id)).toEqual(modifieSurTablette);
    await expect(depot.restaurer(sauvegarde!, MANIP, apres(6))).rejects.toThrow(ErreurDroit);
  });

  it('refuse toute purge tant que la durée de conservation n’est pas fixée (Q29)', async () => {
    const clos = cloturer(examenInjecte('urgence'), MANIP, apres(4));
    await depot.sauverExamen(clos);
    await expect(depot.purger([clos.id], REFERENT, apres(10_000_000))).rejects.toThrow('non fixée');
  });

  it('purge uniquement ce qui est clôturé ou annulé ET hors délai, vérifié en base, et le trace', async () => {
    const avecDuree = nouvelleVersion(config, avec((c) => { c.application.conservationJours.valeur = 30; }),
      { auteur: REFERENT.nom, commentaire: 'Durée fixée', date: '2026-11-11' }).config!;
    await depot.enregistrerConfig(avecDuree, REFERENT, T0);
    const clos = cloturer(examenInjecte('urgence'), MANIP, apres(4));
    const ouvert = nouvelExamen('urgence');
    await depot.sauverExamen(clos);
    await depot.sauverExamen(ouvert);
    const dans40j = new Date(new Date(T0).getTime() + 40 * 86_400_000).toISOString();
    await expect(depot.purger([ouvert.id], REFERENT, dans40j)).rejects.toThrow('non clôturé');
    await expect(depot.purger([clos.id], REFERENT, apres(60))).rejects.toThrow('durée de conservation');
    await expect(depot.purger([clos.id], MANIP, dans40j)).rejects.toThrow(ErreurDroit);
    await depot.purger([clos.id], REFERENT, dans40j);
    expect(await depot.lireExamen(clos.id)).toBeUndefined();
    expect(await depot.lireExamen(ouvert.id)).toBeDefined();
    expect((await depot.journalApp()).at(-1)!.detail).toMatch(clos.numeroExamen);
  });

  it('refuse une restauration dont une version porte le même numéro avec un autre contenu', async () => {
    const ici = nouvelleVersion(config, avec((c) => { c.dose.toleranceEcartPct.valeur = 5; }),
      { auteur: 'A', commentaire: 'Tablette A', date: '2026-11-11' }).config!;
    const ailleurs = nouvelleVersion(config, avec((c) => { c.dose.toleranceEcartPct.valeur = 20; }),
      { auteur: 'B', commentaire: 'Tablette B', date: '2026-11-11' }).config!;
    await depot.enregistrerConfig(ici, REFERENT, T0);
    const b1 = creerExamen({ id: 'b1', numeroExamen: 'B1', dossier: dossier('urgence') }, MANIP, T0, ailleurs);
    const { sauvegarde, erreurs } = lireSauvegarde(sauvegardeJson([b1], [config, ailleurs], MANIP, T0), new Set());
    expect(erreurs).toEqual([]);
    await expect(depot.restaurer(sauvegarde!, REFERENT, apres(1))).rejects.toThrow('contenu différent');
    expect(await depot.lireExamen('b1')).toBeUndefined();
  });

  it('mémorise la dernière sauvegarde', async () => {
    expect(await depot.derniereSauvegarde()).toBeNull();
    await depot.marquerSauvegarde(MANIP, apres(1), 2);
    expect(await depot.derniereSauvegarde()).toBe(apres(1));
  });
});
