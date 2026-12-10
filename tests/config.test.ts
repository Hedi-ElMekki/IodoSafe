import { describe, expect, it } from 'vitest';
import {
  CONFIG_PAR_DEFAUT,
  SCHEMA,
  controlerConfig,
  listerParametres,
  nouvelleVersion,
  versionSuivante,
} from '../src/config/config';
import type { ConfigClinique } from '../src/config/types';

/** Copie modifiable de la configuration par défaut, transformée par f. */
const modifier = (f: (c: any) => void): ConfigClinique => {
  const c = structuredClone(CONFIG_PAR_DEFAUT);
  f(c);
  return c;
};
const erreursDe = (f: (c: any) => void) => controlerConfig(modifier(f)).erreurs;

describe('Configuration par défaut', () => {
  const { erreurs, avertissements, aValider } = controlerConfig(CONFIG_PAR_DEFAUT);
  const params = listerParametres(CONFIG_PAR_DEFAUT);
  const chemins = (statut: string) => params.filter((p) => p.statut === statut).map((p) => p.chemin).sort();

  it('est acceptée, versionnée et gelée', () => {
    expect(erreurs).toEqual([]);
    expect(CONFIG_PAR_DEFAUT.meta.version).toBe('1.0.0');
    expect(Object.isFrozen(CONFIG_PAR_DEFAUT.renal.seuilVeineuxOuSecondPassage)).toBe(true);
  });

  it('contient exactement les 43 paramètres du schéma', () => {
    expect(params.length).toBe(43);
    expect(params.map((p) => p.chemin).sort()).toEqual(Object.keys(SCHEMA).filter((p) => !['protocolesExamens', 'creatinine.seuilEstimeAlerteUmolL'].includes(p)).sort());
  });

  it('chaque paramètre indique son origine', () => {
    for (const p of params) expect(p.origine.trim().length, p.chemin).toBeGreaterThan(5);
  });

  it('aucune valeur qualifiée d’« exemple » ou d’« illustratif » n’a le statut « source »', () => {
    for (const p of params.filter((x) => x.statut === 'source')) {
      expect(p.origine, p.chemin).not.toMatch(/exemple|illustratif/i);
    }
  });

  it('les valeurs de démonstration sont exactement celles validées en phase 1', () => {
    expect(chemins('demo')).toEqual(
      [
        'dose.grilleAdulte',
        'dose.pediatrieMgIParKg',
        'dose.plafondPediatriqueGI',
        'protocoleAvc.debitMlS',
        'protocoleAvc.debitProposeMlS',
        'protocoleAvc.delaiProposeS',
        'protocoleAvc.serumProposeMl',
      ].sort(),
    );
  });

  it('les valeurs absentes du document restent vides et « à valider »', () => {
    const vides = aValider.filter((p) => p.vide);
    expect(vides.map((p) => p.chemin).sort()).toEqual(
      [
        'application.conservationJours',
        'catheter.debitMaxMlSParCalibre',
        'catheter.debitMaxVeinesFragilesMlS',
        'creatinine.plageVraisemblableMgDl',
        'dose.reductionRisqueRenalPct',
        'patient.poidsValideKg',
      ].sort(),
    );
    for (const p of vides) expect(p.statut).toBe('a_valider');
  });

  it('signale que la tranche > 90 kg avec le produit à 350 dépasse 50 mL (18,5 gI ÷ 0,35 = 52,9 mL)', () => {
    expect(avertissements).toEqual([
      'dose.grilleAdulte[2] avec Produit à 350 mgI/mL : 52.9 mL, hors de la fourchette de volume (35 – 50 mL).',
    ]);
  });

  it('grille de démonstration = volumes du §7.3 (35 / 40 / 50 mL) × 370 mgI/mL', () => {
    const doses = CONFIG_PAR_DEFAUT.dose.grilleAdulte.valeur!.map((t) => t.doseGI);
    [35, 40, 50].forEach((ml, i) => expect(doses[i]).toBeCloseTo((ml * 370) / 1000, 10));
  });

  it('bornes de la grille : < 50 | 50 ≤ poids ≤ 90 | > 90 kg', () => {
    expect(CONFIG_PAR_DEFAUT.dose.grilleAdulte.valeur!.map((t) => [t.jusquaKg, t.borneIncluse])).toEqual([
      [50, false],
      [90, true],
      [null, false],
    ]);
  });

  it('plafond pédiatrique = 40 mL × 370 mgI/mL ; dose pédiatrique = 1 mL/kg × 370', () => {
    expect(CONFIG_PAR_DEFAUT.dose.plafondPediatriqueGI.valeur).toBeCloseTo((40 * 370) / 1000, 10);
    expect(CONFIG_PAR_DEFAUT.dose.pediatrieMgIParKg.valeur).toBe(370);
  });

  it('CKD-EPI 2009 : coefficients de Levey 2009, sans coefficient ethnique', () => {
    expect(CONFIG_PAR_DEFAUT.egfr.formuleAdulte.valeur).toBe('2009');
    expect(CONFIG_PAR_DEFAUT.egfr.ckdEpi2009.valeur).toMatchObject({
      constante: 141, kappaFemme: 0.7, kappaHomme: 0.9, alphaFemme: -0.329, alphaHomme: -0.411,
      exposantMax: -1.209, baseAge: 0.993, facteurFemme: 1.018,
    });
  });

  it('CKD-EPI 2021 : coefficients d’Inker 2021', () => {
    expect(CONFIG_PAR_DEFAUT.egfr.ckdEpi2021.valeur).toMatchObject({
      constante: 142, kappaFemme: 0.7, kappaHomme: 0.9, alphaFemme: -0.241, alphaHomme: -0.302,
      exposantMax: -1.2, baseAge: 0.9938, facteurFemme: 1.012,
    });
  });
});

