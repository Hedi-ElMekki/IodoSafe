// Stockage local sur la tablette (Q28) : IndexedDB via Dexie. Rien ne quitte l'appareil, sauf par un
// export volontaire. Les règles (droits, circuit de validation) sont dans comptes.ts et examen.ts ;
// ce fichier enregistre, relit, et refuse ce qui casserait la traçabilité (journal réécrit, version
// de configuration écrasée).

import Dexie, { type EntityTable } from 'dexie';
import { CONFIG_PAR_DEFAUT, canonique, controlerConfig, versionSuivante } from '../config/config';
import protocolesInitiaux from '../config/protocoles-initiaux.json';
import { REGLES_CLINIQUES, ecrireRegle, lireRegle } from '../config/regles-cliniques';
import type { ConfigClinique } from '../config/types';
import {
  type Auteur, type Compte, COMPTES_DEMO, type ResultatPin, type Role, auteurDe, empreinteDuPin, exigerDroit,
  nouveauCompte, verifierPin,
} from './comptes';
import type { Examen, StatutExamen } from './examen';
import { type Sauvegarde, examensAPurger } from './exports';

/** Une version de configuration enregistrée (jamais modifiée ni supprimée). */
export interface VersionConfig {
  version: string;
  config: ConfigClinique;
  enregistreeLe: string;
  par: Auteur | null;
}

/** Journal de l'application : connexions, configuration, comptes, exports, restaurations, purges. */
export interface EvenementApp {
  n?: number;
  quand: string;
  par: Auteur | null;
  action: string;
  detail: string;
}

interface Reglage {
  cle: 'configActive' | 'derniereSauvegarde' | 'migrationSpecFinale';
  valeur: string;
}

class Base extends Dexie {
  comptes!: EntityTable<Compte, 'id'>;
  examens!: EntityTable<Examen, 'id'>;
  configs!: EntityTable<VersionConfig, 'version'>;
  reglages!: EntityTable<Reglage, 'cle'>;
  journal!: EntityTable<EvenementApp, 'n'>;

  constructor(nom: string) {
    super(nom);
    this.version(1).stores({
      comptes: 'id, role',
      examens: 'id, numeroExamen, statut, creeLe, modifieLe',
      configs: 'version',
      reglages: 'cle',
      journal: '++n, quand, action',
    });
  }
}

/** Nom de la base IndexedDB de la 2.0. */
export const NOM_BASE = 'iodosafe-2';

const memeJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Ordre des statuts : un examen n'avance que dans ce sens. L'annulation, possible jusqu'à la
 * préparation, se range au niveau de la préparation. */
const ORDRE: StatutExamen[] = ['en_cours', 'prepare', 'injecte', 'cloture'];
const rang = (s: StatutExamen) => ORDRE.indexOf(s === 'annule' ? 'prepare' : s);

/**
 * Ce qui changerait la trace d'un examen déjà enregistré : listes en ajout seul (journal, avis,
 * incidents), données figées une fois remplies (préparation, injection, clôture, annulation),
 * identité (numéro, création, auteur, mode, version de configuration), statut qui recule.
 */
function atteintesTrace(avant: Examen, apres: Examen): string[] {
  const r: string[] = [];
  for (const liste of ['journal', 'avis', 'incidents'] as const) {
    const a = avant[liste] as unknown[];
    const b = apres[liste] as unknown[];
    if (b.length < a.length || !memeJson(b.slice(0, a.length), a)) r.push(`${liste} réécrit`);
  }
  for (const champ of ['preparation', 'injection', 'cloture', 'annulation'] as const) {
    if (avant[champ] !== null && !memeJson(avant[champ], apres[champ])) r.push(`${champ} modifié`);
  }
  if (avant.complementInjection && !memeJson(avant.complementInjection, apres.complementInjection)) r.push('complément d’injection modifié');
  for (const champ of ['numeroExamen', 'creeLe', 'creePar', 'mode', 'configVersion'] as const) {
    if (!memeJson(avant[champ], apres[champ])) r.push(`identité modifiée (${champ})`);
  }
  if (avant.statut === 'annule' || avant.statut === 'cloture' ? apres.statut !== avant.statut : rang(apres.statut) < rang(avant.statut)) {
    r.push('statut revenu en arrière');
  }
  // Après la validation, la saisie et son analyse sont figées. Seule l'étape « injection » y ajoute le
  // volume injecté (et refait l'analyse à son heure).
  if (avant.statut !== 'en_cours') {
    const etapeInjection = avant.injection === null && apres.injection !== null;
    const sansInjection = (d: Examen['dossier']) => ({ ...d, injecte: null, maintenant: '' });
    const dossierOk = etapeInjection ? memeJson(sansInjection(avant.dossier), sansInjection(apres.dossier)) : memeJson(avant.dossier, apres.dossier);
    if (!dossierOk || (!etapeInjection && !memeJson(avant.analyse, apres.analyse))) r.push('saisie figée modifiée');
  }
  if (apres.journal.length === avant.journal.length && !memeJson(avant, apres)) r.push('modification sans ligne de journal');
  return r;
}

