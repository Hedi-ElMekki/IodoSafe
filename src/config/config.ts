// Chargement, contrôle et versionnement de la configuration clinique.
// Fonctions pures : elles ne lisent ni n'écrivent rien en dehors de leurs arguments.

import type { ConfigClinique, Parametre, Statut } from './types';
import defaut from './config-defaut.json';

/** Gèle un objet en profondeur : la configuration par défaut ne peut pas être modifiée par erreur. */
function gelerProfond<T>(objet: T): T {
  if (typeof objet === 'object' && objet !== null) {
    Object.values(objet).forEach(gelerProfond);
    Object.freeze(objet);
  }
  return objet;
}

export const CONFIG_PAR_DEFAUT: ConfigClinique = gelerProfond(defaut as ConfigClinique);

/**
 * Schéma attendu : chaque paramètre, son genre de valeur, et s'il est obligatoire (jamais vide).
 * Il sert à contrôler à l'exécution une configuration importée ou modifiée, que TypeScript ne voit pas.
 */
type Genre = 'nombre' | 'booleen' | 'texte' | 'fourchette' | 'coefficients' | 'grille' | 'produits' | 'table' | 'protocoles';

export const SCHEMA: Record<string, { genre: Genre; obligatoire: boolean }> = {
  protocolesExamens: { genre: 'protocoles', obligatoire: false },
  'patient.ageAdulteAns': { genre: 'nombre', obligatoire: true },
  'patient.poidsValideKg': { genre: 'fourchette', obligatoire: false },
  produits: { genre: 'produits', obligatoire: true },
  'dose.grilleAdulte': { genre: 'grille', obligatoire: true },
  'dose.pediatrieMgIParKg': { genre: 'nombre', obligatoire: false },
  'dose.pediatrieFourchetteMlParKg': { genre: 'fourchette', obligatoire: true },
  'dose.plafondPediatriqueGI': { genre: 'nombre', obligatoire: false },
  'dose.toleranceEcartPct': { genre: 'nombre', obligatoire: true },
  'dose.reductionRisqueRenalPct': { genre: 'nombre', obligatoire: false },
  'protocoleAvc.concentrationMgIParMl': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.volumeMl': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.debitMlS': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.debitProposeMlS': { genre: 'nombre', obligatoire: true },
  'protocoleAvc.serumMl': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.serumProposeMl': { genre: 'nombre', obligatoire: true },
  'protocoleAvc.delaiAcquisitionS': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.delaiProposeS': { genre: 'nombre', obligatoire: true },
  'protocoleAvc.dureeAcquisitionS': { genre: 'fourchette', obligatoire: true },
  'protocoleAvc.tensionKv': { genre: 'nombre', obligatoire: true },
  'catheter.debitMaxMlSParCalibre': { genre: 'table', obligatoire: true },
  'catheter.debitMaxVeinesFragilesMlS': { genre: 'nombre', obligatoire: false },
  'egfr.formuleAdulte': { genre: 'texte', obligatoire: true },
  'egfr.ckdEpi2009': { genre: 'coefficients', obligatoire: true },
  'egfr.ckdEpi2021': { genre: 'coefficients', obligatoire: true },
  'egfr.schwartzConstante': { genre: 'nombre', obligatoire: true },
  'egfr.schwartzAgeValideAns': { genre: 'fourchette', obligatoire: true },
  'egfr.decimalesAffichage': { genre: 'nombre', obligatoire: true },
  'creatinine.uniteLaboratoire': { genre: 'texte', obligatoire: true },
  'creatinine.seuilEstimeAlerteUmolL': { genre: 'nombre', obligatoire: false },
  'creatinine.umolLParMgDl': { genre: 'nombre', obligatoire: true },
  'creatinine.mgLParMgDl': { genre: 'nombre', obligatoire: true },
  'creatinine.plageVraisemblableMgDl': { genre: 'fourchette', obligatoire: false },
  'creatinine.validitePatientStableMois': { genre: 'nombre', obligatoire: true },
  'creatinine.validitePatientAiguJours': { genre: 'nombre', obligatoire: true },
  'renal.seuilVeineuxOuSecondPassage': { genre: 'nombre', obligatoire: true },
  'renal.seuilArterielPremierPassage': { genre: 'nombre', obligatoire: true },
  'renal.seuilInclus': { genre: 'booleen', obligatoire: true },
  'renal.hydratationMlParKg': { genre: 'fourchette', obligatoire: true },
  'renal.seuilAdapterHydratation': { genre: 'nombre', obligatoire: true },
  'metformine.dureeArretHeures': { genre: 'nombre', obligatoire: true },
  'delaiEntreInjections.normalHeures': { genre: 'nombre', obligatoire: true },
  'delaiEntreInjections.risqueRenalHeures': { genre: 'nombre', obligatoire: true },
  'application.rappelSauvegardeJours': { genre: 'nombre', obligatoire: true },
  'application.conservationJours': { genre: 'nombre', obligatoire: false },
};

