// Dossier d'examen tracé (§10.4 « Traçabilité : volume et débit réellement injectés, numéro de lot,
// heure, incidents, validations et écarts ») et circuit de validation (Q22, Q24, Q27).
//
// Cycle de vie :  en_cours ──valider──▶ prepare ──injection──▶ injecte ──clôturer──▶ cloture
//                    └──────────────── annuler (avant injection) ──────────────▶ annule
//
// - Chaque action est faite par un auteur identifié et ajoutée au journal (qui, quand, quoi).
// - Programmé : une alerte « bloquant » empêche la validation tant que la donnée manque ou que le
//   radiologue n'a pas donné son accord AVANT l'injection.
// - Urgence : rien ne bloque l'examen ; l'avis du radiologue est enregistré après coup (avec son PIN),
//   et seule la grossesse interdit la clôture tant que cet avis manque (Q24).
// - Un avis couvre des alertes précises (code + règle avec les valeurs du patient) : si les valeurs
//   changent (nouvel écart, autre volume), il faut un nouvel avis.
// Fonctions pures : elles renvoient un nouvel examen sans rien modifier ; l'heure est passée en argument.

import type { ConfigClinique } from '../config/types';
import { type Alerte, type Analyse, type DossierExamen, type Mode, analyser } from '../domain/alertes';
import { estDateSeule, jourLocal, lireDate } from '../domain/dates';
import { estPositif } from '../domain/nombres';
import { type Auteur, exigerDroit } from './comptes';

export type StatutExamen = 'en_cours' | 'prepare' | 'injecte' | 'cloture' | 'annule';

export const LIBELLES_STATUT: Record<StatutExamen, string> = {
  en_cours: 'En cours de saisie',
  prepare: 'Préparation validée',
  injecte: 'Injection enregistrée',
  cloture: 'Clôturé',
  annule: 'Annulé',
};

/** Alerte telle que couverte par un avis : son code et sa règle (avec les valeurs du patient). */
export interface AlerteCouverte {
  code: Alerte['code'];
  titre: string;
  regle: string;
}

export interface AvisRadiologue {
  quand: string;
  par: Auteur;
  /** Avant l'injection, ou après coup (urgence, écart d'injection, examen clôturé). */
  moment: 'avant_injection' | 'apres_coup';
  decision: 'accord' | 'refus';
  commentaire: string;
  alertes: AlerteCouverte[];
}

export interface Injection {
  /** Heure réelle de l'injection (ISO). */
  heure: string;
  /** Qui a saisi l'injection, et quand (la saisie peut suivre l'injection en urgence). */
  par: Auteur;
  saisiLe: string;
  volumeMl: number;
  debitMlS: number;
  /** Numéro de lot du produit (§10.1, §10.4) ; null si non renseigné (signalé sur la fiche). */
  lot: string | null;
  /** Date de péremption du lot (AAAA-MM-JJ), facultative. */
  peremption: string | null;
  /** Produit périmé le jour de l'injection (déduction, à valider : le document ne le dit pas). */
  perime: boolean;
  /** Alertes refusées par le radiologue AVANT l'injection, et injection confirmée malgré tout (décision a). */
  malgreRefus: AlerteCouverte[];
}

export interface Incident {
  quand: string;
  par: Auteur;
  texte: string;
}

export type ActionJournal =
  | 'creation'
  | 'modification'
  | 'avis_radiologue'
  | 'validation_preparation'
  | 'injection'
  | 'complement_injection'
  | 'incident'
  | 'cloture'
  | 'annulation';

export interface EvenementJournal {
  quand: string;
  par: Auteur;
  action: ActionJournal;
  detail: string;
}

export interface Examen {
  id: string;
  /** Numéro d'examen ou de dossier (Q29) : jamais de nom ni de date de naissance. */
  numeroExamen: string;
  mode: Mode;
  statut: StatutExamen;
  creeLe: string;
  creePar: Auteur;
  /** Version de la configuration utilisée (imprimée sur la fiche). */
  configVersion: string;
  dossier: DossierExamen;
  /** Dernière analyse, refaite à chaque étape avec l'heure de l'étape. */
  analyse: Analyse;
  preparation: { quand: string; par: Auteur; volumeMl: number; debitMlS: number; malgreRefus: AlerteCouverte[]; motifMalgreRefus?: string } | null;
  injection: Injection | null;
  complementInjection?: { lot: string; peremption: string; calibre: string; par: Auteur; quand: string };
  avis: AvisRadiologue[];
  incidents: Incident[];
  cloture: { quand: string; par: Auteur } | null;
  annulation: { quand: string; par: Auteur; motif: string } | null;
  /** Journal en ajout seul : chaque action y laisse une ligne. */
  journal: EvenementJournal[];
  /** Dernière modification (sert au rappel de sauvegarde). */
  modifieLe: string;
}