export class Depot {
  readonly db: Base;

  /**
   * Nom propre à la 2.0 : la V1 (même adresse localhost) utilise une base « iodosafe » de structure
   * différente, que Dexie refuse de convertir (« UpgradeError: Not yet support for changing primary
   * key »). Un nom distinct évite le conflit et laisse les données de la V1 intactes.
   */
  constructor(nom = NOM_BASE) {
    this.db = new Base(nom);
  }

  /** Premier lancement : configuration par défaut 1.0.0 et trois comptes de démonstration (Q27). */
  async initialiser(maintenant: string): Promise<void> {
    if ((await this.db.configs.count()) === 0) {
      await this.db.transaction('rw', this.db.configs, this.db.reglages, this.db.journal, async () => {
        if ((await this.db.configs.count()) > 0) return;
        const config = structuredClone(CONFIG_PAR_DEFAUT);
        await this.db.configs.add({ version: config.meta.version, config, enregistreeLe: maintenant, par: null });
        await this.db.reglages.put({ cle: 'configActive', valeur: config.meta.version });
        await this.noter(null, maintenant, 'configuration', `Configuration initiale ${config.meta.version} installée.`);
      });
    }
    if ((await this.db.comptes.count()) === 0) {
      // Les empreintes se calculent hors transaction (Web Crypto est asynchrone).
      const comptes = await Promise.all(COMPTES_DEMO.map((c) => nouveauCompte({ ...c, demo: true }, maintenant)));
      await this.db.transaction('rw', this.db.comptes, this.db.journal, async () => {
        if ((await this.db.comptes.count()) > 0) return;
        await this.db.comptes.bulkAdd(comptes);
        await this.noter(null, maintenant, 'comptes', 'Trois comptes de démonstration créés (PIN dans le README).');
      });
    }
  }

  /** Mise à jour unique : l'ancienne configuration reste disponible pour les anciens dossiers. */
  async activerSpecificationsFinales(maintenant: string): Promise<void> {
    await this.db.transaction('rw', this.db.configs, this.db.reglages, this.db.journal, async () => {
      if (await this.db.reglages.get('migrationSpecFinale')) return;
      const ancienne = await this.configActive();
      const config = structuredClone(ancienne);
      config.protocolesExamens ??= { valeur: structuredClone(protocolesInitiaux.protocoles) as import('../config/types').ProtocoleExamen[], unite: '', statut: 'a_valider', origine: protocolesInitiaux.origine };
      config.egfr.formuleAdulte = { ...config.egfr.formuleAdulte, valeur: '2021', statut: 'a_valider', origine: 'Spécification finale §4.2 ; choix de l’équipe, à confirmer avec le laboratoire.' };
      let version = versionSuivante(ancienne.meta.version);
      while (await this.db.configs.get(version)) version = versionSuivante(version);
      config.meta = { version, date: maintenant.split('T')[0], auteur: 'Mise à jour du prototype', commentaire: 'Spécification finale : protocoles à valider et CKD-EPI 2021. Données fictives uniquement.' };
      const { erreurs } = controlerConfig(config);
      if (erreurs.length) throw new Error(`Mise à jour de configuration refusée : ${erreurs.join(' ')}`);
      await this.db.configs.add({ version, config, enregistreeLe: maintenant, par: null });
      await this.db.reglages.put({ cle: 'configActive', valeur: version });
      await this.db.reglages.put({ cle: 'migrationSpecFinale', valeur: version });
      await this.noter(null, maintenant, 'configuration', `Spécifications finales activées en version ${version} ; ancienne version ${ancienne.meta.version} conservée.`);
    });
  }