describe('Contrôle de la configuration : forme', () => {
  it('ne plante jamais, même sur une configuration illisible', () => {
    expect(controlerConfig(null as any).erreurs).toEqual(['Configuration illisible.']);
    expect(controlerConfig({ meta: {} } as any).erreurs.length).toBe(43);
  });

  it('refuse un paramètre tronqué (clé « valeur » absente) ou supprimé', () => {
    expect(erreursDe((c) => delete c.dose.grilleAdulte.valeur)).toEqual(['dose.grilleAdulte : paramètre absent.']);
    expect(erreursDe((c) => delete c.protocoleAvc.debitMlS)).toEqual(['protocoleAvc.debitMlS : paramètre absent.']);
  });

  it('refuse un statut mal orthographié et une valeur du mauvais type', () => {
    expect(erreursDe((c) => (c.renal.seuilInclus.statut = 'sourc'))).toEqual(['renal.seuilInclus : statut « sourc » inconnu.']);
    expect(erreursDe((c) => (c.protocoleAvc.debitProposeMlS.valeur = '5'))).toEqual(['protocoleAvc.debitProposeMlS doit être un nombre.']);
  });

  it('refuse des coefficients CKD-EPI incomplets ou de mauvais type', () => {
    expect(erreursDe((c) => (c.egfr.ckdEpi2009.valeur.constante = null))).toEqual(['egfr.ckdEpi2009 coefficients incomplets.']);
    expect(erreursDe((c) => (c.egfr.ckdEpi2021.valeur.alphaFemme = 'x'))).toEqual(['egfr.ckdEpi2021 coefficients incomplets.']);
  });

  it('refuse de vider une valeur du document, même « à valider »', () => {
    for (const chemin of ['metformine.dureeArretHeures', 'creatinine.validitePatientStableMois', 'renal.seuilVeineuxOuSecondPassage']) {
      const [a, b] = chemin.split('.');
      expect(erreursDe((c) => { c[a][b].valeur = null; c[a][b].statut = 'a_valider'; })).toEqual([`${chemin} est obligatoire.`]);
    }
  });

  it('refuse une valeur facultative vide qui ne serait pas « à valider »', () => {
    expect(erreursDe((c) => (c.patient.poidsValideKg.statut = 'source'))).toEqual(['patient.poidsValideKg : une valeur vide doit être « à valider ».']);
  });
});