const CHAMPS_COEFFICIENTS = [
  'constante', 'kappaFemme', 'kappaHomme', 'alphaFemme', 'alphaHomme', 'exposantMax', 'baseAge', 'facteurFemme',
] as const;

/** Un paramètre listé à plat, pour l'écran de configuration et la liste « à valider ». */
export interface ParametreListe {
  chemin: string;
  statut: Statut;
  vide: boolean;
  unite: string;
  origine: string;
  valeur: unknown;
}

export interface ResultatControle {
  /** Erreurs : la configuration est refusée à l'enregistrement. */
  erreurs: string[];
  /** Incohérences possibles : la configuration est acceptée, mais le référent doit les lire. */
  avertissements: string[];
  /** Paramètres vides ou provisoires : la configuration est acceptée, l'application alerte. */
  aValider: ParametreListe[];
}

const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const lire = (objet: unknown, chemin: string): unknown =>
  chemin.split('.').reduce<unknown>((o, cle) => (estObjet(o) ? o[cle] : undefined), objet);

const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function estDateValide(date: unknown): boolean {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, date.length) === date;
}

/** Clés présentes dans la configuration mais inconnues du schéma (souvent une faute de frappe). */
function clesInconnues(c: ConfigClinique): string[] {
  const connus = new Set(Object.keys(SCHEMA).flatMap((ch) => ch.split('.').map((_, i, t) => t.slice(0, i + 1).join('.'))));
  const champsParametre = ['valeur', 'unite', 'statut', 'origine', 'note'];
  const inconnues: string[] = [];
  for (const [section, contenu] of Object.entries(c)) {
    if (section === 'meta') continue;
    if (!connus.has(section)) { inconnues.push(section); continue; }
    if (section in SCHEMA) {
      Object.keys(contenu).filter((k) => !champsParametre.includes(k)).forEach((k) => inconnues.push(`${section}.${k}`));
      continue;
    }
    for (const [cle, param] of Object.entries(contenu as Record<string, unknown>)) {
      const chemin = `${section}.${cle}`;
      if (!connus.has(chemin)) inconnues.push(chemin);
      else if (estObjet(param)) Object.keys(param).filter((k) => !champsParametre.includes(k)).forEach((k) => inconnues.push(`${chemin}.${k}`));
    }
  }
  return inconnues.map((ch) => `${ch} : clé inconnue, ignorée (faute de frappe ?).`);
}