  /** Ajoute les nouveaux protocoles sans modifier les protocoles ni les examens existants. */
  async ajouterProtocolesInitiaux(maintenant: string): Promise<void> {
    await this.db.transaction('rw', this.db.configs, this.db.reglages, this.db.journal, async () => {
      const ancienne = await this.configActive();
      const config = structuredClone(ancienne);
      const liste = config.protocolesExamens?.valeur;
      if (!liste) return;
      const ajouts = protocolesInitiaux.protocoles.filter((p) => !liste.some((x) => x.id === p.id));
      if (!ajouts.length) return;
      liste.push(...structuredClone(ajouts) as import('../config/types').ProtocoleExamen[]);
      let version = versionSuivante(ancienne.meta.version);
      while (await this.db.configs.get(version)) version = versionSuivante(version);
      config.meta = { version, date: maintenant.split('T')[0], auteur: 'Mise à jour du prototype', commentaire: 'Ajout de protocoles de démonstration à valider.' };
      const { erreurs } = controlerConfig(config);
      if (erreurs.length) throw new Error(`Ajout de protocoles refusé : ${erreurs.join(' ')}`);
      await this.db.configs.add({ version, config, enregistreeLe: maintenant, par: null });
      await this.db.reglages.put({ cle: 'configActive', valeur: version });
      await this.noter(null, maintenant, 'configuration', `Protocoles ajoutés en version ${version} : ${ajouts.map((p) => p.nom).join(', ')}.`);
    });
  }

  noter(par: Auteur | null, quand: string, action: string, detail: string) {
    return this.db.journal.add({ quand, par, action, detail });
  }

  journalApp(): Promise<EvenementApp[]> {
    return this.db.journal.orderBy('n').toArray();
  }

  // ---------- Comptes ----------

  async listerComptes(): Promise<Compte[]> {
    return (await this.db.comptes.toArray()).filter((c) => c.actif).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }

  /**
   * Vérifie le PIN d'un compte et enregistre le résultat (compteur d'échecs). `motif` dit pourquoi :
   * connexion, ou avis du radiologue (PIN redemandé au moment de valider, Q27).
   */
  async verifier(id: string, pin: string, maintenant: Date, motif: 'connexion' | 'avis', roleAttendu?: Role): Promise<ResultatPin> {
    const compte = await this.db.comptes.get(id);
    if (!compte) throw new Error('Compte introuvable.');
    if (roleAttendu && compte.role !== roleAttendu) {
      return { ok: false, raison: 'inactif', compte, message: "Ce compte n'a pas le rôle requis." };
    }
    const r = await verifierPin(compte, pin, maintenant);
    await this.db.comptes.put(r.compte);
    const quand = maintenant.toISOString();
    const libelle = motif === 'connexion' ? 'Connexion' : 'PIN pour avis';
    if (r.ok) await this.noter(auteurDe(compte), quand, motif, `${libelle} réussie.`);
    else if (r.raison !== 'attente') await this.noter(auteurDe(compte), quand, motif, `${libelle} refusée : ${r.message}`);
    return r;
  }

  async creerCompte(infos: { nom: string; role: Role; pin: string }, par: Auteur, maintenant: string): Promise<Compte> {
    exigerDroit(par, 'gerer_comptes');
    const compte = await nouveauCompte(infos, maintenant);
    await this.db.transaction('rw', this.db.comptes, this.db.journal, async () => {
      await this.db.comptes.add(compte);
      await this.noter(par, maintenant, 'comptes', `Compte créé : ${compte.nom} (${compte.role}).`);
    });
    return compte;
  }

  async changerPin(id: string, pin: string, par: Auteur, maintenant: string): Promise<void> {
    // Chacun change son propre PIN ; le référent peut réinitialiser celui des autres.
    if (par.id !== id) exigerDroit(par, 'gerer_comptes');
    const compte = await this.db.comptes.get(id);
    if (!compte) throw new Error('Compte introuvable.');
    const maj: Compte = { ...compte, ...(await empreinteDuPin(pin)), echecs: 0, attenteJusqua: null };
    await this.db.transaction('rw', this.db.comptes, this.db.journal, async () => {
      await this.db.comptes.put(maj);
      await this.noter(par, maintenant, 'comptes', `PIN modifié : ${compte.nom}.`);
    });
  }

  // ---------- Configuration versionnée ----------

  async configActive(): Promise<ConfigClinique> {
    const r = await this.db.reglages.get('configActive');
    const v = r && (await this.db.configs.get(r.valeur));
    if (!v) throw new Error('Configuration active introuvable : relancer l’application.');
    return v.config;
  }

  async config(version: string): Promise<ConfigClinique | null> {
    return (await this.db.configs.get(version))?.config ?? null;
  }