/** Refus d'une action, avec les raisons à afficher. L'examen n'est pas modifié. */
export class ActionRefusee extends Error {
  override name = 'ActionRefusee';
  constructor(public readonly raisons: string[]) {
    super(raisons.join(' '));
  }
}

const refuser = (...raisons: string[]): never => {
  throw new ActionRefusee(raisons);
};

function exigerHeure(maintenant: string): void {
  if (lireDate(maintenant) === null) refuser(`Heure invalide : « ${maintenant} ».`);
}

/** Version de la configuration de l'examen : on refuse d'analyser avec une autre. */
function exigerConfig(e: Examen, config: ConfigClinique): void {
  if (config.meta.version !== e.configVersion) {
    refuser(`Cet examen utilise la configuration ${e.configVersion}, pas la ${config.meta.version}.`);
  }
}

function tracer(e: Examen, par: Auteur, quand: string, action: ActionJournal, detail: string, maj: Partial<Examen>): Examen {
  return { ...e, ...maj, modifieLe: quand, journal: [...e.journal, { quand, par, action, detail }] };
}

const analyserA = (dossier: DossierExamen, quand: string, config: ConfigClinique) => analyser({ ...dossier, maintenant: quand }, config);

// ---------- Avis du radiologue ----------

const meme = (a: Alerte, c: AlerteCouverte) => a.code === c.code && a.regle === c.regle;

/** true si un avis enregistré couvre cette alerte (avec un accord, si demandé). */
export function couverte(e: Pick<Examen, 'avis'>, a: Alerte, accordExige = false): boolean {
  return e.avis.some((v) => v.alertes.some((c) => meme(a, c)) && (!accordExige || v.decision === 'accord'));
}

/**
 * Moment réel d'un avis par rapport à l'injection. En urgence, l'injection peut être saisie après
 * coup avec une heure antérieure à l'avis : c'est l'heure déclarée de l'injection qui fait foi, pas
 * l'étape de la saisie.
 */
export function momentReel(v: AvisRadiologue, e: Pick<Examen, 'injection'>): AvisRadiologue['moment'] {
  if (e.injection === null) return v.moment;
  return lireDate(v.quand)! > lireDate(e.injection.heure)! ? 'apres_coup' : 'avant_injection';
}

/** Alertes couvertes seulement par un refus : le radiologue peut revoir son avis. */
export function avisRevisables(e: Pick<Examen, 'avis' | 'analyse'>): Alerte[] {
  return e.analyse.alertes.filter((a) => a.radiologue !== null && couverte(e, a) && !couverte(e, a, true));
}

/**
 * Alertes dont le DERNIER avis est un refus donné au plus tard à `limite` (avant l'injection) et qui
 * n'ont pas été confirmées à une étape précédente. Décision (a) après la partie 4 : on peut injecter
 * malgré un avis défavorable (rien ne bloque l'urgence), mais seulement après une confirmation tracée.
 */
export function refusAConfirmer(e: Pick<Examen, 'avis' | 'analyse' | 'preparation'>, limite: Date): AlerteCouverte[] {
  const deja = e.preparation?.malgreRefus ?? [];
  return avisRevisables(e)
    .filter((a) => {
      const refus = e.avis.filter((v) => v.decision === 'refus' && v.alertes.some((c) => meme(a, c)));
      return refus.some((v) => lireDate(v.quand)! <= limite) && !deja.some((c) => meme(a, c));
    })
    .map((a) => ({ code: a.code, titre: a.titre, regle: a.regle }));
}

const texteMalgre = (l: AlerteCouverte[]) => ` CONFIRMÉ MALGRÉ L'AVIS DÉFAVORABLE du radiologue : ${l.map((c) => c.titre).join(', ')}.`;