describe('Contrôle de la configuration : sens', () => {
  it('refuse une grille aux bornes non croissantes ou dont la dernière tranche est fermée', () => {
    expect(erreursDe((c) => {
      c.dose.grilleAdulte.valeur[1].jusquaKg = 40;
      c.dose.grilleAdulte.valeur[2].jusquaKg = 120;
    }).length).toBe(2);
  });

  it('refuse un débit proposé hors de la fourchette du protocole', () => {
    expect(erreursDe((c) => (c.protocoleAvc.debitProposeMlS.valeur = 7))).toEqual([
      'protocoleAvc.debitProposeMlS (7) sort de sa fourchette 4 – 6.',
    ]);
  });

  it('refuse des coefficients CKD-EPI aux signes impossibles ou non sourcés', () => {
    expect(erreursDe((c) => (c.egfr.ckdEpi2009.valeur.alphaHomme = 0.411))).toEqual(['egfr.ckdEpi2009 : α et exposant max doivent être négatifs.']);
    expect(erreursDe((c) => (c.egfr.ckdEpi2021.valeur.baseAge = 1.2))).toEqual(["egfr.ckdEpi2021 : la base de l'âge doit être comprise entre 0 et 1."]);
    expect(erreursDe((c) => (c.egfr.ckdEpi2021.statut = 'demo'))).toEqual(["egfr.ckdEpi2021 : les coefficients d'une formule publiée doivent être « source »."]);
  });

  it('refuse une formule inconnue, une réduction de 100 %, une tolérance de 150 % et un débit de cathéter négatif', () => {
    expect(erreursDe((c) => {
      c.egfr.formuleAdulte.valeur = '1999';
      c.dose.reductionRisqueRenalPct.valeur = 100;
      c.dose.toleranceEcartPct.valeur = 150;
    }).length).toBe(3);
    expect(erreursDe((c) => (c.catheter.debitMaxMlSParCalibre.valeur['18G'] = -1)).length).toBe(1);
  });

  it('refuse des seuils rénaux ou des délais incohérents', () => {
    expect(erreursDe((c) => (c.renal.seuilArterielPremierPassage.valeur = 25)).length).toBe(1);
    expect(erreursDe((c) => (c.renal.seuilAdapterHydratation.valeur = 30)).length).toBe(1);
    expect(erreursDe((c) => (c.delaiEntreInjections.risqueRenalHeures.valeur = 2)).length).toBe(1);
  });

  it('avertit (sans refuser) pour un produit hors fourchette et un plafond pédiatrique trop haut', () => {
    const c = modifier((x) => {
      x.produits.valeur.push({ id: 'p240', nom: 'Produit à 240', concentrationMgIParMl: 240 });
      x.dose.plafondPediatriqueGI.valeur = 20;
    });
    const { erreurs, avertissements } = controlerConfig(c);
    expect(erreurs).toEqual([]);
    expect(avertissements.join('\n')).toContain('produits.p240 : 240 mgI/mL hors de la fourchette');
    expect(avertissements.join('\n')).toContain('dose.plafondPediatriqueGI (20 gI) dépasse la plus forte dose adulte (18.5 gI)');
  });

  it('accepte une table de cathéters renseignée, qui n’est alors plus vide', () => {
    const c = modifier((x) => (x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 6, '20G': 5 }));
    const { erreurs, aValider } = controlerConfig(c);
    expect(erreurs).toEqual([]);
    expect(aValider.find((p) => p.chemin === 'catheter.debitMaxMlSParCalibre')!.vide).toBe(false);
  });
});