  /** Configuration d'un examen : toujours SA version, même si le référent en a activé une autre depuis. */
  async configExamen(e: Pick<Examen, 'configVersion'>): Promise<ConfigClinique> {
    const c = await this.config(e.configVersion);
    if (!c) throw new Error(`Configuration ${e.configVersion} de l'examen introuvable.`);
    return c;
  }

  async versions(): Promise<string[]> {
    return (await this.db.configs.toCollection().primaryKeys()) as string[];
  }

  async toutesConfigs(): Promise<ConfigClinique[]> {
    return (await this.db.configs.toArray()).map((v) => v.config);
  }

  /**
   * Enregistre une nouvelle version (issue de `nouvelleVersion` ou d'un import) et l'active.
   * Seul le référent ; un numéro déjà utilisé est refusé (une version ne s'écrase jamais).
   */
  async enregistrerConfig(config: ConfigClinique, par: Auteur, maintenant: string, versionDeDepart?: string): Promise<void> {
    if (par.role === 'radiologue') exigerDroit(par, 'modifier_config_clinique');
    else exigerDroit(par, 'modifier_config');
    const { erreurs } = controlerConfig(config);
    if (erreurs.length > 0) throw new Error(`Configuration refusée : ${erreurs.join(' ')}`);
    await this.db.transaction('rw', this.db.configs, this.db.reglages, this.db.journal, async () => {
      if (par.role === 'radiologue') {
        const active = await this.configActive();
        if (versionDeDepart !== active.meta.version) throw new Error('La configuration active a changé : rechargez les paramètres avant de modifier.');
        const comparaison = structuredClone(active);
        for (const r of REGLES_CLINIQUES) {
          const ancien = lireRegle(active, r.chemin);
          const nouveau = lireRegle(config, r.chemin);
          if (nouveau.unite !== ancien.unite) throw new Error('Les unités des règles ne peuvent pas être modifiées.');
          ecrireRegle(comparaison, r.chemin, nouveau);
        }
        if (config.creatinine.seuilEstimeAlerteUmolL) {
          if (config.creatinine.seuilEstimeAlerteUmolL.unite !== 'µmol/L') throw new Error('Unité du seuil de créatinine estimée invalide.');
          comparaison.creatinine.seuilEstimeAlerteUmolL = config.creatinine.seuilEstimeAlerteUmolL;
        }
        if (canonique({ ...comparaison, meta: null, protocolesExamens: null }) !== canonique({ ...config, meta: null, protocolesExamens: null })) {
          throw new Error('Le radiologue ne peut modifier que les protocoles et règles cliniques autorisés.');
        }
        const ancien = active.protocolesExamens?.valeur ?? protocolesInitiaux.protocoles;
        const identites = (ps: typeof ancien) => ps.map((p) => ({ id: p.id, nom: p.nom, statut: p.statut, concentrationSupposee: p.concentrationSupposee ?? false }));
        if (config.protocolesExamens && (!config.protocolesExamens.valeur || canonique(identites(ancien)) !== canonique(identites(config.protocolesExamens.valeur)))) {
          throw new Error('Les protocoles prédéfinis ne peuvent pas être ajoutés, supprimés ou renommés.');
        }
        if (active.protocolesExamens && !config.protocolesExamens) throw new Error('Les protocoles ne peuvent pas être supprimés.');
      }
      if (await this.db.configs.get(config.meta.version)) throw new Error(`La version ${config.meta.version} existe déjà.`);
      await this.db.configs.add({ version: config.meta.version, config, enregistreeLe: maintenant, par });
      await this.db.reglages.put({ cle: 'configActive', valeur: config.meta.version });
      await this.noter(par, maintenant, 'configuration', `Version ${config.meta.version} enregistrée et activée : ${config.meta.commentaire}`);
    });
  }

  // ---------- Examens ----------

  listerExamens(): Promise<Examen[]> {
    return this.db.examens.orderBy('creeLe').reverse().toArray();
  }

  lireExamen(id: string): Promise<Examen | undefined> {
    return this.db.examens.get(id);
  }

