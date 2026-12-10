// Contenu de la fiche d'injection imprimable (Q28, §10.4). Fonction pure : elle produit le texte de
// chaque rubrique ; le composant d'affichage ne fait que le mettre en page (impression → PDF).
// Rubriques : avertissement « prototype », étiquette patient, configuration utilisée, patient,
// produit et lot, doses proposée / choisie / injectée (en mL et en gI), écarts, alertes avec leur
// règle et leur source, avis et validations, incidents, journal complet.

import { listerParametres } from '../config/config';
import type { ConfigClinique } from '../config/types';
import type { Alerte, Voie } from '../domain/alertes';
import { DECIMALES as D } from '../domain/affichage';
import { LIBELLES_UNITE } from '../domain/creatinine';
import { doseGI, trouverProduit } from '../domain/dose';
import { creatinineDepuisCockcroft } from '../domain/clairance';
import { jourLocal, lireDate } from '../domain/dates';
import { ecartPct } from '../domain/ecart';
import { comparer, fr } from '../domain/nombres';
import { LIBELLES_ROLE } from './comptes';
import { type Examen, LIBELLES_STATUT, avisEnAttente, couverte, momentReel } from './examen';
import { dateHeure } from './exports';

export const AVERTISSEMENT_PROTOTYPE =
  'PROTOTYPE PÉDAGOGIQUE — NE PAS UTILISER SUR PATIENT. Données fictives uniquement. Logiciel non marqué CE, ' +
  'statut réglementaire à vérifier (§10.4). Toutes les doses sont des propositions ; la décision finale reste médicale.';

export interface Ligne {
  libelle: string;
  valeur: string;
  /** À faire ressortir (donnée manquante, écart, produit périmé…). */
  signale?: boolean;
}

export interface Rubrique {
  titre: string;
  lignes: Ligne[];
}

export interface LigneAlerte {
  gravite: Alerte['gravite'];
  titre: string;
  regle: string;
  source: string;
  /** Avis du radiologue : « non requis », « en attente », ou qui / quand / décision. */
  avis: string;
  enAttente: boolean;
}

export interface Fiche {
  avertissement: string;
  numeroExamen: string;
  mode: string;
  statut: string;
  /** Examen ni clôturé ni annulé : la fiche porte la mention « PROVISOIRE ». */
  provisoire: boolean;
  /** Configuration : version et mention si elle contient des valeurs de démonstration ou à valider. */
  configuration: Ligne[];
  rubriques: Rubrique[];
  alertes: LigneAlerte[];
  /** Ce qui reste à faire (avis en attente, lot manquant…) : affiché en tête. */
  aFaire: string[];
  journal: { quand: string; qui: string; detail: string }[];
  imprimeeLe: string;
}

const VOIES: Record<Voie, string> = {
  veineuse: 'Veineuse',
  arterielle_premier_passage: 'Artérielle, premier passage',
  arterielle_second_passage: 'Artérielle, second passage',
};
const SITES = { pli_du_coude: 'Pli du coude', avant_bras: 'Avant-bras', main_poignet: 'Main ou poignet' } as const;
const NR = 'non renseigné';

const ouiNon = (v: boolean | null) => (v === null ? NR : v ? 'Oui' : 'Non');
const qui = (a: { nom: string; role: keyof typeof LIBELLES_ROLE }) => `${a.nom} (${LIBELLES_ROLE[a.role]})`;
const ml = (v: number) => `${fr(v, D.volumeMl)} mL`;
const gi = (v: number) => `${fr(v, D.doseGI)} gI`;
const signe = (x: number) => `${x > 0 ? '+' : ''}${fr(x, 1)} %`;