/** Sérialisation aux clés triées : deux configurations identiques donnent le même texte, quel que soit l'ordre. */
export function canonique(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonique).join(',')}]`;
  if (estObjet(x)) return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canonique(x[k])}`).join(',')}}`;
  return JSON.stringify(x) ?? 'null';
}

/** Renvoie les paramètres du schéma présents dans la configuration, avec leur chemin. */
export function listerParametres(config: ConfigClinique): ParametreListe[] {
  return Object.keys(SCHEMA).flatMap((chemin) => {
    const p = lire(config, chemin) as Parametre<unknown> | undefined;
    if (!estObjet(p)) return [];
    const valeur = p.valeur ?? null;
    return [{
      chemin,
      statut: p.statut,
      // Vide si non renseigné, ou si une entrée d'une table (ex. débit par calibre) est vide.
      vide: valeur === null || (estObjet(valeur) && Object.values(valeur).includes(null)),
      unite: p.unite,
      origine: p.origine,
      valeur,
    }];
  });
}

/** Vérifie la forme d'une valeur non vide selon son genre ; renvoie un message ou null. */
function controlerGenre(genre: Genre, v: unknown): string | null {
  switch (genre) {
    case 'nombre':
      return estNombre(v) ? null : 'doit être un nombre';
    case 'booleen':
      return typeof v === 'boolean' ? null : 'doit être vrai ou faux';
    case 'texte':
      return typeof v === 'string' ? null : 'doit être un texte';
    case 'fourchette':
      return estObjet(v) && estNombre(v.min) && estNombre(v.max) && v.min >= 0 && v.min <= v.max
        ? null
        : 'doit être une fourchette { min, max } avec 0 ≤ min ≤ max';
    case 'coefficients':
      return estObjet(v) && CHAMPS_COEFFICIENTS.every((k) => estNombre(v[k])) ? null : 'coefficients incomplets';
    case 'table':
      return estObjet(v) && Object.values(v).every((d) => d === null || (estNombre(d) && d > 0))
        ? null
        : 'chaque entrée doit être vide ou un nombre strictement positif';
    case 'grille':
      return Array.isArray(v) &&
        v.length > 0 &&
        v.every((t) => estObjet(t) && estNombre(t.doseGI) && typeof t.borneIncluse === 'boolean' &&
          (t.jusquaKg === null || estNombre(t.jusquaKg)))
        ? null
        : 'doit être une liste de tranches { jusquaKg, borneIncluse, doseGI }';
    case 'produits':
      return Array.isArray(v) &&
        v.length > 0 &&
        v.every((p) => estObjet(p) && typeof p.id === 'string' && typeof p.nom === 'string' &&
          estNombre(p.concentrationMgIParMl))
        ? null
        : 'doit être une liste de produits { id, nom, concentrationMgIParMl }';
    case 'protocoles': {
      const ids = ['cerebral', 'perfusion', 'angio_art', 'angio_vein', 'angio_mort', 'rachis_lomb', 'rachis_cerv'];
      const positif = (x: unknown) => estNombre(x) && x > 0;
      const plage = (x: unknown) => x === null || (estObjet(x) && positif(x.min) && positif(x.max) && (x.min as number) <= (x.max as number));
      return Array.isArray(v) && ids.every((id) => v.filter((p) => estObjet(p) && p.id === id).length === 1) && v.every((p) =>
        estObjet(p) && typeof p.id === 'string' && !!p.id.trim() && v.filter((q) => estObjet(q) && q.id === p.id).length === 1 && typeof p.nom === 'string' && !!p.nom.trim() && p.statut === 'a_valider' &&
        plage(p.volumeMl) && (p.volumeMlParKg === null || positif(p.volumeMlParKg)) &&
        ((p.volumeMl === null) !== (p.volumeMlParKg === null)) && positif(p.concentrationMinMgIMl) &&
        plage(p.debitMlS) && (p.debitProposeMlS === null || (positif(p.debitProposeMlS) && estObjet(p.debitMlS) &&
          (p.debitProposeMlS as number) >= (p.debitMlS.min as number) && (p.debitProposeMlS as number) <= (p.debitMlS.max as number))) &&
        (p.concentrationSupposee === undefined || typeof p.concentrationSupposee === 'boolean'))
        ? null : 'doit contenir les protocoles requis, avec des identifiants uniques et des valeurs positives et cohérentes';
    }
  }
}

/** Contrôle de forme : chaque paramètre du schéma existe, est bien formé et a le bon type. */
function controlerStructure(c: unknown): string[] {
  const erreurs: string[] = [];
  const statuts: Statut[] = ['source', 'demo', 'a_valider'];
  for (const [chemin, { genre, obligatoire }] of Object.entries(SCHEMA)) {
    const p = lire(c, chemin);
    if ((chemin === 'protocolesExamens' || chemin === 'creatinine.seuilEstimeAlerteUmolL') && p === undefined) continue;
    if (!estObjet(p) || !('valeur' in p)) {
      erreurs.push(`${chemin} : paramètre absent.`);
      continue;
    }
    if (!statuts.includes(p.statut as Statut)) erreurs.push(`${chemin} : statut « ${String(p.statut)} » inconnu.`);
    if (typeof p.origine !== 'string' || p.origine.trim() === '') erreurs.push(`${chemin} : l'origine est obligatoire.`);
    if (typeof p.unite !== 'string') erreurs.push(`${chemin} : l'unité doit être un texte (éventuellement vide).`);
    if (p.valeur === null) {
      if (obligatoire) erreurs.push(`${chemin} est obligatoire.`);
      else if (p.statut !== 'a_valider') erreurs.push(`${chemin} : une valeur vide doit être « à valider ».`);
      continue;
    }
    const probleme = controlerGenre(genre, p.valeur);
    if (probleme) erreurs.push(`${chemin} ${probleme}.`);
  }
  return erreurs;
}