/** Alertes de l'analyse courante qui attendent encore un avis du radiologue. */
export function avisEnAttente(e: Pick<Examen, 'avis' | 'analyse'>): Alerte[] {
  return e.analyse.alertes.filter((a) => a.radiologue !== null && !couverte(e, a));
}

/** Raisons pour lesquelles l'examen ne peut pas être clôturé (vide : clôture possible). */
export function obstaclesCloture(e: Examen): string[] {
  const raisons: string[] = [];
  if (e.statut !== 'injecte') raisons.push(`Clôture possible seulement après l'injection (statut : ${LIBELLES_STATUT[e.statut]}).`);
  for (const a of e.analyse.alertes) {
    if (a.clotureSansAvisInterdite && !couverte(e, a)) raisons.push(`${a.titre} : avis du radiologue obligatoire avant la clôture (Q24).`);
  }
  if (e.dossier.parcoursActualise && e.injection) {
    if (!e.injection.lot && !e.complementInjection?.lot) raisons.push('Numéro de lot requis avant la clôture.');
    if (!e.injection.peremption && !e.complementInjection?.peremption) raisons.push('Date de péremption requise avant la clôture.');
    if (!e.dossier.calibre && !e.complementInjection?.calibre) raisons.push('Calibre du cathéter requis avant la clôture.');
  }
  return raisons;
}

/** Complète les données manquantes après injection sans réécrire l'enregistrement initial. */
export function completerInjection(e: Examen, infos: { lot: string; peremption: string; calibre: string }, par: Auteur, maintenant: string): Examen {
  exigerDroit(par, 'enregistrer_injection');
  exigerHeure(maintenant);
  if (e.statut !== 'injecte' || !e.injection) refuser('Complément possible après enregistrement de l’injection.');
  if (e.complementInjection) refuser('Le complément de l’injection est déjà enregistré.');
  const lot = e.injection!.lot ?? infos.lot.trim();
  const peremption = e.injection!.peremption ?? infos.peremption.trim();
  const calibre = e.dossier.calibre ?? infos.calibre.trim();
  if (!lot || !calibre || !estDateSeule(peremption) || lireDate(peremption) === null) refuser('Lot, calibre et date de péremption valides requis.');
  const complementInjection = { lot, peremption, calibre, par, quand: maintenant };
  const perime = jourLocal(lireDate(e.injection!.heure)!) > jourLocal(lireDate(peremption)!);
  return tracer(e, par, maintenant, 'complement_injection', `Complément après injection : lot ${lot}, péremption ${peremption}, cathéter ${calibre}.${perime ? ' PRODUIT PÉRIMÉ le jour de l’injection : à signaler.' : ''}`, { complementInjection });
}

