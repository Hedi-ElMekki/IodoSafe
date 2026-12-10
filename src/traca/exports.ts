// Exports et sauvegardes (Q28) : historique CSV (tableur) et JSON (sauvegarde complète, restaurable),
// configuration JSON (import / export par le référent), rappel de sauvegarde, durée de conservation (Q29).
// Fonctions pures : la lecture et l'écriture des fichiers sont faites par l'interface.

import { canonique, controlerConfig, nouvelleVersion, versionSuivante } from '../config/config';
import type { ConfigClinique } from '../config/types';
import { DECIMALES } from '../domain/affichage';
import { type DossierExamen, analyser } from '../domain/alertes';
import { ajouterJours, jourLocal, lireDate } from '../domain/dates';
import { doseGI, trouverProduit } from '../domain/dose';
import { creatinineDepuisCockcroft } from '../domain/clairance';
import { type Auteur, exigerDroit } from './comptes';
import { type Examen, LIBELLES_STATUT, avisEnAttente } from './examen';

/** Fichiers JSON indentés pour rester lisibles par un humain. */
const INDENTATION = '  ';
/** Le CSV garde la plus fine précision d'affichage de l'application. */
const DECIMALES_MAX = Math.max(...Object.values(DECIMALES));

export const FORMAT_SAUVEGARDE = 'iodosafe-sauvegarde';
export const VERSION_FORMAT = 1;

/** Date locale AAAA-MM-JJ (pour les noms de fichier et la date d'une version de configuration). */
export function dateLocale(d: Date): string {
  // Le format suédois est exactement AAAA-MM-JJ, à l'heure locale.
  return d.toLocaleDateString('sv-SE');
}