/** Contrôles de sens, sur une configuration dont la forme est déjà correcte. */
function controlerSens(c: ConfigClinique): { erreurs: string[]; avertissements: string[] } {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const v = <T,>(p: Parametre<T>) => p.valeur;

  // Méta
  if (!VERSION.test(c.meta?.version ?? '')) erreurs.push('meta.version doit être de la forme x.y.z.');
  if (!estDateValide(c.meta?.date)) erreurs.push('meta.date doit être une date réelle de la forme AAAA-MM-JJ.');
  if (!c.meta?.auteur?.trim()) erreurs.push("meta.auteur est obligatoire.");

  // Nombres strictement positifs (la tolérance d'écart et le nombre de décimales peuvent valoir 0).
  const zeroPermis = ['dose.toleranceEcartPct', 'egfr.decimalesAffichage'];
  for (const [chemin, { genre }] of Object.entries(SCHEMA)) {
    const val = (lire(c, chemin) as Parametre<unknown> | undefined)?.valeur;
    if (genre === 'nombre' && val !== null && (val as number) <= 0 && !(zeroPermis.includes(chemin) && val === 0)) {
      erreurs.push(`${chemin} doit être strictement positif.`);
    }
  }
  const tolerance = v(c.dose.toleranceEcartPct)!;
  if (tolerance < 0 || tolerance > 100) erreurs.push('dose.toleranceEcartPct doit être compris entre 0 et 100.');
  const reduction = v(c.dose.reductionRisqueRenalPct);
  if (reduction !== null && reduction >= 100) erreurs.push('dose.reductionRisqueRenalPct doit être inférieur à 100.');
  if (!Number.isInteger(v(c.egfr.decimalesAffichage))) erreurs.push('egfr.decimalesAffichage doit être un entier.');
  if (!['2009', '2021'].includes(v(c.egfr.formuleAdulte)!)) erreurs.push('egfr.formuleAdulte doit valoir « 2009 » ou « 2021 ».');
  if (!['umol_L', 'mg_L', 'mg_dL'].includes(v(c.creatinine.uniteLaboratoire)!)) {
    erreurs.push('creatinine.uniteLaboratoire doit valoir « umol_L », « mg_L » ou « mg_dL ».');
  }
  if (c.creatinine.seuilEstimeAlerteUmolL && c.creatinine.seuilEstimeAlerteUmolL.unite !== 'µmol/L') {
    erreurs.push('creatinine.seuilEstimeAlerteUmolL : l’unité doit être µmol/L.');
  }

  // Coefficients CKD-EPI : signes attendus par la forme publiée, et valeur sourcée obligatoire.
  for (const nom of ['ckdEpi2009', 'ckdEpi2021'] as const) {
    const p = c.egfr[nom];
    const k = p.valeur!;
    if (p.statut !== 'source') erreurs.push(`egfr.${nom} : les coefficients d'une formule publiée doivent être « source ».`);
    if (!(k.constante > 0 && k.kappaFemme > 0 && k.kappaHomme > 0 && k.facteurFemme > 0)) {
      erreurs.push(`egfr.${nom} : constante, κ et facteur femme doivent être positifs.`);
    }
    if (!(k.alphaFemme < 0 && k.alphaHomme < 0 && k.exposantMax < 0)) erreurs.push(`egfr.${nom} : α et exposant max doivent être négatifs.`);
    if (!(k.baseAge > 0 && k.baseAge < 1)) erreurs.push(`egfr.${nom} : la base de l'âge doit être comprise entre 0 et 1.`);
  }

  // Produits : identifiants uniques, nom, concentration dans la fourchette du protocole (§10.2).
  const conc = v(c.protocoleAvc.concentrationMgIParMl)!;
  const ids = new Set<string>();
  for (const p of v(c.produits)!) {
    if (!p.id || ids.has(p.id)) erreurs.push(`produits : identifiant « ${p.id} » vide ou en double.`);
    if (p.id === 'autre') erreurs.push('produits : l’identifiant « autre » est réservé à la saisie manuelle.');
    ids.add(p.id);
    if (!p.nom.trim()) erreurs.push(`produits.${p.id} : le nom est obligatoire.`);
    if (p.concentrationMgIParMl <= 0) erreurs.push(`produits.${p.id} : concentration invalide.`);
    else if (p.concentrationMgIParMl < conc.min || p.concentrationMgIParMl > conc.max) {
      avertissements.push(`produits.${p.id} : ${p.concentrationMgIParMl} mgI/mL hors de la fourchette du protocole AVC (${conc.min} – ${conc.max}).`);
    }
  }

  // Grille adulte : doses positives, bornes strictement croissantes, seule la dernière tranche est ouverte.
  const grille = v(c.dose.grilleAdulte)!;
  grille.forEach((t, i) => {
    const derniere = i === grille.length - 1;
    if (t.doseGI <= 0) erreurs.push(`dose.grilleAdulte[${i}] : dose invalide.`);
    if (derniere && t.jusquaKg !== null) erreurs.push('dose.grilleAdulte : la dernière tranche doit être sans borne haute.');
    if (!derniere && (t.jusquaKg === null || t.jusquaKg <= 0)) erreurs.push(`dose.grilleAdulte[${i}] : borne haute invalide.`);
    const prec = grille[i - 1]?.jusquaKg;
    if (!derniere && i > 0 && prec != null && t.jusquaKg !== null && t.jusquaKg <= prec) {
      erreurs.push('dose.grilleAdulte : les bornes doivent être strictement croissantes.');
    }
  });

  // Cohérence dose × produit × volume : le volume obtenu doit rester dans la fourchette du protocole.
  const vol = v(c.protocoleAvc.volumeMl)!;
  for (const p of v(c.produits)!) {
    if (p.concentrationMgIParMl <= 0) continue;
    grille.forEach((t, i) => {
      const ml = (t.doseGI * 1000) / p.concentrationMgIParMl;
      if (ml < vol.min || ml > vol.max) {
        avertissements.push(
          `dose.grilleAdulte[${i}] avec ${p.nom} : ${ml.toFixed(1)} mL, hors de la fourchette de volume (${vol.min} – ${vol.max} mL).`,
        );
      }
    });
  }
  const plafond = v(c.dose.plafondPediatriqueGI);
  const doseMaxAdulte = Math.max(...grille.map((t) => t.doseGI));
  if (plafond !== null && plafond > doseMaxAdulte) {
    avertissements.push(`dose.plafondPediatriqueGI (${plafond} gI) dépasse la plus forte dose adulte (${doseMaxAdulte} gI).`);
  }

  // Protocole : chaque valeur proposée est dans sa fourchette.
  const pr = c.protocoleAvc;
  const dans = (chemin: string, val: number | null, f: { min: number; max: number } | null) => {
    if (val !== null && f !== null && (val < f.min || val > f.max)) {
      erreurs.push(`${chemin} (${val}) sort de sa fourchette ${f.min} – ${f.max}.`);
    }
  };
  dans('protocoleAvc.debitProposeMlS', v(pr.debitProposeMlS), v(pr.debitMlS));
  dans('protocoleAvc.serumProposeMl', v(pr.serumProposeMl), v(pr.serumMl));
  dans('protocoleAvc.delaiProposeS', v(pr.delaiProposeS), v(pr.delaiAcquisitionS));

  // Rein et délais : relations attendues entre seuils (§8.1, §10.3).
  const veineux = v(c.renal.seuilVeineuxOuSecondPassage)!;
  if (v(c.renal.seuilArterielPremierPassage)! < veineux) {
    erreurs.push('renal : le seuil artériel de premier passage doit être supérieur ou égal au seuil veineux.');
  }
  if (v(c.renal.seuilAdapterHydratation)! >= veineux) {
    erreurs.push("renal : le seuil d'adaptation de l'hydratation doit être inférieur au seuil veineux.");
  }
  if (v(c.delaiEntreInjections.risqueRenalHeures)! < v(c.delaiEntreInjections.normalHeures)!) {
    erreurs.push('delaiEntreInjections : le délai en cas de risque rénal doit être au moins égal au délai normal.');
  }

  const schwartz = v(c.egfr.schwartzAgeValideAns)!;
  if (schwartz.max > v(c.patient.ageAdulteAns)!) {
    avertissements.push(`egfr.schwartzAgeValideAns : la borne haute (${schwartz.max} ans) dépasse l'âge adulte (${v(c.patient.ageAdulteAns)} ans), elle ne servira jamais.`);
  }

  avertissements.push(...clesInconnues(c));
  return { erreurs, avertissements };
}