/** Raisons pour lesquelles la préparation ne peut pas être validée (vide : validation possible). */
export function obstaclesValidation(e: Examen): string[] {
  const raisons: string[] = [];
  if (e.statut !== 'en_cours') raisons.push(`La préparation est déjà validée (statut : ${LIBELLES_STATUT[e.statut]}).`);
  if (!e.analyse.dose.calculee && e.dossier.choix === null) {
    raisons.push('Aucune dose proposée : saisir le volume et le débit choisis.');
  }
  if (e.dossier.parcoursActualise) {
    const p = e.dossier.patient;
    if (e.dossier.creatinine.clairanceCockcroft != null && !estPositif(e.dossier.creatinine.clairanceCockcroft)) raisons.push('Clairance saisie invalide : renseigner une valeur strictement positive ou la laisser vide.');
    if (p.ageAns === null || !Number.isFinite(p.ageAns) || p.ageAns < 0 || !Number.isInteger(p.ageAns)) raisons.push('Âge entier requis avant la préparation.');
    if (!estPositif(p.poidsKg)) raisons.push('Poids requis avant la préparation.');
    if (!p.sexe) raisons.push('Sexe requis avant la préparation.');
    if (!e.dossier.produitId) raisons.push('Produit requis avant la préparation.');
    if (e.dossier.creatinine.valeur !== null && !e.dossier.creatinine.dateDosage) raisons.push('Date du dosage requise si la créatinine est renseignée.');
    if (e.mode === 'programme' && !e.dossier.calibre) raisons.push('Calibre du cathéter requis en mode programmé.');
    if (e.mode === 'urgence') {
      const securite = ['reactionContraste', 'autresAllergies', 'anticoagulation'] as const;
      const manquants = securite.some((cle) => e.dossier.antecedents[cle] == null && !e.dossier.antecedentsInconnus?.includes(cle));
      const grossesseAbsente = p.sexe !== 'M' && e.dossier.antecedents.grossessePossible === null && !e.dossier.antecedentsInconnus?.includes('grossessePossible');
      if (manquants || grossesseAbsente) raisons.push('Renseigner les informations de sécurité obligatoires ou confirmer « Inconnu ».');
    }
    if (e.mode === 'programme') {
      if (e.analyse.dfg.formule === 'Schwartz révisée' && !estPositif(p.tailleCm)) raisons.push('Taille de l’enfant requise en mode programmé.');
      if (!estPositif(e.dossier.creatinine.valeur) || !e.dossier.creatinine.dateDosage) raisons.push('Créatinine et date de dosage requises en mode programmé.');
      if (e.analyse.alertes.some((a) => ['CREATININE_PERIMEE', 'DATE_DOSAGE_INVALIDE', 'DATE_DOSAGE_FUTURE'].includes(a.code))) raisons.push('Un dosage de créatinine valide est requis en mode programmé.');
      const ant = e.dossier.antecedents;
      const requis = ['reactionContraste', 'autresAllergies', 'asthme', 'thyroide', 'metformine', 'anticoagulation', 'betabloquant', 'antecedentRenal', 'hta', 'diabete', 'dialyse', 'insuffisanceRenaleAigue', 'insuffisanceCardiaque'] as const;
      const absents = requis.filter((cle) => ant[cle] == null && !e.dossier.antecedentsInconnus?.includes(cle));
      const grossesseAbsente = p.sexe !== 'M' && ant.grossessePossible === null && !e.dossier.antecedentsInconnus?.includes('grossessePossible');
      if (absents.length || grossesseAbsente) raisons.push('Renseigner les antécédents obligatoires ou confirmer « Inconnu » lorsqu’il est proposé.');
    }
  }
  for (const a of e.analyse.alertes) {
    if (a.gravite !== 'bloquant') continue;
    if (a.radiologue === null) raisons.push(`${a.titre} : à compléter avant de valider.`);
    else if (!couverte(e, a, true)) raisons.push(`${a.titre} : accord du radiologue requis avant l'injection.`);
  }
  return raisons;
}

// ---------- Actions ----------

/** Crée un examen à partir de la saisie ; le numéro d'examen est obligatoire (Q29). */
export function creerExamen(
  infos: { id: string; numeroExamen: string; dossier: DossierExamen },
  par: Auteur,
  maintenant: string,
  config: ConfigClinique,
): Examen {
  exigerDroit(par, 'saisir_examen');
  exigerHeure(maintenant);
  const numero = infos.numeroExamen.trim();
  if (!numero) refuser("Le numéro d'examen est obligatoire.");
  if (infos.dossier.injecte !== null) refuser("Le volume injecté s'enregistre à l'étape « injection ».");
  const debut: Examen = {
    id: infos.id,
    numeroExamen: numero,
    mode: infos.dossier.mode,
    statut: 'en_cours',
    creeLe: maintenant,
    creePar: par,
    configVersion: config.meta.version,
    dossier: { ...infos.dossier, maintenant },
    analyse: analyserA(infos.dossier, maintenant, config),
    preparation: null,
    injection: null,
    avis: [],
    incidents: [],
    cloture: null,
    annulation: null,
    journal: [],
    modifieLe: maintenant,
  };
  const mode = infos.dossier.mode === 'urgence' ? 'urgence AVC' : 'programmé';
  return tracer(debut, par, maintenant, 'creation', `Examen ${numero} créé (mode ${mode}, configuration ${config.meta.version}).`, {});
}