describe('Versionnement', () => {
  it('incrémente le dernier segment et refuse les versions mal formées', () => {
    expect(versionSuivante('1.0.9')).toBe('1.0.10');
    for (const v of ['1.0', '1..0', ' -1.0.0', 'v1.0.0']) expect(() => versionSuivante(v), v).toThrow();
  });

  const infos = { auteur: 'Référent (démo)', commentaire: 'Seuil inclus', date: '2026-11-11' };

  it('une modification crée une nouvelle version sans toucher à l’ancienne', () => {
    const modifiee = modifier((c) => (c.renal.seuilInclus.valeur = true));
    const { config, erreurs } = nouvelleVersion(CONFIG_PAR_DEFAUT, modifiee, infos);
    expect(erreurs).toEqual([]);
    expect(config!.meta.version).toBe('1.0.1');
    expect(config!.renal.seuilInclus.valeur).toBe(true);
    expect(CONFIG_PAR_DEFAUT.renal.seuilInclus.valeur).toBe(false);
  });

  it('refuse une version sans changement, sans auteur, ou invalide', () => {
    expect(nouvelleVersion(CONFIG_PAR_DEFAUT, modifier(() => {}), infos).erreurs).toEqual(['Aucune modification à enregistrer.']);
    const modifiee = modifier((c) => (c.renal.seuilInclus.valeur = true));
    expect(nouvelleVersion(CONFIG_PAR_DEFAUT, modifiee, { ...infos, auteur: ' ' }).erreurs).toEqual(['meta.auteur est obligatoire.']);
    const invalide = modifier((c) => (c.protocoleAvc.debitProposeMlS.valeur = 9));
    expect(nouvelleVersion(CONFIG_PAR_DEFAUT, invalide, infos).config).toBeNull();
  });
});

describe('Contre-vérification : points complémentaires', () => {
  const infos = { auteur: 'Référent (démo)', commentaire: 'Test', date: '2026-11-11' };

  it('accepte 0 décimale à l’affichage', () => {
    expect(erreursDe((c) => (c.egfr.decimalesAffichage.valeur = 0))).toEqual([]);
  });

  it('refuse les versions à zéro de tête et les dates impossibles', () => {
    expect(() => versionSuivante('01.0.9')).toThrow();
    expect(erreursDe((c) => (c.meta.date = '2026-13-45'))).toEqual(['meta.date doit être une date réelle de la forme AAAA-MM-JJ.']);
  });

  it('nouvelleVersion renvoie une erreur (sans planter) si l’ancienne version est mal formée', () => {
    const ancienne = modifier((c) => (c.meta.version = 'x'));
    const modifiee = modifier((c) => (c.renal.seuilInclus.valeur = true));
    expect(nouvelleVersion(ancienne, modifiee, infos).erreurs).toEqual(['Version « x » invalide (attendu x.y.z).']);
  });

  it('des clés simplement réordonnées ne sont pas une modification', () => {
    const inverse = Object.fromEntries(Object.entries(structuredClone(CONFIG_PAR_DEFAUT)).reverse());
    expect(nouvelleVersion(CONFIG_PAR_DEFAUT, inverse as ConfigClinique, infos).erreurs).toEqual(['Aucune modification à enregistrer.']);
  });

  it('avertit pour une clé inconnue (faute de frappe probable)', () => {
    const { erreurs, avertissements } = controlerConfig(modifier((c) => {
      c.renal.seuilVeineuxOuSecondPasage = c.renal.seuilVeineuxOuSecondPassage;
      c.dose.grilleAdulte.commentaire = 'x';
    }));
    expect(erreurs).toEqual([]);
    expect(avertissements).toContain('renal.seuilVeineuxOuSecondPasage : clé inconnue, ignorée (faute de frappe ?).');
    expect(avertissements).toContain('dose.grilleAdulte.commentaire : clé inconnue, ignorée (faute de frappe ?).');
  });

  it('avertit si la borne haute de Schwartz dépasse l’âge adulte', () => {
    const { avertissements } = controlerConfig(modifier((c) => (c.egfr.schwartzAgeValideAns.valeur = { min: 1, max: 20 })));
    expect(avertissements.join('\n')).toContain('egfr.schwartzAgeValideAns');
  });
});