  /**
   * Enregistre un examen. Garde-fou de traçabilité : voir `atteintesTrace` (ce qui est enregistré ne
   * se réécrit pas, ne fait que s'allonger, et toute modification ajoute une ligne au journal).
   */
  async sauverExamen(e: Examen): Promise<void> {
    await this.db.transaction('rw', this.db.examens, this.db.configs, this.db.reglages, async () => {
      const avant = await this.db.examens.get(e.id);
      if (!(await this.db.configs.get(e.configVersion))) throw new Error(`Configuration ${e.configVersion} inconnue.`);
      if (avant) {
        if (!avant.dossier.parcoursActualise && await this.db.reglages.get('migrationSpecFinale')) throw new Error('Ancien examen : consultation en lecture seule.');
        const atteintes = atteintesTrace(avant, e);
        if (atteintes.length > 0) throw new Error(`Enregistrement refusé, la trace serait altérée : ${atteintes.join(', ')}.`);
      }
      await this.db.examens.put(e);
    });
  }

  // ---------- Sauvegarde, restauration, purge ----------

  async derniereSauvegarde(): Promise<string | null> {
    return (await this.db.reglages.get('derniereSauvegarde'))?.valeur ?? null;
  }

  async marquerSauvegarde(par: Auteur, maintenant: string, nombre: number): Promise<void> {
    await this.db.transaction('rw', this.db.reglages, this.db.journal, async () => {
      await this.db.reglages.put({ cle: 'derniereSauvegarde', valeur: maintenant });
      await this.noter(par, maintenant, 'export', `Sauvegarde JSON exportée (${nombre} examen(s)).`);
    });
  }

  /**
   * Restaure une sauvegarde déjà contrôlée (`lireSauvegarde`) : ajoute les configurations et les
   * examens absents, n'écrase jamais ce qui existe (la tablette fait foi). Si une version de
   * configuration porte le même numéro qu'ici avec un autre contenu (deux tablettes modifiées chacune
   * de leur côté), tout est refusé : un examen serait sinon rattaché à de mauvais paramètres.
   */
  async restaurer(
    s: Sauvegarde,
    par: Auteur,
    maintenant: string,
    avertissements: string[] = [],
  ): Promise<{ examens: number; configs: number; ignores: number }> {
    exigerDroit(par, 'restaurer');
    return this.db.transaction('rw', this.db.examens, this.db.configs, this.db.journal, async () => {
      const conflits: string[] = [];
      for (const c of s.configs) {
        const ici = await this.db.configs.get(c.meta.version);
        if (ici && canonique(ici.config) !== canonique(c)) conflits.push(c.meta.version);
      }
      if (conflits.length > 0) {
        throw new Error(`Restauration refusée : la version ${conflits.join(', ')} existe ici avec un contenu différent (configurations modifiées sur deux tablettes).`);
      }
      let configs = 0;
      for (const c of s.configs) {
        if (!(await this.db.configs.get(c.meta.version))) {
          await this.db.configs.add({ version: c.meta.version, config: c, enregistreeLe: maintenant, par });
          configs++;
        }
      }
      let examens = 0;
      let ignores = 0;
      for (const e of s.examens) {
        if (await this.db.examens.get(e.id)) ignores++;
        else {
          await this.db.examens.add(e);
          examens++;
        }
      }
      await this.noter(par, maintenant, 'restauration',
        `Sauvegarde du ${s.exporteLe} restaurée : ${examens} examen(s) et ${configs} configuration(s) ajoutés, ${ignores} déjà présent(s).` +
          (avertissements.length > 0 ? ` Avertissement(s) : ${avertissements.join(' ')}` : ''));
      return { examens, configs, ignores };
    });
  }

  /**
   * Supprime des examens dont la durée de conservation est dépassée, avec une trace. Le contrôle est
   * refait ici sur la base elle-même (statut et âge réels), avec la durée de la configuration active.
   */
  async purger(ids: string[], par: Auteur, maintenant: string): Promise<void> {
    exigerDroit(par, 'purger');
    const config = await this.configActive();
    await this.db.transaction('rw', this.db.examens, this.db.journal, async () => {
      const eligibles = examensAPurger(await this.db.examens.toArray(), new Date(maintenant), config);
      if (eligibles === null) throw new Error('Purge refusée : durée de conservation non fixée (à valider avec le DPO).');
      const ok = new Set(eligibles.map((e) => e.id));
      const refuses = ids.filter((id) => !ok.has(id));
      if (refuses.length > 0) throw new Error(`Purge refusée : ${refuses.length} examen(s) non clôturé(s) ou encore dans la durée de conservation.`);
      const examens = eligibles.filter((e) => ids.includes(e.id));
      await this.db.examens.bulkDelete(ids);
      await this.noter(par, maintenant, 'purge',
        `${examens.length} examen(s) supprimé(s) (durée de conservation) : ${examens.map((e) => e.numeroExamen).join(', ')}.`);
    });
  }
}