/** Met à jour la saisie avant validation ; le mode ne change pas en cours de route. */
export function modifierDossier(e: Examen, dossier: DossierExamen, par: Auteur, maintenant: string, config: ConfigClinique): Examen {
  exigerDroit(par, 'saisir_examen');
  exigerHeure(maintenant);
  exigerConfig(e, config);
  if (e.statut !== 'en_cours') refuser('La saisie ne peut plus être modifiée après la validation de la préparation.');
  if (dossier.mode !== e.mode) refuser("Le mode de l'examen ne peut pas être changé : créer un nouvel examen.");
  if (dossier.injecte !== null) refuser("Le volume injecté s'enregistre à l'étape « injection ».");
  return tracer(e, par, maintenant, 'modification', 'Saisie modifiée.', {
    dossier: { ...dossier, maintenant },
    analyse: analyserA(dossier, maintenant, config),
  });
}

/**
 * Avis du radiologue. L'appelant a vérifié son PIN au moment de l'avis (Q27). Par défaut, l'avis
 * porte sur toutes les alertes qui l'attendent ; `alertes` permet de n'en viser qu'une partie (accord
 * sur l'une, refus sur l'autre). Un refus peut être revu par un nouvel avis. Possible à tout moment,
 * y compris après la clôture (avis a posteriori), sauf si l'examen est annulé.
 */
export function enregistrerAvis(
  e: Examen,
  avis: { decision: 'accord' | 'refus'; commentaire: string; alertes?: Pick<AlerteCouverte, 'code' | 'regle'>[] },
  par: Auteur,
  maintenant: string,
): Examen {
  exigerDroit(par, 'avis_radiologue');
  exigerHeure(maintenant);
  if (e.statut === 'annule') refuser('Examen annulé : aucun avis à enregistrer.');
  const attente = avisEnAttente(e);
  const possibles = [...attente, ...avisRevisables(e).filter((a) => !attente.includes(a))];
  const cibles = avis.alertes === undefined
    ? possibles
    : possibles.filter((a) => avis.alertes!.some((c) => c.code === a.code && c.regle === a.regle));
  if (avis.alertes !== undefined && cibles.length !== avis.alertes.length) refuser("Une alerte visée n'attend pas d'avis.");
  if (cibles.length === 0) refuser("Aucune alerte n'attend l'avis du radiologue.");
  const commentaire = avis.commentaire.trim();
  if (avis.decision === 'refus' && !commentaire) refuser('Un refus doit être motivé (commentaire).');
  const moment = e.statut === 'en_cours' || e.statut === 'prepare' ? 'avant_injection' : 'apres_coup';
  const nouvel: AvisRadiologue = {
    quand: maintenant,
    par,
    moment,
    decision: avis.decision,
    commentaire,
    alertes: cibles.map((a) => ({ code: a.code, titre: a.titre, regle: a.regle })),
  };
  const titres = cibles.map((a) => a.titre).join(', ');
  // Avant l'enregistrement de l'injection, on ne sait pas encore si elle a déjà eu lieu (urgence) :
  // le moment réel est déduit de l'heure déclarée de l'injection (momentReel).
  const quand = moment === 'avant_injection'
    ? "saisi avant l'enregistrement de l'injection"
    : e.statut === 'cloture' ? 'a posteriori, examen clôturé' : 'après coup';
  return tracer(e, par, maintenant, 'avis_radiologue',
    `Avis ${avis.decision === 'accord' ? 'favorable' : 'défavorable'} (${quand}) : ${titres}.${commentaire ? ` « ${commentaire} »` : ''}`,
    { avis: [...e.avis, nouvel] });
}

/**
 * Le manipulateur (ou le radiologue) valide la préparation : volume et débit retenus. Sans choix
 * explicite, c'est la proposition qui est retenue.
 */