/** Date et heure locales lisibles (fiche, CSV) : 11/11/2026 10:05. */
export function dateHeure(iso: string | null): string {
  const d = lireDate(iso);
  if (d === null) return '';
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ---------- CSV ----------

/**
 * Une cellule CSV : guillemets doublés, et neutralisation des formules (une cellule commençant par
 * = + - @ serait exécutée par le tableur ; on la préfixe d'une apostrophe).
 */
function cellule(v: string | number | null): string {
  if (v === null) return '';
  let t = typeof v === 'number' ? v.toLocaleString('fr-FR', { useGrouping: false, maximumFractionDigits: DECIMALES_MAX }) : v;
  // Espaces de tête ignorés par certains tableurs, et variantes « pleine chasse » des signes.
  if (typeof v === 'string' && /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/.test(t.trimStart())) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

const COLONNES = [
  'Numéro examen', 'Mode', 'Statut', 'Créé le', 'Créé par', 'Version configuration', 'Type examen',
  'Âge (ans)', 'Poids (kg)', 'Poids estimé', 'Sexe', 'Clairance de la créatinine (mL/min)', 'Créatinine estimée indicative (µmol/L)', 'eDFG', 'Formule eDFG', 'Anticoagulation', 'Bêtabloquant', 'Produit', 'Lot', 'Péremption', 'Calibre', 'Produit périmé',
  'Volume proposé (mL)', 'Iode proposé (gI)', 'Volume choisi (mL)', 'Iode choisi (gI)', 'Débit choisi (mL/s)',
  'Volume injecté (mL)', 'Iode injecté (gI)', 'Débit injecté (mL/s)', 'Heure injection', 'Injection saisie par',
  'Préparation validée par', 'Alertes', 'Avis radiologue', 'Avis en attente', 'Incidents', 'Clôturé le', 'Clôturé par', 'Motif annulation',
] as const;

const ouiNon = (v: boolean | null) => (v === null ? 'non renseigné' : v ? 'oui' : 'non');

/** Historique en CSV pour un tableur français (séparateur « ; », virgule décimale, BOM UTF-8). */
export function historiqueCsv(examens: Examen[], configs: Map<string, ConfigClinique>): string {
  const lignes = examens.map((e) => {
    const a = e.analyse;
    const config = configs.get(e.configVersion);
    const produit = e.dossier.produitId === 'autre' ? e.dossier.produitAutre ?? null : config ? trouverProduit(e.dossier.produitId, config) : null;
    const peremption = e.injection?.peremption ?? e.complementInjection?.peremption ?? null;
    const datePeremption = lireDate(peremption);
    const dateInjection = lireDate(e.injection?.heure ?? null);
    const perime = dateInjection && datePeremption ? jourLocal(dateInjection) > jourLocal(datePeremption) : false;
    const conc = produit?.concentrationMgIParMl ?? null;
    const gI = (ml: number | null) => (ml === null || conc === null ? null : doseGI(ml, conc));
    const proposeMl = a.dose.calculee ? a.dose.volumeMl : null;
    const injecteMl = e.injection?.volumeMl ?? null;
    return [
      e.numeroExamen,
      e.mode === 'urgence' ? (!e.dossier.protocole || e.dossier.protocole.id === 'perfusion' ? 'urgence AVC' : 'urgence') : 'programmé',
      LIBELLES_STATUT[e.statut],
      dateHeure(e.creeLe),
      e.creePar.nom,
      e.configVersion,
      e.dossier.protocole?.nom ?? 'Scanner de perfusion cérébrale',
      e.dossier.patient.ageAns,
      e.dossier.patient.poidsKg,
      e.dossier.poidsEstime ? 'oui' : 'non',
      e.dossier.patient.sexe,
      e.dossier.creatinine.clairanceCockcroft ?? null,
      config && e.dossier.creatinine.clairanceCompatibleCockcroft ? creatinineDepuisCockcroft({ clairance: e.dossier.creatinine.clairanceCockcroft ?? null, ageAns: e.dossier.patient.ageAns, poidsKg: e.dossier.patient.poidsKg, sexe: e.dossier.patient.sexe, ageAdulteAns: config.patient.ageAdulteAns.valeur! }) : null,
      a.dfg.calcule && a.dfgFiable ? a.dfg.valeurAffichee : null,
      a.dfg.calcule ? a.dfg.formule : null,
      e.dossier.antecedentsInconnus?.includes('anticoagulation') ? 'inconnu' : ouiNon(e.dossier.antecedents.anticoagulation),
      e.dossier.antecedentsInconnus?.includes('betabloquant') ? 'inconnu' : ouiNon(e.dossier.antecedents.betabloquant ?? null),
      produit?.nom ?? e.dossier.produitId,
      e.injection?.lot ?? e.complementInjection?.lot ?? null,
      peremption,
      e.dossier.calibre ?? e.complementInjection?.calibre ?? null,
      e.injection ? (perime ? 'oui' : 'non') : null,
      proposeMl,
      a.dose.calculee ? a.dose.doseProposeeGI : null,
      e.preparation?.volumeMl ?? null,
      gI(e.preparation?.volumeMl ?? null),
      e.preparation?.debitMlS ?? null,
      injecteMl,
      gI(injecteMl),
      e.injection?.debitMlS ?? null,
      dateHeure(e.injection?.heure ?? null),
      e.injection?.par.nom ?? null,
      e.preparation?.par.nom ?? null,
      a.alertes.map((x) => x.code).join(' | '),
      e.avis.map((v) => `${v.decision} par ${v.par.nom} le ${dateHeure(v.quand)}`).join(' | '),
      avisEnAttente(e).length > 0 ? 'oui' : 'non',
      e.incidents.map((i) => `${dateHeure(i.quand)} ${i.par.nom} : ${i.texte}`).join(' | '),
      dateHeure(e.cloture?.quand ?? null),
      e.cloture?.par.nom ?? null,
      e.annulation?.motif ?? null,
    ].map(cellule).join(';');
  });
  // BOM : sans lui, Excel lit l'UTF-8 comme du Latin-1 (accents cassés). CRLF : fin de ligne CSV standard.
  return `﻿${[COLONNES.map(cellule).join(';'), ...lignes].join('\r\n')}\r\n`;
}

// ---------- Sauvegarde JSON (restaurable) ----------

export interface Sauvegarde {
  format: typeof FORMAT_SAUVEGARDE;
  versionFormat: number;
  exporteLe: string;
  exportePar: Auteur;
  /** Toutes les versions de configuration : chaque examen garde la sienne (fiche réimprimable). */
  configs: ConfigClinique[];
  examens: Examen[];
}

export function sauvegardeJson(examens: Examen[], configs: ConfigClinique[], par: Auteur, maintenant: string): string {
  exigerDroit(par, 'exporter');
  const s: Sauvegarde = { format: FORMAT_SAUVEGARDE, versionFormat: VERSION_FORMAT, exporteLe: maintenant, exportePar: par, configs, examens };
  return JSON.stringify(s, null, INDENTATION);
}

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const estAuteur = (v: unknown) => estObjet(v) && typeof v.id === 'string' && typeof v.nom === 'string' && ['manipulateur', 'radiologue', 'referent'].includes(v.role as string);
const estDate = (v: unknown) => typeof v === 'string' && lireDate(v) !== null;
const estTrace = (v: unknown) => estObjet(v) && estAuteur(v.par) && estDate(v.quand);

/**
 * Différence (non bloquante) entre les alertes enregistrées et celles recalculées aujourd'hui sur cet
 * appareil : à signaler à la restauration (autre fuseau horaire, autre version de l'application).
 */
function ecartAnalyse(e: Examen, config: ConfigClinique): string | null {
  const cle = (a: { code: string; regle: string }) => `${a.code} | ${a.regle}`;
  const ici = new Set(analyser(e.dossier, config).alertes.map(cle));
  const avant = new Set(e.analyse.alertes.map(cle));
  const en = [...avant].filter((x) => !ici.has(x));
  const plus = [...ici].filter((x) => !avant.has(x));
  if (en.length === 0 && plus.length === 0) return null;
  return `alertes recalculées différentes de l'enregistrement (fuseau horaire ou version de l'application ?) — ` +
    `enregistrées seulement : ${en.join(' ; ') || 'aucune'} ; recalculées seulement : ${plus.join(' ; ') || 'aucune'}. ` +
    "L'enregistrement d'origine est conservé tel quel.";
}

/**
 * Contrôle complet d'un examen lu dans un fichier (null s'il est correct). Un examen mal formé
 * casserait l'interface à chaque ouverture, et un examen incohérent fausserait la traçabilité.
 */
function problemeExamen(e: unknown, configs: Map<unknown, ConfigClinique>): string | null {
  if (!estObjet(e)) return 'forme invalide';
  if (typeof e.id !== 'string' || typeof e.numeroExamen !== 'string' || !e.numeroExamen.trim()) return 'identifiant ou numéro invalide';
  if (typeof e.statut !== 'string' || !Object.hasOwn(LIBELLES_STATUT, e.statut) || (e.mode !== 'urgence' && e.mode !== 'programme')) return 'statut ou mode invalide';
  if (!estAuteur(e.creePar) || !estDate(e.creeLe) || !estDate(e.modifieLe) || typeof e.configVersion !== 'string') return 'création invalide';
  if (!Array.isArray(e.journal) || e.journal.length === 0 || !e.journal.every((j) => estTrace(j) && typeof j.detail === 'string')) return 'journal invalide';
  if ((e.journal[0] as Record<string, unknown>).action !== 'creation') return 'le journal ne commence pas par la création';
  if (!Array.isArray(e.avis) || !e.avis.every((v) => estTrace(v) && Array.isArray(v.alertes) && (v.decision === 'accord' || v.decision === 'refus'))) return 'avis invalides';
  if (!Array.isArray(e.incidents) || !e.incidents.every((x) => estTrace(x) && typeof x.texte === 'string')) return 'incidents invalides';
  const analyse = e.analyse;
  if (!estObjet(analyse) || !Array.isArray(analyse.alertes) || !estObjet(analyse.dose) || !estObjet(analyse.dfg)) return 'analyse invalide';
  if (!analyse.alertes.every((a) => estObjet(a) && typeof a.code === 'string' && typeof a.regle === 'string')) return 'alertes invalides';
  // La configuration de l'examen doit être DANS le fichier (la sauvegarde les contient toujours) : sinon
  // l'examen serait rattaché à la version locale de même numéro, peut-être différente.
  const config = configs.get(e.configVersion);
  if (!config) return `configuration ${String(e.configVersion)} absente du fichier`;
  if (estObjet(e.dossier) && estObjet(e.dossier.protocole) && config.protocolesExamens?.valeur) {
    const protocole = e.dossier.protocole;
    const attendu = config.protocolesExamens.valeur.find((p) => p.id === protocole.id);
    if (!attendu || canonique(attendu) !== canonique(protocole)) return 'protocole différent de la configuration enregistrée';
  }
  if (e.complementInjection != null) {
    const c = e.complementInjection;
    if (!estObjet(c) || !estTrace(c) || typeof c.lot !== 'string' || !c.lot.trim() || typeof c.calibre !== 'string' || !c.calibre.trim() ||
      typeof c.peremption !== 'string' || lireDate(c.peremption) === null || !/^\d{4}-\d{2}-\d{2}$/.test(c.peremption)) return 'complément d’injection invalide';
    if (!estObjet(e.injection) || (e.injection.lot != null && e.injection.lot !== c.lot) || (e.injection.peremption != null && e.injection.peremption !== c.peremption) ||
      (estObjet(e.dossier) && e.dossier.calibre != null && e.dossier.calibre !== c.calibre)) return 'complément d’injection incohérent';
  }
  // La saisie est réanalysée. Les alertes peuvent légitimement différer un peu (règles de dates en
  // jours locaux : autre fuseau horaire ; future version de l'application). Mais une alerte de
  // SÉCURITÉ (avis du radiologue, clôture interdite) absente de l'enregistrement signe une trace
  // altérée (ex. « grossesse » retirée pour pouvoir clôturer) : refus. Les autres écarts sont
  // signalés par `ecartAnalyse` sans bloquer.
  let recalculee: ReturnType<typeof analyser>;
  try {
    recalculee = analyser(e.dossier as DossierExamen, config);
  } catch {
    return 'saisie illisible par le moteur de calcul';
  }
  const enregistrees = analyse.alertes as { code: unknown; regle: unknown }[];
  const retirees = recalculee.alertes.filter((a) =>
    (a.radiologue !== null || a.clotureSansAvisInterdite) && !enregistrees.some((x) => x.code === a.code && x.regle === a.regle));
  if (retirees.length > 0) return `alerte(s) de sécurité absente(s) de l'enregistrement (${retirees.map((a) => a.titre).join(', ')}) : trace altérée`;
  // Cohérence entre le statut et les étapes enregistrées.
  const st = e.statut as Examen['statut'];
  const avecPrep = st === 'prepare' || st === 'injecte' || st === 'cloture';
  const avecInj = st === 'injecte' || st === 'cloture';
  const prepValide = e.preparation != null && estTrace(e.preparation);
  // Un examen annulé peut l'avoir été avant ou après la validation de sa préparation.
  if (st === 'annule' ? e.preparation != null && !prepValide : avecPrep !== prepValide) return 'préparation incohérente avec le statut';
  if (avecInj !== (e.injection != null && estObjet(e.injection) && estDate(e.injection.heure) && estAuteur(e.injection.par))) return 'injection incohérente avec le statut';
  if ((st === 'cloture') !== (e.cloture != null && estTrace(e.cloture))) return 'clôture incohérente avec le statut';
  if ((st === 'annule') !== (e.annulation != null && estTrace(e.annulation))) return 'annulation incohérente avec le statut';
  return null;
}

/**
 * Lit une sauvegarde et contrôle sa forme. On ne restaure pas un fichier douteux : chaque examen doit
 * avoir son identifiant, son numéro, son journal, et une configuration connue (dans le fichier ou déjà
 * présente) ; chaque configuration doit passer le contrôle complet.
 */
export function lireSauvegarde(
  texte: string,
  versionsConnues: Set<string>,
): { sauvegarde: Sauvegarde | null; erreurs: string[]; avertissements: string[] } {
  let s: unknown;
  try {
    s = JSON.parse(texte);
  } catch {
    return { sauvegarde: null, erreurs: ["Fichier illisible (ce n'est pas du JSON)."], avertissements: [] };
  }
  if (!estObjet(s) || s.format !== FORMAT_SAUVEGARDE) return { sauvegarde: null, erreurs: ["Ce fichier n'est pas une sauvegarde IodoSafe."], avertissements: [] };
  if (s.versionFormat !== VERSION_FORMAT) return { sauvegarde: null, erreurs: [`Format de sauvegarde ${String(s.versionFormat)} non pris en charge.`], avertissements: [] };
  if (!Array.isArray(s.configs) || !Array.isArray(s.examens)) return { sauvegarde: null, erreurs: ['Sauvegarde incomplète.'], avertissements: [] };
  const erreurs: string[] = [];
  const versions = new Set(versionsConnues);
  for (const c of s.configs as ConfigClinique[]) {
    const r = controlerConfig(c);
    if (r.erreurs.length > 0) erreurs.push(`Configuration ${String(c?.meta?.version)} invalide : ${r.erreurs[0]}`);
    else versions.add(c.meta.version);
  }
  const configsFichier = new Map((s.configs as ConfigClinique[]).map((c) => [c?.meta?.version, c]));
  (s.examens as unknown[]).forEach((e, i) => {
    const probleme = problemeExamen(e, configsFichier);
    if (probleme) erreurs.push(`Examen n° ${i + 1}${estObjet(e) ? ` (${String(e.numeroExamen)})` : ''} : ${probleme}.`);
    else if (!versions.has((e as Examen).configVersion)) erreurs.push(`Examen ${String((e as Examen).numeroExamen)} : configuration ${(e as Examen).configVersion} introuvable.`);
  });
  if (erreurs.length > 0) return { sauvegarde: null, erreurs, avertissements: [] };
  const sauvegarde = s as unknown as Sauvegarde;
  const avertissements = sauvegarde.examens.flatMap((e) => {
    const ecart = ecartAnalyse(e, configsFichier.get(e.configVersion)!);
    return ecart ? [`Examen ${e.numeroExamen} : ${ecart}`] : [];
  });
  return { sauvegarde, erreurs: [], avertissements };
}

// ---------- Configuration ----------

export const configJson = (config: ConfigClinique) => JSON.stringify(config, null, INDENTATION);

/**
 * Prépare l'import d'une configuration par le référent : elle devient une NOUVELLE version de la
 * configuration active (numéro suivant, auteur = référent), après le contrôle complet. Le numéro du
 * fichier est gardé dans le commentaire. Rien n'est enregistré ici.
 */
export function preparerImportConfig(
  texte: string,
  active: ConfigClinique,
  par: Auteur,
  maintenant: Date,
  /** Numéros déjà enregistrés sur la tablette : le nouveau numéro saute ceux qui sont pris. */
  versionsExistantes: string[] = [],
): { config: ConfigClinique | null; erreurs: string[]; avertissements: string[] } {
  exigerDroit(par, 'modifier_config');
  let importee: ConfigClinique;
  try {
    importee = JSON.parse(texte);
  } catch {
    return { config: null, erreurs: ["Fichier illisible (ce n'est pas du JSON)."], avertissements: [] };
  }
  const controle = controlerConfig(importee);
  if (controle.erreurs.length > 0) return { config: null, erreurs: controle.erreurs, avertissements: [] };
  const r = nouvelleVersion(active, importee, {
    auteur: par.nom,
    commentaire: `Import du fichier (version ${importee.meta.version} du ${importee.meta.date}, ${importee.meta.auteur}) : ${importee.meta.commentaire}`,
    date: dateLocale(maintenant),
  });
  if (r.config) {
    // Une version restaurée d'une autre tablette peut déjà porter le numéro suivant de l'active.
    let version = r.config.meta.version;
    while (versionsExistantes.includes(version)) version = versionSuivante(version);
    r.config.meta.version = version;
  }
  return { config: r.config, erreurs: r.erreurs, avertissements: controle.avertissements };
}

// ---------- Rappel de sauvegarde (Q28) ----------

/**
 * Rappel si des examens ont changé depuis la dernière sauvegarde et que le délai configuré est
 * atteint, compté depuis la dernière sauvegarde (ou, s'il n'y en a jamais eu, depuis le plus ancien
 * examen non sauvegardé).
 */
export function rappelSauvegarde(
  examens: Pick<Examen, 'modifieLe'>[],
  derniereSauvegarde: string | null,
  maintenant: Date,
  config: ConfigClinique,
): { du: boolean; nonSauvegardes: number; message: string } {
  const jours = config.application.rappelSauvegardeJours.valeur!;
  const depuis = lireDate(derniereSauvegarde);
  const nonSauvegardes = examens.filter((e) => depuis === null || lireDate(e.modifieLe)! > depuis);
  if (nonSauvegardes.length === 0) return { du: false, nonSauvegardes: 0, message: '' };
  const reference = depuis ?? new Date(Math.min(...nonSauvegardes.map((e) => lireDate(e.modifieLe)!.getTime())));
  const du = jourLocal(maintenant) >= ajouterJours(jourLocal(reference), jours);
  const quand = depuis === null ? 'aucune sauvegarde' : `dernière sauvegarde le ${dateHeure(derniereSauvegarde)}`;
  return {
    du,
    nonSauvegardes: nonSauvegardes.length,
    message: `${nonSauvegardes.length} examen(s) non sauvegardé(s) (${quand}). Les données ne sont que sur cet appareil : exporter une sauvegarde.`,
  };
}

// ---------- Conservation (Q29) ----------

/**
 * Examens clôturés ou annulés plus anciens que la durée de conservation configurée. null tant que
 * la durée n'est pas fixée avec le DPO : on ne supprime rien sans règle.
 */
export function examensAPurger(examens: Examen[], maintenant: Date, config: ConfigClinique): Examen[] | null {
  const jours = config.application.conservationJours.valeur;
  if (jours === null) return null;
  const limite = ajouterJours(jourLocal(maintenant), -jours);
  return examens.filter((e) => (e.statut === 'cloture' || e.statut === 'annule') && jourLocal(lireDate(e.modifieLe)!) < limite);
}