/** Fiche d'un examen, avec la configuration de SA version (pas forcément la version active). */
export function construireFiche(e: Examen, config: ConfigClinique, imprimeeLe: string): Fiche {
  if (config.meta.version !== e.configVersion) {
    throw new Error(`Fiche : configuration ${config.meta.version} fournie, ${e.configVersion} attendue.`);
  }
  const d = e.dossier;
  const a = e.analyse;
  const p = d.patient;
  const produit = d.produitId === 'autre' ? d.produitAutre ?? null : trouverProduit(d.produitId, config);
  const conc = produit?.concentrationMgIParMl ?? null;
  const aFaire: string[] = [];

  // Configuration (Q28 : version imprimée sur chaque fiche).
  const provisoires = listerParametres(config).filter((x) => x.statut !== 'source' || x.vide);
  const configuration: Ligne[] = [
    { libelle: 'Version', valeur: `${config.meta.version} du ${config.meta.date} (${config.meta.auteur})` },
    {
      libelle: 'Statut des valeurs',
      valeur: provisoires.length > 0
        ? `${provisoires.length} paramètre(s) en démonstration ou à valider par le service : configuration NON VALIDÉE`
        : 'Toutes les valeurs sont sourcées ou validées par le service',
      signale: provisoires.length > 0,
    },
  ];

  // Patient : identifiant d'examen seulement, jamais de nom (Q29).
  const creat = d.creatinine;
  const estimee = creat.clairanceCompatibleCockcroft ? creatinineDepuisCockcroft({ clairance: creat.clairanceCockcroft ?? null, ageAns: p.ageAns, poidsKg: p.poidsKg, sexe: p.sexe, ageAdulteAns: config.patient.ageAdulteAns.valeur! }) : null;
  const unite = LIBELLES_UNITE[config.creatinine.uniteLaboratoire.valeur!];
  const patient: Ligne[] = [
    ...(d.protocole ? [{ libelle: 'Type d’examen', valeur: `${d.protocole.nom} — protocole à valider`, signale: true }] : []),
    { libelle: 'Âge', valeur: p.ageAns === null ? NR : `${fr(p.ageAns, D.ageAns)} ans`, signale: p.ageAns === null },
    { libelle: 'Poids', valeur: p.poidsKg === null ? NR : `${fr(p.poidsKg, D.poidsKg)} kg${d.poidsEstime ? ' (estimé)' : ''}`, signale: p.poidsKg === null || d.poidsEstime },
    { libelle: 'Taille', valeur: p.tailleCm === null ? NR : `${fr(p.tailleCm, D.tailleCm)} cm` },
    { libelle: 'Sexe', valeur: p.sexe === null ? NR : p.sexe === 'F' ? 'Femme' : 'Homme' },
    ...(creat.clairanceCockcroft != null ? [
      { libelle: 'Clairance de la créatinine saisie', valeur: `${fr(creat.clairanceCockcroft, D.creatinineMgDl)} mL/min` },
      ...(creat.clairanceCompatibleCockcroft ? [{ libelle: 'Créatinine estimée (Cockcroft-Gault inversé)', valeur: estimee === null ? 'Non calculable' : `${fr(estimee, D.creatinineMgDl)} µmol/L — estimation indicative, pas un dosage`, signale: true }] : []),
    ] : []),
    {
      libelle: 'Créatinine',
      valeur: creat.valeur === null ? NR : `${fr(creat.valeur, D.creatinineMgDl)} ${unite}, dosée le ${creat.dateDosage ?? NR}` +
        (creat.confirmeeMalgreInvraisemblance ? ' (valeur inhabituelle confirmée)' : ''),
    },
    {
      libelle: 'eDFG',
      valeur: a.dfg.calcule
        ? `${a.dfg.texte} mL/min/1,73 m² (${a.dfg.formule})${a.dfgFiable ? '' : ' — non utilisé (créatinine à confirmer)'}`
        : `non calculé${a.dfg.formule ? ` (${a.dfg.formule})` : ''}`,
      signale: !a.dfgFiable,
    },
    { libelle: 'Voie', valeur: VOIES[d.voie] },
    {
      libelle: 'Abord veineux',
      valeur: `${d.calibre ?? 'calibre ' + NR}, ${d.sitePonction ? SITES[d.sitePonction] : 'site ' + NR}${d.veinesFragiles ? ', veines fragiles' : ''}`,
    },
  ];

  const ant = d.antecedents;
  const reponse = (cle: string, v: boolean | null | undefined) => d.antecedentsInconnus?.includes(cle) ? 'Inconnu (confirmé)' : ouiNon(v ?? null);
  const antecedents: Ligne[] = [
    // Q25 : l'anticoagulation est reportée sur la fiche pour l'équipe de thrombolyse.
    { libelle: 'Anticoagulation', valeur: reponse('anticoagulation', ant.anticoagulation), signale: ant.anticoagulation !== false },
    { libelle: 'Réaction antérieure au contraste', valeur: reponse('reactionContraste', ant.reactionContraste), signale: ant.reactionContraste !== false },
    { libelle: 'Grossesse possible', valeur: p.sexe === 'M' && ant.grossessePossible === null ? 'Sans objet' : reponse('grossessePossible', ant.grossessePossible) },
    { libelle: 'Asthme', valeur: ouiNon(ant.asthme) },
    { libelle: 'Maladie cardiaque sévère', valeur: ouiNon(ant.maladieCardiaqueSevere) },
    { libelle: 'Autres allergies', valeur: reponse('autresAllergies', ant.autresAllergies) },
    { libelle: 'Thyroïde', valeur: ouiNon(ant.thyroide) },
    { libelle: 'Insuffisance cardiaque', valeur: ouiNon(ant.insuffisanceCardiaque) },
    { libelle: 'Pathologie rénale, HTA ou diabète', valeur: ouiNon(ant.pathologieRenaleHtaDiabete) },
    { libelle: 'Insuffisance rénale aiguë', valeur: ouiNon(ant.insuffisanceRenaleAigue) },
    { libelle: 'Dialyse', valeur: ouiNon(ant.dialyse) },
    { libelle: 'Metformine', valeur: ouiNon(ant.metformine) },
    { libelle: 'Bêtabloquant', valeur: reponse('betabloquant', ant.betabloquant), signale: ant.betabloquant !== false },
    ...(d.parcoursActualise ? [
      { libelle: 'Antécédent rénal', valeur: ouiNon(ant.antecedentRenal ?? null) },
      { libelle: 'Hypertension artérielle', valeur: ouiNon(ant.hta ?? null) },
      { libelle: 'Diabète', valeur: ouiNon(ant.diabete ?? null) },
      { libelle: 'Autres traitements', valeur: d.autresTraitements?.trim() || NR },
    ] : []),
    { libelle: 'Dernier contraste iodé', valeur: d.dernierContraste ?? (d.parcoursActualise ? (d.contrasteRecent === false ? 'Aucun signalé' : NR) : 'aucun signalé') },
  ];

  const inj = e.injection;
  const lot = inj?.lot ?? e.complementInjection?.lot ?? null;
  const peremption = inj?.peremption ?? e.complementInjection?.peremption ?? null;
  const datePeremption = lireDate(peremption);
  const dateInjection = lireDate(inj?.heure ?? null);
  const perime = !!dateInjection && !!datePeremption && jourLocal(dateInjection) > jourLocal(datePeremption);
  if (inj && lot === null) aFaire.push('Numéro de lot non renseigné.');
  if (perime) aFaire.push('Produit périmé le jour de l’injection : à signaler.');
  const produitLignes: Ligne[] = [
    { libelle: 'Produit', valeur: produit ? `${produit.nom} (${produit.concentrationMgIParMl} mgI/mL)` : `inconnu (${d.produitId})`, signale: !produit },
    { libelle: 'Lot', valeur: inj ? lot ?? NR : 'à saisir à l’injection', signale: !!inj && lot === null },
    {
      libelle: 'Péremption',
      valeur: peremption ? `${peremption}${perime ? ' — PÉRIMÉ le jour de l’injection' : ''}` : NR,
      signale: perime,
    },
    ...(e.complementInjection ? [{ libelle: 'Calibre complété', valeur: e.complementInjection.calibre }] : []),
  ];

  // Doses : proposée, choisie, injectée, en mL et en gI (Q11 : la référence est l'iode).
  const doses: Ligne[] = [];
  // Q13 : une proposition issue de valeurs de démonstration le dit sur la ligne même.
  const demoDose = a.dose.calculee && (
    a.dose.categorie === 'adulte'
      ? config.dose.grilleAdulte.statut !== 'source'
      : config.dose.pediatrieMgIParKg.statut !== 'source' ||
        (a.dose.pediatrie?.plafonne === true && config.dose.plafondPediatriqueGI.statut !== 'source'));
  const pr = config.protocoleAvc;
  const demoInjection = [pr.debitProposeMlS, pr.serumProposeMl, pr.delaiProposeS].some((x) => x.statut !== 'source');
  const DEMO = ' — valeur de démonstration, non validée';
  const enGI = (v: number) => (conc === null ? '' : ` = ${gi(doseGI(v, conc))}`);
  if (a.dose.calculee) {
    doses.push({
      libelle: 'Dose proposée',
      valeur: `${ml(a.dose.volumeMl)} = ${gi(a.dose.doseProposeeGI)} (${a.dose.categorie})${demoDose ? DEMO : ''}`,
      signale: demoDose,
    });
    if (a.injection) {
      doses.push({
        libelle: 'Injection proposée',
        valeur: `${fr(a.injection.debitMlS, D.debitMlS)} mL/s${a.injection.serumMl === null ? '' : ` ; sérum ${a.injection.serumMl} mL`}${a.injection.delaiAcquisitionS === null ? '' : ` ; délai ${a.injection.delaiAcquisitionS} s`}${demoInjection ? DEMO : ''}`,
        signale: demoInjection,
      });
    }
  } else {
    doses.push({ libelle: 'Dose proposée', valeur: 'aucune (données insuffisantes ou dose non configurée)', signale: true });
  }
  const prep = e.preparation;
  doses.push({
    libelle: 'Dose choisie',
    valeur: prep ? `${ml(prep.volumeMl)}${enGI(prep.volumeMl)} à ${fr(prep.debitMlS, D.debitMlS)} mL/s` : 'préparation non validée',
  });
  if (prep && a.dose.calculee && conc !== null) {
    const x = ecartPct(a.dose.doseProposeeGI, doseGI(prep.volumeMl, conc));
    if (comparer(x, 0) !== 0) doses.push({ libelle: 'Écart proposé → choisi (en iode)', valeur: signe(x), signale: true });
  }
  doses.push({
    libelle: 'Dose injectée',
    valeur: inj ? `${ml(inj.volumeMl)}${enGI(inj.volumeMl)} à ${fr(inj.debitMlS, D.debitMlS)} mL/s, à ${dateHeure(inj.heure)}` : 'non enregistrée',
    signale: !inj && e.statut !== 'annule',
  });
  if (inj && prep && conc !== null) {
    const x = ecartPct(doseGI(prep.volumeMl, conc), doseGI(inj.volumeMl, conc));
    if (comparer(x, 0) !== 0) doses.push({ libelle: 'Écart choisi → injecté (en iode)', valeur: signe(x), signale: true });
  }
  if (a.hydratation) {
    doses.push({ libelle: 'Hydratation proposée', valeur: `${fr(a.hydratation.minMl, 0)} à ${fr(a.hydratation.maxMl, 0)} mL (§8.1)` });
  }

  // Alertes, avec l'état de l'avis du radiologue.
  const alertes: LigneAlerte[] = a.alertes.map((x) => {
    const avis = e.avis.filter((v) => v.alertes.some((c) => c.code === x.code && c.regle === x.regle));
    const enAttente = x.radiologue !== null && !couverte(e, x);
    const texteAvis = x.radiologue === null
      ? '—'
      : avis.length === 0
        ? `EN ATTENTE (${x.radiologue === 'avant_injection' ? 'avant injection' : 'après coup'})`
        : avis.map((v) => `${v.decision === 'accord' ? 'Accord' : 'Refus'} — ${qui(v.par)}, ${dateHeure(v.quand)}`).join(' ; ');
    return { gravite: x.gravite, titre: x.titre, regle: x.regle, source: x.source, avis: texteAvis, enAttente };
  });
  const attente = avisEnAttente(e);
  if (attente.length > 0 && e.statut !== 'annule') aFaire.unshift(`Avis du radiologue en attente : ${attente.map((x) => x.titre).join(', ')}.`);

  // Validations et décisions.
  const validations: Ligne[] = [
    { libelle: 'Examen créé', valeur: `${dateHeure(e.creeLe)} par ${qui(e.creePar)}` },
    { libelle: 'Préparation validée', valeur: prep ? `${dateHeure(prep.quand)} par ${qui(prep.par)}` : 'non', signale: !prep && e.statut !== 'annule' },
    ...(inj ? [{ libelle: 'Injection saisie', valeur: `${dateHeure(inj.saisiLe)} par ${qui(inj.par)}` }] : []),
    // Décision (a) : poursuite confirmée malgré un refus du radiologue, bien visible.
    ...[...(prep?.malgreRefus ?? []).map((c) => ({ c, qui: prep!.par })), ...(inj?.malgreRefus ?? []).map((c) => ({ c, qui: inj!.par }))]
      .map(({ c, qui: auteur }) => ({
        libelle: 'Malgré l’avis défavorable',
        valeur: `${c.titre} : poursuite confirmée par ${qui(auteur)}`,
        signale: true,
      })),
    ...e.avis.map((v) => ({
      libelle: `Avis radiologue (${momentReel(v, e) === 'avant_injection' ? 'avant injection' : 'après coup'})`,
      valeur: `${v.decision === 'accord' ? 'Accord' : 'Refus'} — ${qui(v.par)}, ${dateHeure(v.quand)} : ${v.alertes.map((c) => c.titre).join(', ')}` +
        (v.commentaire ? ` — « ${v.commentaire} »` : ''),
      signale: v.decision === 'refus',
    })),
    {
      libelle: 'Clôture',
      valeur: e.cloture ? `${dateHeure(e.cloture.quand)} par ${qui(e.cloture.par)}` : e.annulation ? 'annulé' : 'non clôturé',
      signale: !e.cloture && !e.annulation,
    },
  ];
  if (e.annulation) validations.push({ libelle: 'Annulation', valeur: `${dateHeure(e.annulation.quand)} par ${qui(e.annulation.par)} : ${e.annulation.motif}`, signale: true });

  const incidents: Ligne[] = e.incidents.length === 0
    ? [{ libelle: 'Incidents', valeur: 'aucun signalé' }]
    : e.incidents.map((i) => ({ libelle: dateHeure(i.quand), valeur: `${i.texte} (${qui(i.par)})`, signale: true }));

  return {
    avertissement: AVERTISSEMENT_PROTOTYPE,
    numeroExamen: e.numeroExamen,
    mode: e.mode === 'urgence' ? (!e.dossier.protocole || e.dossier.protocole.id === 'perfusion' ? 'Urgence AVC' : 'Urgence') : 'Programmé',
    statut: LIBELLES_STATUT[e.statut],
    provisoire: e.statut !== 'cloture' && e.statut !== 'annule',
    configuration,
    rubriques: [
      { titre: 'Patient', lignes: patient },
      { titre: 'Antécédents et traitements', lignes: antecedents },
      { titre: 'Produit', lignes: produitLignes },
      { titre: 'Doses et injection', lignes: doses },
      { titre: 'Validations', lignes: validations },
      { titre: 'Incidents', lignes: incidents },
    ],
    alertes,
    aFaire,
    journal: e.journal.map((j) => ({ quand: dateHeure(j.quand), qui: qui(j.par), detail: j.detail })),
    imprimeeLe: dateHeure(imprimeeLe),
  };
}