export function validerPreparation(
  e: Examen,
  choix: { volumeMl: number; debitMlS: number } | null,
  par: Auteur,
  maintenant: string,
  config: ConfigClinique,
  /** Le manipulateur confirme poursuivre malgré un refus du radiologue (décision a). */
  confirmations: { malgreRefus?: boolean; motifMalgreRefus?: string } = {},
): Examen {
  exigerDroit(par, 'valider_preparation');
  exigerHeure(maintenant);
  exigerConfig(e, config);
  const a = e.analyse;
  const retenu =
    choix ?? e.dossier.choix ?? (a.dose.calculee && a.injection ? { volumeMl: a.dose.volumeMl, debitMlS: a.injection.debitMlS } : null);
  // Le choix est analysé avant la validation : un écart avec la proposition devient une alerte.
  const dossier: DossierExamen = { ...e.dossier, choix: retenu, maintenant };
  const avecChoix: Examen = { ...e, dossier, analyse: analyserA(dossier, maintenant, config) };
  const raisons = obstaclesValidation(avecChoix);
  if (e.dossier.parcoursActualise) {
    const autre = e.dossier.produitAutre;
    const produitValide = e.dossier.produitId === 'autre'
      ? !!autre && !!autre.nom.trim() && estPositif(autre.concentrationMgIParMl)
      : (config.produits.valeur ?? []).some((p) => p.id === e.dossier.produitId);
    if (!produitValide) raisons.push('Produit et concentration valides requis avant la préparation.');
  }
  if (retenu === null) raisons.push('Volume et débit à saisir.');
  else if (!estPositif(retenu.volumeMl) || !estPositif(retenu.debitMlS)) raisons.push('Volume ou débit choisi invalide.');
  const malgreRefus = refusAConfirmer(avecChoix, lireDate(maintenant)!);
  if (malgreRefus.length > 0 && !confirmations.malgreRefus) {
    raisons.push(`Avis défavorable du radiologue (${malgreRefus.map((c) => c.titre).join(', ')}) : confirmer « poursuivre malgré l'avis défavorable ».`);
  }
  const motifMalgreRefus = confirmations.motifMalgreRefus?.trim() ?? '';
  if (malgreRefus.length > 0 && !motifMalgreRefus) raisons.push('Motif requis pour poursuivre malgré l’avis défavorable.');
  if (raisons.length > 0) refuser(...raisons);
  const { volumeMl, debitMlS } = retenu!;
  const attente = avisEnAttente(avecChoix);
  return tracer(avecChoix, par, maintenant, 'validation_preparation',
    `Préparation validée : ${volumeMl} mL à ${debitMlS} mL/s.` +
      (attente.length > 0 ? ` Avis du radiologue en attente : ${attente.map((x) => x.titre).join(', ')}.` : '') +
      (malgreRefus.length > 0 ? `${texteMalgre(malgreRefus)} Motif : ${motifMalgreRefus}` : ''),
    { statut: 'prepare', preparation: { quand: maintenant, par, volumeMl, debitMlS, malgreRefus, ...(malgreRefus.length > 0 ? { motifMalgreRefus } : {}) } });
}

/**
 * Enregistre ce qui a été réellement injecté (§10.4). Un écart avec le volume prévu devient une
 * alerte « avis du radiologue après coup » (Q22). Le lot manquant est accepté (urgence) mais signalé.
 */