/** Contrôle complet de la configuration, sans jamais planter (une configuration importée peut être n'importe quoi). */
export function controlerConfig(c: ConfigClinique): ResultatControle {
  try {
    if (!estObjet(c) || !estObjet(c.meta)) return { erreurs: ['Configuration illisible.'], avertissements: [], aValider: [] };
    const structure = controlerStructure(c);
    const aValider = listerParametres(c).filter((p) => p.statut !== 'source' || p.vide);
    // Les contrôles de sens supposent une forme correcte : on ne les lance que si elle l'est.
    if (structure.length > 0) return { erreurs: structure, avertissements: [], aValider };
    return { ...controlerSens(c), aValider };
  } catch (e) {
    return { erreurs: [`Configuration illisible (${(e as Error).message}).`], avertissements: [], aValider: [] };
  }
}

/** Incrémente le dernier segment de la version (1.0.9 → 1.0.10). */
export function versionSuivante(version: string): string {
  if (!VERSION.test(version)) throw new Error(`Version « ${version} » invalide (attendu x.y.z).`);
  const [majeur, mineur, correctif] = version.split('.');
  return `${majeur}.${mineur}.${Number(correctif) + 1}`;
}

/**
 * Enregistre une modification du référent sous un nouveau numéro de version.
 * Refusée si rien n'a changé, si l'auteur ou la date manquent, ou si la configuration est invalide.
 * Le contrôle du rôle (seul le référent modifie) et l'unicité du numéro relèvent du stockage (partie 4).
 */
export function nouvelleVersion(
  ancienne: ConfigClinique,
  modifiee: ConfigClinique,
  infos: { auteur: string; commentaire: string; date: string },
): { config: ConfigClinique | null; erreurs: string[] } {
  const sansMeta = (c: ConfigClinique) => canonique({ ...c, meta: null });
  if (sansMeta(ancienne) === sansMeta(modifiee)) return { config: null, erreurs: ['Aucune modification à enregistrer.'] };
  let version: string;
  try {
    version = versionSuivante(ancienne.meta?.version);
  } catch (e) {
    return { config: null, erreurs: [(e as Error).message] };
  }
  const config: ConfigClinique = { ...structuredClone(modifiee), meta: { version, ...infos } };
  const { erreurs } = controlerConfig(config);
  return erreurs.length ? { config: null, erreurs } : { config, erreurs: [] };
}