export function enregistrerInjection(
  e: Examen,
  inj: { heure: string; volumeMl: number; debitMlS: number; lot: string | null; peremption: string | null; malgreRefus?: boolean; motifMalgreRefus?: string },
  par: Auteur,
  maintenant: string,
  config: ConfigClinique,
): Examen {
  exigerDroit(par, 'enregistrer_injection');
  exigerHeure(maintenant);
  exigerConfig(e, config);
  if (e.statut !== 'prepare') refuser("L'injection s'enregistre après la validation de la préparation.");
  const heure = lireDate(inj.heure);
  const raisons: string[] = [];
  if (heure === null || estDateSeule(inj.heure)) raisons.push("Heure d'injection invalide (date et heure attendues).");
  else if (heure > lireDate(maintenant)!) raisons.push("L'heure d'injection est dans le futur.");
  // Programmé : l'injection suit la validation (et donc l'accord du radiologue). En urgence, une heure
  // antérieure reste permise (la saisie peut suivre l'injection) ; les avis sont alors datés par
  // rapport à l'heure déclarée (momentReel).
  // Le formulaire ne saisit que les minutes : une injection dans la minute de validation est possible.
  else if (e.mode === 'programme' && heure < (() => { const debut = lireDate(e.preparation!.quand)!; debut.setSeconds(0, 0); return debut; })()) {
    raisons.push("L'heure d'injection précède la validation de la préparation.");
  }
  if (!estPositif(inj.volumeMl)) raisons.push('Volume injecté invalide.');
  if (!estPositif(inj.debitMlS)) raisons.push('Débit injecté invalide.');
  const peremption = inj.peremption?.trim() || null;
  const datePeremption = peremption === null ? null : lireDate(peremption);
  if (peremption !== null && (datePeremption === null || !estDateSeule(peremption))) raisons.push('Date de péremption invalide (AAAA-MM-JJ).');
  // Refus donné après la validation mais avant l'heure de l'injection : même confirmation (décision a).
  const malgreRefus = heure === null ? [] : refusAConfirmer(e, heure);
  if (malgreRefus.length > 0 && !inj.malgreRefus) {
    raisons.push(`Avis défavorable du radiologue avant l'injection (${malgreRefus.map((c) => c.titre).join(', ')}) : confirmer « injecté malgré l'avis défavorable ».`);
  }
  const motifMalgreRefus = inj.motifMalgreRefus?.trim() ?? '';
  if (malgreRefus.length > 0 && !motifMalgreRefus) raisons.push('Motif requis pour injecter malgré l’avis défavorable.');
  if (raisons.length > 0) refuser(...raisons);

  const lot = inj.lot?.trim() || null;
  // Périmé si la date de péremption est passée le jour de l'injection (le dernier jour reste valable).
  const perime = datePeremption !== null && jourLocal(heure!) > jourLocal(datePeremption);
  const dossier: DossierExamen = { ...e.dossier, injecte: { volumeMl: inj.volumeMl }, maintenant };
  const injection: Injection = {
    heure: inj.heure, par, saisiLe: maintenant, volumeMl: inj.volumeMl, debitMlS: inj.debitMlS, lot, peremption, perime, malgreRefus,
  };
  const signalements = [lot === null && 'lot non renseigné', perime && 'PRODUIT PÉRIMÉ'].filter(Boolean);
  return tracer(e, par, maintenant, 'injection',
    `Injection enregistrée : ${inj.volumeMl} mL à ${inj.debitMlS} mL/s, lot ${lot ?? '—'}.` +
      (signalements.length > 0 ? ` Signalé : ${signalements.join(', ')}.` : '') +
      (malgreRefus.length > 0 ? `${texteMalgre(malgreRefus)} Motif : ${motifMalgreRefus}` : ''),
    { statut: 'injecte', dossier, analyse: analyserA(dossier, maintenant, config), injection });
}

/** Incident (extravasation, réaction…) : possible à toute étape, même après la clôture (réaction retardée). */
export function ajouterIncident(e: Examen, texte: string, par: Auteur, maintenant: string): Examen {
  exigerDroit(par, 'ajouter_incident');
  exigerHeure(maintenant);
  const t = texte.trim();
  if (!t) refuser("Décrire l'incident.");
  if (e.statut === 'annule') refuser('Examen annulé.');
  const apres = e.statut === 'cloture' ? ' (après la clôture)' : '';
  return tracer(e, par, maintenant, 'incident', `Incident${apres} : ${t}`, { incidents: [...e.incidents, { quand: maintenant, par, texte: t }] });
}

/** Clôture : interdite tant que l'avis obligatoire (grossesse) manque ; les autres avis peuvent suivre. */
export function cloturer(e: Examen, par: Auteur, maintenant: string): Examen {
  exigerDroit(par, 'cloturer');
  exigerHeure(maintenant);
  const raisons = obstaclesCloture(e);
  if (raisons.length > 0) refuser(...raisons);
  const attente = avisEnAttente(e);
  return tracer(e, par, maintenant, 'cloture',
    'Examen clôturé.' + (attente.length > 0 ? ` Avis du radiologue toujours en attente : ${attente.map((x) => x.titre).join(', ')}.` : ''),
    { statut: 'cloture', cloture: { quand: maintenant, par } });
}

/** Annulation avant l'injection, motivée (ex. examen non réalisé). */
export function annuler(e: Examen, motif: string, par: Auteur, maintenant: string): Examen {
  exigerDroit(par, 'annuler');
  exigerHeure(maintenant);
  const m = motif.trim();
  if (!m) refuser("Le motif d'annulation est obligatoire.");
  if (e.statut !== 'en_cours' && e.statut !== 'prepare') refuser("Seul un examen non injecté peut être annulé.");
  return tracer(e, par, maintenant, 'annulation', `Examen annulé : ${m}`, { statut: 'annule', annulation: { quand: maintenant, par, motif: m } });
}
