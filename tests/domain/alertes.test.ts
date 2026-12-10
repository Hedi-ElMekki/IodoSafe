// Règles d'alerte : chaque ligne du §10.3 en urgence et en programmé, et les invariants de sécurité.
import { afterAll, describe, expect, it } from 'vitest';
import { type Analyse, CODES_ALERTE, type DossierExamen, type Mode, analyser } from '../../src/domain/alertes';
import { avec, config } from '../aides';
import initiaux from '../../src/config/protocoles-initiaux.json';
import type { ProtocoleExamen } from '../../src/config/types';

const MAINTENANT = '2026-11-11T10:00:00Z';

/** Dossier « sans particularité » : adulte de 60 ans, 70 kg, créatinine récente et normale. */
function dossier(mode: Mode, modif: (d: DossierExamen) => void = () => {}): DossierExamen {
  const d: DossierExamen = {
    mode,
    maintenant: MAINTENANT,
    patient: { ageAns: 60, poidsKg: 70, tailleCm: null, sexe: 'M' },
    creatinine: { valeur: 90, dateDosage: '2026-11-01', patientAigu: false, confirmeeMalgreInvraisemblance: false },
    voie: 'veineuse',
    antecedents: {
      reactionContraste: false, asthme: false, maladieCardiaqueSevere: false, autresAllergies: false, thyroide: false,
      insuffisanceCardiaque: false, pathologieRenaleHtaDiabete: false, insuffisanceRenaleAigue: false, dialyse: false,
      metformine: false, grossessePossible: false, anticoagulation: false,
    },
    dernierContraste: null,
    produitId: 'p370',
    calibre: '18G',
    sitePonction: null,
    veinesFragiles: false,
    choix: null,
    injecte: null,
  };
  modif(d);
  return d;
}

const vus = new Set<string>();
/** Analyse et mémorise les codes rencontrés (pour vérifier que chaque code est testé). */
function analyse(d: DossierExamen, c = config): Analyse {
  const r = analyser(d, c);
  r.alertes.forEach((x) => vus.add(x.code));
  return r;
}
const alerte = (r: Analyse, code: string) => r.alertes.find((x) => x.code === code);
const codes = (r: Analyse) => r.alertes.map((x) => x.code).sort();
/** eDFG ≈ 25 : homme de 70 ans, 230 µmol/L. */
const insuffisant = (d: DossierExamen) => {
  d.patient.ageAns = 70;
  d.creatinine.valeur = 230;
};

describe('Bêtabloquants et hydratation', () => {
  it('alerte sans bloquer pour une estimation confirmée au-dessus d’un seuil fictif configuré', () => {
    const c = avec((x) => { x.creatinine.seuilEstimeAlerteUmolL = { valeur: 200, unite: 'µmol/L', statut: 'a_valider', origine: 'Seuil fictif pour test' }; });
    const d = dossier('programme', (x) => { x.creatinine.clairanceCockcroft = 25; x.creatinine.clairanceCompatibleCockcroft = true; });
    const a = alerte(analyse(d, c), 'CREATININE_ESTIMEE_ELEVEE');
    expect(a).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup', clotureSansAvisInterdite: false });
    expect(a?.regle).toContain('200');
    d.creatinine.clairanceCompatibleCockcroft = false;
    expect(alerte(analyse(d, c), 'CREATININE_ESTIMEE_ELEVEE')).toBeUndefined();
  });
  it('classe le terrain rénal sans créatinine en information dans le nouveau parcours', () => {
    const r = analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.creatinine.valeur = null; d.antecedents.pathologieRenaleHtaDiabete = true; }));
    expect(alerte(r, 'DOSAGE_A_PROPOSER')?.gravite).toBe('info');
    expect(alerte(r, 'FONCTION_RENALE_NON_EVALUEE')?.gravite).toBe('bloquant');
  });
  it('signale le site de ponction manquant dans le nouveau parcours', () => {
    expect(alerte(analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.sitePonction = null; })), 'SITE_NON_RENSEIGNE')?.gravite).toBe('bloquant');
  });
  it('signale un historique du contraste manquant dans le nouveau parcours', () => {
    const r = analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.contrasteRecent = null; }));
    expect(alerte(r, 'CONTRASTE_NON_RENSEIGNE')?.gravite).toBe('bloquant');
  });
  it('distingue une réponse de sécurité inconnue confirmée d’un champ vide', () => {
    const vide = analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.antecedents.anticoagulation = null; }));
    expect(alerte(vide, 'ANTECEDENT_SECURITE_INCONNU')?.gravite).toBe('bloquant');
    const inconnu = analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.antecedents.anticoagulation = null; d.antecedentsInconnus = ['anticoagulation']; }));
    expect(alerte(inconnu, 'ANTECEDENT_SECURITE_INCONNU')?.gravite).toBe('attention');
  });
  it('alerte pour un autre produit et calcule sa dose avec sa concentration réelle', () => {
    const protocole = structuredClone(initiaux.protocoles.find((p) => p.id === 'perfusion')!) as ProtocoleExamen;
    const r = analyse(dossier('urgence', (d) => {
      d.parcoursActualise = true; d.protocole = protocole; d.produitId = 'autre';
      d.produitAutre = { id: 'autre', nom: 'Produit fictif', concentrationMgIParMl: 300 };
    }));
    expect(alerte(r, 'PRODUIT_AUTRE')).toBeDefined();
    expect(alerte(r, 'CONCENTRATION_INSUFFISANTE')).toBeDefined();
    expect(r.dose).toMatchObject({ calculee: true, volumeMl: 50, doseProposeeGI: 15 });
  });
  it.each([
    ['cerebral', 50, null], ['perfusion', 50, 5], ['angio_art', 80, 3], ['angio_vein', 80, 3],
    ['angio_mort', 140, 3], ['rachis_lomb', 90, 2], ['rachis_cerv', 90, 2],
  ])('utilise le protocole %s et sa proposition de débit', (id, volume, debit) => {
    const protocole = structuredClone(initiaux.protocoles.find((p) => p.id === id)!) as ProtocoleExamen;
    const r = analyse(dossier('urgence', (d) => { d.parcoursActualise = true; d.protocole = protocole; }));
    expect(r.dose).toMatchObject({ calculee: true, volumeMl: volume });
    expect(r.injection?.debitMlS ?? null).toBe(debit);
    if (r.injection && id !== 'perfusion') expect(r.injection.serumMl).toBeNull();
  });
  it('signale une concentration sous le seuil du protocole', () => {
    const protocole = structuredClone(initiaux.protocoles.find((p) => p.id === 'perfusion')!) as ProtocoleExamen;
    protocole.concentrationMinMgIMl = 400;
    const r = analyse(dossier('programme', (d) => { d.parcoursActualise = true; d.protocole = protocole; }));
    expect(alerte(r, 'CONCENTRATION_INSUFFISANTE')).toMatchObject({ gravite: 'attention' });
    expect(r.dose).toMatchObject({ calculee: true, volumeMl: 50, doseProposeeGI: 18.5 });
  });
  it('ne propose pas de dose ni de débit pédiatriques dans le nouveau parcours', () => {
    const protocole = structuredClone(initiaux.protocoles.find((p) => p.id === 'perfusion')!) as ProtocoleExamen;
    const r = analyse(dossier('urgence', (d) => { d.parcoursActualise = true; d.patient.ageAns = 10; d.protocole = protocole; d.produitId = 'autre'; d.produitAutre = { id: 'autre', nom: 'Produit fictif', concentrationMgIParMl: 300 }; }));
    expect(r.dose).toMatchObject({ calculee: false, raison: 'dose_pediatrique_non_configuree' });
    expect(r.injection).toBeNull();
    expect(alerte(r, 'CONCENTRATION_INSUFFISANTE')).toBeDefined();
  });
  it('signale le traitement et renforce la consigne en présence d’asthme', () => {
    const r = analyse(dossier('urgence', (d) => { d.antecedents.betabloquant = true; d.antecedents.asthme = true; }));
    expect(alerte(r, 'BETABLOQUANT')).toMatchObject({ gravite: 'attention', regle: 'Bêtabloquant et asthme' });
    expect(alerte(r, 'BETABLOQUANT')?.message).toContain('avis médical');
  });
  it('signale une réponse non renseignée', () => {
    expect(alerte(analyse(dossier('programme', (d) => { d.antecedents.betabloquant = null; })), 'BETABLOQUANT_NON_RENSEIGNE')).toBeDefined();
  });
  it('ne propose pas la plage standard pour une insuffisance cardiaque', () => {
    const r = analyse(dossier('programme', (d) => { insuffisant(d); d.antecedents.insuffisanceCardiaque = true; }));
    expect(r.hydratation).toBeNull();
    expect(alerte(r, 'RISQUE_RENAL')?.message).toContain('ne pas appliquer la plage standard');
    expect(alerte(r, 'HYDRATATION_A_ADAPTER')).toBeDefined();
  });
});

describe('Dossier sans particularité', () => {
  it('programmé : aucune alerte bloquante, seulement les paramètres non configurés', () => {
    const r = analyse(dossier('programme'));
    expect(codes(r)).toEqual(['CAPACITE_CATHETER_INCONNUE', 'PLAGE_POIDS_NON_CONFIGUREE', 'VRAISEMBLANCE_NON_CONFIGUREE']);
    expect(r.exigences).toEqual({ validationManipulateurBloquee: false, radiologueAvantInjection: false, radiologueApresCoup: false, clotureBloquee: false });
    expect(r.dose).toMatchObject({ calculee: true, doseGI: 14.8, volumeMl: 40 });
  });
});

describe('Réaction antérieure à un contraste (§10.3 : avis médical, produit différent, prémédication)', () => {
  it('programmé : bloquant, radiologue avant l’injection', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.antecedents.reactionContraste = true))), 'REACTION_ANTERIEURE'))
      .toMatchObject({ gravite: 'bloquant', radiologue: 'avant_injection' });
  });
  it('urgence : attention, radiologue après coup, examen non retardé', () => {
    const a = alerte(analyse(dossier('urgence', (d) => (d.antecedents.reactionContraste = true))), 'REACTION_ANTERIEURE')!;
    expect(a).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup', clotureSansAvisInterdite: false });
    expect(a.message).toContain('ne pas retarder');
  });
  it('allergie non renseignée : donnée minimale de l’urgence', () => {
    expect(alerte(analyse(dossier('urgence', (d) => (d.antecedents.reactionContraste = null))), 'ALLERGIE_NON_RENSEIGNEE')!.gravite).toBe('attention');
  });
  it('asthme, maladie cardiaque sévère, autres allergies : information (§8)', () => {
    const r = analyse(dossier('programme', (d) => {
      d.antecedents.asthme = true;
      d.antecedents.autresAllergies = true;
    }));
    expect(alerte(r, 'HYPERSENSIBILITE_AUTRE')).toMatchObject({ gravite: 'info', regle: 'Facteur(s) : asthme, autres allergies' });
  });
});

describe('eDFG sous le seuil (§10.3 : validation médicale, hydratation, dose minimale)', () => {
  it('programmé : 70 ans, 230 µmol/L → eDFG 24,4 < 30, hydratation 490 à 1050 mL, bloquant', () => {
    const r = analyse(dossier('programme', insuffisant));
    const a = alerte(r, 'RISQUE_RENAL')!;
    expect(r.patientARisqueRenal).toBe(true);
    expect(a.gravite).toBe('bloquant');
    expect(a.regle).toMatch(/^eDFG \d+,\d < 30 — voie veineuse, CKD-EPI 2009/);
    expect(a.message).toMatch(/490 à 1\s?050 mL/); // séparateur de milliers français
    expect(a.message).toContain('envisager la dose minimale');
  });
  it('urgence : attention, après coup, hydratation possible après l’examen', () => {
    const a = alerte(analyse(dossier('urgence', insuffisant)), 'RISQUE_RENAL')!;
    expect(a).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup' });
    expect(a.message).toContain("après l'examen");
  });
  it('réduction de dose configurée : affichée dans la consigne (Q26)', () => {
    const c = avec((x) => (x.dose.reductionRisqueRenalPct.valeur = 20));
    expect(alerte(analyse(dossier('programme', insuffisant), c), 'RISQUE_RENAL')!.message).toContain('réduction proposée de 20 %');
  });
  it('eDFG 30,0 exactement : pas à risque (Q23)', () => {
    // Homme de 60 ans, 201,7 µmol/L : eDFG CKD-EPI 2009 = 30,04, affiché 30,0 (référence Python).
    const r = analyse(dossier('programme', (d) => (d.creatinine.valeur = 201.7)));
    if (!r.dfg.calcule) throw new Error();
    expect(r.dfg.texte).toBe('30,0');
    expect(r.patientARisqueRenal).toBe(false);
  });
  it('voie artérielle de premier passage : seuil 45', () => {
    const r = analyse(dossier('programme', (d) => {
      d.voie = 'arterielle_premier_passage';
      d.creatinine.valeur = 150; // eDFG ≈ 43
    }));
    expect(alerte(r, 'RISQUE_RENAL')!.regle).toContain('< 45 — voie artérielle de premier passage');
  });
});

describe('Créatinine : validité, absence, saisie (§8.1, §9.4, §10.3, Q19, Q21)', () => {
  it('patient stable : valide 3 mois calendaires (le jour même encore valide, le lendemain non)', () => {
    const valide = analyse(dossier('programme', (d) => (d.creatinine.dateDosage = '2026-08-11T10:00:00Z')));
    const perimee = analyse(dossier('programme', (d) => (d.creatinine.dateDosage = '2026-08-10')));
    expect(alerte(valide, 'CREATININE_PERIMEE')).toBeUndefined();
    expect(alerte(perimee, 'CREATININE_PERIMEE')).toMatchObject({ gravite: 'attention', regle: 'Plus de 3 mois (patient stable)' });
  });
  it('patient aigu : valide 7 jours ; en urgence, simple information', () => {
    const aigu = (mode: Mode) => dossier(mode, (d) => {
      d.creatinine.patientAigu = true;
      d.creatinine.dateDosage = '2026-11-03';
    });
    expect(alerte(analyse(aigu('programme')), 'CREATININE_PERIMEE')!.gravite).toBe('attention');
    expect(alerte(analyse(aigu('urgence')), 'CREATININE_PERIMEE')!.gravite).toBe('info');
  });
  it('date du dosage dans le futur : incohérente', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.dateDosage = '2026-12-01'))), 'DATE_DOSAGE_FUTURE')).toBeDefined();
  });
  it('programmé, sans dosage, avec rein/HTA/diabète : proposer le dosage', () => {
    const r = analyse(dossier('programme', (d) => {
      d.creatinine.valeur = null;
      d.antecedents.pathologieRenaleHtaDiabete = true;
    }));
    expect(alerte(r, 'DOSAGE_A_PROPOSER')!.gravite).toBe('attention');
  });
  it('programmé, sans dosage ni facteur de risque : dosage non requis', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.valeur = null))), 'DOSAGE_NON_REQUIS')!.gravite).toBe('info');
  });
  it('urgence sans créatinine : ne pas bloquer, décision tracée après coup (§9.4)', () => {
    const r = analyse(dossier('urgence', (d) => (d.creatinine.valeur = null)));
    expect(alerte(r, 'FONCTION_RENALE_NON_EVALUEE')).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup' });
    expect(r.exigences.radiologueAvantInjection).toBe(false);
  });
  it('enfant sans taille : fonction rénale non évaluée (Q21)', () => {
    const r = analyse(dossier('programme', (d) => {
      d.patient.ageAns = 8;
      d.patient.poidsKg = 25;
      d.patient.tailleCm = null;
      d.creatinine.valeur = 40;
    }));
    expect(alerte(r, 'FONCTION_RENALE_NON_EVALUEE')!.regle).toBe('Taille manquante : eDFG non calculable');
  });
  it('adulte sans sexe avec créatinine : sexe manquant (point e) ; en urgence, une seule alerte qui en donne la raison', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.patient.sexe = null))), 'SEXE_MANQUANT')!.gravite).toBe('bloquant');
    const u = analyse(dossier('urgence', (d) => (d.patient.sexe = null)));
    expect(alerte(u, 'SEXE_MANQUANT')).toBeUndefined();
    expect(alerte(u, 'FONCTION_RENALE_NON_EVALUEE')).toMatchObject({ regle: 'Sexe manquant (nécessaire à CKD-EPI)', radiologue: 'apres_coup' });
  });
  it('créatinine invalide', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.valeur = -4))), 'CREATININE_INVALIDE')).toBeDefined();
  });
  it('vraisemblance : 12 saisi en µmol/L → confirmation demandée, puis tracée une fois confirmée', () => {
    const c = avec((x) => (x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 }));
    const douze = (confirme: boolean) => dossier('urgence', (d) => {
      d.creatinine.valeur = 12;
      d.creatinine.confirmeeMalgreInvraisemblance = confirme;
    });
    expect(alerte(analyse(douze(false), c), 'CREATININE_INVRAISEMBLABLE')!.gravite).toBe('attention');
    expect(alerte(analyse(douze(true), c), 'CREATININE_CONFIRMEE')!.gravite).toBe('info');
  });
  it('enfant de 17 ans : Schwartz hors de son âge de validation (information)', () => {
    const r = analyse(dossier('programme', (d) => {
      d.patient.ageAns = 17;
      d.patient.tailleCm = 170;
      d.creatinine.valeur = 70;
    }));
    expect(alerte(r, 'SCHWARTZ_HORS_VALIDATION')!.gravite).toBe('info');
  });
});

describe('Metformine (§8.2)', () => {
  it('signale le cas pédagogique sur la clairance sans la convertir en DFGe', () => {
    const d = dossier('urgence', (x) => { x.creatinine.valeur = null; x.creatinine.clairanceCockcroft = 29; x.antecedents.metformine = true; });
    const r = analyse(d);
    const a = alerte(r, 'CLAIRANCE_METFORMINE_PRECAUTION');
    expect(a).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup', clotureSansAvisInterdite: false });
    expect(a?.message).toContain("jour de l'examen pendant 48 h");
    expect(a?.message).toContain('hydratation');
    expect(r.dfg.calcule).toBe(false);
    d.creatinine.clairanceCockcroft = 30;
    expect(alerte(analyse(d), 'CLAIRANCE_METFORMINE_PRECAUTION')).toBeUndefined();
    d.creatinine.clairanceCockcroft = 29;
    d.antecedents.metformine = false;
    expect(alerte(analyse(d), 'CLAIRANCE_METFORMINE_PRECAUTION')).toBeUndefined();
  });
  const metf = (mode: Mode, f: (d: DossierExamen) => void = () => {}) =>
    analyse(dossier(mode, (d) => {
      d.antecedents.metformine = true;
      f(d);
    }));
  it('eDFG < 30 : arrêt 48 h', () => {
    expect(alerte(metf('programme', insuffisant), 'METFORMINE_ARRET')).toMatchObject({ titre: 'Metformine : arrêt 48 h recommandé' });
  });
  it('voie artérielle de premier passage ou IRA : arrêt 48 h, même avec un eDFG normal', () => {
    expect(alerte(metf('programme', (d) => (d.voie = 'arterielle_premier_passage')), 'METFORMINE_ARRET')!.regle).toBe('voie artérielle de premier passage');
    expect(alerte(metf('programme', (d) => (d.antecedents.insuffisanceRenaleAigue = true)), 'METFORMINE_ARRET')!.regle).toBe('insuffisance rénale aiguë');
  });
  it('eDFG ≥ 30 (y compris 30,0) : ne pas arrêter', () => {
    expect(alerte(metf('programme'), 'METFORMINE_POURSUIVRE')).toBeDefined();
    expect(alerte(metf('programme', (d) => (d.creatinine.valeur = 201.7)), 'METFORMINE_POURSUIVRE')!.regle).toBe('eDFG 30,0 ≥ 30');
  });
  it('eDFG inconnu : décision médicale (la règle ne s’applique pas sans eDFG)', () => {
    expect(alerte(metf('urgence', (d) => (d.creatinine.valeur = null)), 'METFORMINE_DFG_INCONNU')!.gravite).toBe('attention');
  });
});

describe('Délai depuis la dernière injection (§8.1, §10.3)', () => {
  const depuis = (heures: number, f: (d: DossierExamen) => void = () => {}) =>
    analyse(dossier('programme', (d) => {
      d.dernierContraste = new Date(Date.parse(MAINTENANT) - heures * 3600e3).toISOString();
      f(d);
    }));
  it('3 h avec eDFG normal : insuffisant (4 h) ; 5 h : suffisant', () => {
    expect(alerte(depuis(3), 'DELAI_INSUFFISANT')!.message).toBe('Délai requis : 4 h.');
    expect(alerte(depuis(5), 'DELAI_INSUFFISANT')).toBeUndefined();
  });
  it('24 h avec eDFG < 30 ou en dialyse : insuffisant (48 h)', () => {
    expect(alerte(depuis(24, insuffisant), 'DELAI_INSUFFISANT')!.message).toContain('48 h');
    expect(alerte(depuis(24, (d) => (d.antecedents.dialyse = true)), 'DELAI_INSUFFISANT')).toBeDefined();
  });
  it('24 h avec eDFG inconnu : à vérifier', () => {
    expect(alerte(depuis(24, (d) => (d.creatinine.valeur = null)), 'DELAI_A_VERIFIER')).toBeDefined();
  });
  it('dernière injection dans le futur : incohérente', () => {
    expect(alerte(depuis(-2), 'DATE_INJECTION_FUTURE')).toBeDefined();
  });
});

describe('Grossesse possible (§10.3, Q24)', () => {
  it('programmé : validation par le manipulateur seul impossible (bloquant, radiologue avant)', () => {
    const r = analyse(dossier('programme', (d) => (d.antecedents.grossessePossible = true)));
    expect(alerte(r, 'GROSSESSE_POSSIBLE')).toMatchObject({ gravite: 'bloquant', radiologue: 'avant_injection' });
    expect(r.exigences.radiologueAvantInjection).toBe(true);
  });
  it('urgence : alerte sans blocage, avis après coup, clôture impossible sans avis', () => {
    const r = analyse(dossier('urgence', (d) => (d.antecedents.grossessePossible = true)));
    expect(alerte(r, 'GROSSESSE_POSSIBLE')).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup', clotureSansAvisInterdite: true });
    expect(r.exigences).toEqual({ validationManipulateurBloquee: false, radiologueAvantInjection: false, radiologueApresCoup: true, clotureBloquee: true });
  });
  it('non renseignée : dépister systématiquement', () => {
    const femme = (sexe: 'F' | 'M' | null) => analyse(dossier('programme', (d) => {
      d.patient.sexe = sexe;
      d.antecedents.grossessePossible = null;
    }));
    expect(alerte(femme('F'), 'GROSSESSE_NON_RENSEIGNEE')!.gravite).toBe('bloquant');
    expect(alerte(femme(null), 'GROSSESSE_NON_RENSEIGNEE')).toBeDefined();
    expect(alerte(femme('M'), 'GROSSESSE_NON_RENSEIGNEE')).toBeUndefined(); // sans objet chez un homme
  });
});

describe('Thyroïde et hydratation (§10.3)', () => {
  it('thyroïde : avis médical', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.antecedents.thyroide = true))), 'THYROIDE')!.gravite).toBe('bloquant');
  });
  it('insuffisance cardiaque chez un patient à risque : hydratation à adapter', () => {
    const r = analyse(dossier('programme', (d) => {
      insuffisant(d);
      d.antecedents.insuffisanceCardiaque = true;
    }));
    expect(alerte(r, 'HYDRATATION_A_ADAPTER')!.regle).toBe('insuffisance cardiaque');
  });
  it('DFG < 15 : hydratation à adapter', () => {
    const r = analyse(dossier('programme', (d) => (d.creatinine.valeur = 500)));
    expect(alerte(r, 'HYDRATATION_A_ADAPTER')!.regle).toMatch(/< 15$/);
  });
});

describe('Poids, volume, débit, cathéter, veines (§10.3, décision a après la partie 1)', () => {
  it('poids hors plage (une fois la plage configurée)', () => {
    const c = avec((x) => (x.patient.poidsValideKg.valeur = { min: 2, max: 250 }));
    expect(alerte(analyse(dossier('programme', (d) => (d.patient.poidsKg = 300)), c), 'POIDS_HORS_PLAGE')).toBeDefined();
    expect(alerte(analyse(dossier('programme'), c), 'PLAGE_POIDS_NON_CONFIGUREE')).toBeUndefined();
  });
  it('poids ou âge manquant : pas de dose, jamais bloquant en urgence', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.patient.poidsKg = null))), 'POIDS_MANQUANT')!.gravite).toBe('bloquant');
    expect(alerte(analyse(dossier('urgence', (d) => (d.patient.ageAns = null))), 'AGE_MANQUANT')!.gravite).toBe('attention');
  });
  it('produit inconnu', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.produitId = 'x'))), 'PRODUIT_INCONNU')).toBeDefined();
  });
  it('> 90 kg avec le produit à 350 : 52,9 mL > 50 mL, écart à valider', () => {
    const p = analyse(dossier('programme', (d) => {
      d.patient.poidsKg = 100;
      d.produitId = 'p350';
    }));
    // Décision après la partie 1 : sans blocage, le radiologue valide (après coup) si le volume est maintenu.
    expect(alerte(p, 'VOLUME_AU_DESSUS')).toMatchObject({ gravite: 'attention', radiologue: 'apres_coup', regle: '52,9 mL > 50 mL' });
    expect(p.exigences.validationManipulateurBloquee).toBe(false);
    const u = analyse(dossier('urgence', (d) => {
      d.patient.poidsKg = 100;
      d.produitId = 'p350';
    }));
    expect(alerte(u, 'VOLUME_AU_DESSUS')!.radiologue).toBe('apres_coup');
  });
  it('volume sous la fourchette du protocole : information', () => {
    // Fourchette resserrée à 38-50 mL : 45 kg à 370 donne 35 mL, sous la fourchette.
    const c = avec((x) => (x.protocoleAvc.volumeMl.valeur = { min: 38, max: 50 }));
    expect(alerte(analyse(dossier('programme', (d) => (d.patient.poidsKg = 45)), c), 'VOLUME_EN_DESSOUS')!.regle).toBe('35 mL < 38 mL');
  });
  it('débit choisi supérieur au cathéter (table renseignée) et hors fourchette', () => {
    const c = avec((x) => (x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 6, '20G': 4 }));
    const r = analyse(dossier('programme', (d) => {
      d.calibre = '20G';
      d.choix = { volumeMl: 40, debitMlS: 7 };
    }), c);
    expect(alerte(r, 'DEBIT_SUPERIEUR_CATHETER')!.regle).toBe('7 mL/s > 4 mL/s (20G)');
    expect(alerte(r, 'DEBIT_HORS_FOURCHETTE')).toBeDefined();
    expect(alerte(r, 'CAPACITE_CATHETER_INCONNUE')).toBeUndefined();
  });
  it('veines fragiles : consigne seule tant qu’aucun débit n’est configuré (Q26)', () => {
    const r = analyse(dossier('programme', (d) => (d.veinesFragiles = true)));
    expect(alerte(r, 'VEINES_FRAGILES')!.message).toContain('Envisager un débit réduit');
  });
});

describe('Pédiatrie (§7.3, Q12, Q17, décision n° 2)', () => {
  const enfant = (poidsKg: number, c = config) =>
    analyse(dossier('programme', (d) => {
      d.patient.ageAns = 10;
      d.patient.poidsKg = poidsKg;
      d.patient.tailleCm = 140;
      d.creatinine.valeur = 50;
    }), c);
  it('45 kg : plafond appliqué, protocole pédiatrique signalé', () => {
    const r = enfant(45);
    expect(alerte(r, 'PLAFOND_PEDIATRIQUE_APPLIQUE')).toBeDefined();
    expect(alerte(r, 'PROTOCOLE_PEDIATRIQUE')).toBeDefined();
  });
  it('plafond non configuré : attention', () => {
    const c = avec((x) => {
      x.dose.plafondPediatriqueGI.valeur = null;
      x.dose.plafondPediatriqueGI.statut = 'a_valider';
    });
    expect(alerte(enfant(45, c), 'PLAFOND_PEDIATRIQUE_NON_CONFIGURE')!.gravite).toBe('attention');
  });
  it('dose pédiatrique non configurée : pas de dose', () => {
    const c = avec((x) => {
      x.dose.pediatrieMgIParKg.valeur = null;
      x.dose.pediatrieMgIParKg.statut = 'a_valider';
    });
    expect(alerte(enfant(20, c), 'DOSE_PEDIATRIQUE_NON_CONFIGUREE')).toBeDefined();
  });
  it('dose configurée hors de 1–2 mL/kg : information', () => {
    expect(alerte(enfant(20, avec((x) => (x.dose.pediatrieMgIParKg.valeur = 800))), 'DOSE_PEDIATRIQUE_HORS_FOURCHETTE')!.gravite).toBe('info');
  });
});

describe('Écarts (Q22, partie 2 point b)', () => {
  it('choisir exactement le volume proposé : pas d’écart', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.choix = { volumeMl: 40, debitMlS: 5 }))), 'ECART_CHOIX')).toBeUndefined();
  });
  it('45 mL au lieu de 40 : +12,5 %, radiologue avant (programmé) ou après coup (urgence)', () => {
    const choix = (mode: Mode) => analyse(dossier(mode, (d) => (d.choix = { volumeMl: 45, debitMlS: 5 })));
    expect(alerte(choix('programme'), 'ECART_CHOIX')).toMatchObject({ radiologue: 'avant_injection', regle: '45 mL au lieu de 40 mL (+12,5 %, tolérance 0 %)' });
    expect(alerte(choix('urgence'), 'ECART_CHOIX')!.radiologue).toBe('apres_coup');
  });
  it('injecté différent du prévu (injection interrompue) : toujours après coup', () => {
    const r = analyse(dossier('programme', (d) => (d.injecte = { volumeMl: 30 })));
    expect(alerte(r, 'ECART_INJECTION')).toMatchObject({ radiologue: 'apres_coup', regle: '30 mL injectés (-25 %)' });
  });
  it('injecté = choisi : pas d’écart d’injection', () => {
    const r = analyse(dossier('programme', (d) => {
      d.choix = { volumeMl: 45, debitMlS: 5 };
      d.injecte = { volumeMl: 45 };
    }));
    expect(alerte(r, 'ECART_INJECTION')).toBeUndefined();
  });
});

describe('Invariants de sécurité', () => {
  // Toutes les combinaisons d'antécédents (oui / non / non renseigné) sur un échantillon déterministe,
  // croisées avec des données manquantes : en urgence, rien n'est jamais bloquant ni requis avant l'injection.
  const valeurs = [true, false, null];
  const cles = ['reactionContraste', 'grossessePossible', 'thyroide', 'metformine', 'pathologieRenaleHtaDiabete', 'dialyse'] as const;
  const variantes: ((d: DossierExamen) => void)[] = [
    () => {},
    (d) => (d.voie = 'arterielle_premier_passage'),
    (d) => (d.creatinine.dateDosage = '2025-01-01'),
    (d) => (d.creatinine.dateDosage = null),
    (d) => (d.patient.poidsKg = Number.NaN),
    (d) => (d.patient.ageAns = Number.POSITIVE_INFINITY),
    (d) => (d.injecte = { volumeMl: 200 }),
    (d) => (d.sitePonction = 'main_poignet'),
    insuffisant,
    (d) => (d.creatinine.valeur = null),
    (d) => (d.patient.poidsKg = null),
    (d) => (d.patient.ageAns = 5),
    (d) => (d.choix = { volumeMl: 60, debitMlS: 7 }),
    (d) => (d.dernierContraste = '2026-11-11T08:00:00Z'),
  ];
  const dossiers: DossierExamen[] = [];
  for (let i = 0; i < valeurs.length ** cles.length; i++) {
    for (const [k, variante] of variantes.entries()) {
      if ((i + k) % 5 !== 0) continue; // échantillon
      dossiers.push(dossier('urgence', (d) => {
        cles.forEach((cle, j) => (d.antecedents[cle] = valeurs[Math.floor(i / valeurs.length ** j) % valeurs.length]));
        variante(d);
      }));
    }
  }

  const configs = [
    config,
    avec((x) => {
      x.renal.seuilInclus.valeur = true;
      x.catheter.debitMaxMlSParCalibre.valeur = { '18G': 4, '20G': 3 };
      x.catheter.debitMaxVeinesFragilesMlS.valeur = 3;
      x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 };
      x.patient.poidsValideKg.valeur = { min: 2, max: 250 };
      x.dose.plafondPediatriqueGI.valeur = null;
      x.dose.plafondPediatriqueGI.statut = 'a_valider';
    }),
  ];
  it(`urgence (${dossiers.length} dossiers × ${configs.length} configurations) : jamais « bloquant », jamais d'avis avant l'injection`, () => {
    for (const c of configs) {
      for (const d of dossiers) {
        const r = analyse(d, c);
        expect(r.alertes.filter((x) => x.gravite === 'bloquant')).toEqual([]);
        expect(r.exigences.radiologueAvantInjection).toBe(false);
        expect(r.exigences.validationManipulateurBloquee).toBe(false);
      }
    }
  });

  it('seule la grossesse interdit la clôture sans avis', () => {
    for (const d of dossiers) {
      const r = analyse(d);
      for (const x of r.alertes.filter((y) => y.clotureSansAvisInterdite)) expect(x.code).toBe('GROSSESSE_POSSIBLE');
    }
  });

  it('chaque alerte cite sa règle et sa source', () => {
    for (const d of dossiers.slice(0, 200)) {
      for (const x of analyse(d).alertes) {
        expect(x.regle.length, x.code).toBeGreaterThan(3);
        expect(x.source, x.code).toMatch(/§|Q\d|Schwartz/);
      }
    }
  });

  it('anticoagulation : saisie mais sans aucune alerte (Q25)', () => {
    for (const mode of ['urgence', 'programme'] as Mode[]) {
      const sans = analyse(dossier(mode));
      const avecAnticoag = analyse(dossier(mode, (d) => (d.antecedents.anticoagulation = true)));
      expect(codes(avecAnticoag)).toEqual(codes(sans));
    }
  });

  it('la dose proposée reste une proposition : l’analyse ne modifie jamais le dossier', () => {
    const d = dossier('programme', insuffisant);
    const copie = structuredClone(d);
    analyse(d);
    expect(d).toEqual(copie);
  });
});

describe('Corrections après la vérification n° 2', () => {
  it('« maintenant » invalide : erreur explicite (et non un calcul faux)', () => {
    expect(() => analyser(dossier('urgence', (d) => (d.maintenant = 'xx')), config)).toThrow(/Date d'analyse invalide/);
  });

  it('dates sans heure = jours du calendrier local ; le dernier jour de validité compte encore', () => {
    const stable = (date: string) => alerte(analyse(dossier('programme', (d) => {
      d.maintenant = '2026-11-11T12:00:00';
      d.creatinine.dateDosage = date;
    })), 'CREATININE_PERIMEE');
    expect(stable('2026-08-11')).toBeUndefined(); // jour anniversaire des 3 mois : encore valide
    expect(stable('2026-08-10')).toBeDefined();
    const aigu = (date: string) => alerte(analyse(dossier('programme', (d) => {
      d.maintenant = '2026-11-11T12:00:00';
      d.creatinine.patientAigu = true;
      d.creatinine.dateDosage = date;
    })), 'CREATININE_PERIMEE');
    expect(aigu('2026-11-04')).toBeUndefined(); // 7e jour : encore valide
    expect(aigu('2026-11-03')).toBeDefined();
  });

  it('urgence AVC ou IRA : validité courte (7 jours), signalée comme déduction', () => {
    const r = analyse(dossier('urgence', (d) => (d.creatinine.dateDosage = '2026-10-20')));
    expect(alerte(r, 'CREATININE_PERIMEE')).toMatchObject({ gravite: 'info', regle: 'Plus de 7 jours (AVC aigu)' });
    expect(alerte(r, 'CREATININE_PERIMEE')!.source).toContain('déduction, à valider');
    const ira = analyse(dossier('programme', (d) => {
      d.creatinine.dateDosage = '2026-10-20';
      d.antecedents.insuffisanceRenaleAigue = true;
    }));
    expect(alerte(ira, 'CREATININE_PERIMEE')!.regle).toBe('Plus de 7 jours (insuffisance rénale aiguë)');
  });

  it('date du dosage absente ou illisible : codes distincts', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.dateDosage = null))), 'DATE_DOSAGE_ABSENTE')).toBeDefined();
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.dateDosage = 'abc'))), 'DATE_DOSAGE_INVALIDE')).toBeDefined();
    expect(alerte(analyse(dossier('programme', (d) => (d.creatinine.dateDosage = '2026-02-30'))), 'DATE_DOSAGE_INVALIDE')).toBeDefined();
  });

  it('dernière injection « aujourd’hui » sans heure : pire cas, délai insuffisant', () => {
    const r = analyse(dossier('programme', (d) => {
      d.maintenant = '2026-11-11T10:00:00';
      d.dernierContraste = '2026-11-11';
    }));
    expect(alerte(r, 'DELAI_INSUFFISANT')!.regle).toContain('heure non saisie');
    const hier = analyse(dossier('programme', (d) => {
      d.maintenant = '2026-11-11T10:00:00';
      d.dernierContraste = '2026-11-10';
    }));
    expect(alerte(hier, 'DELAI_INSUFFISANT')).toBeUndefined(); // au moins 10 h, eDFG normal
    expect(alerte(analyse(dossier('programme', (d) => (d.dernierContraste = 'hier'))), 'DATE_INJECTION_INVALIDE')).toBeDefined();
  });

  it('délai en voie artérielle de premier passage : seuil de 30 (§8.1), pas 45', () => {
    const r = analyse(dossier('programme', (d) => {
      d.voie = 'arterielle_premier_passage';
      d.creatinine.valeur = 150; // eDFG ≈ 43 : à risque (45) mais délai de 4 h (> 30)
      d.dernierContraste = new Date(Date.parse(MAINTENANT) - 24 * 3600e3).toISOString();
    }));
    expect(r.patientARisqueRenal).toBe(true);
    expect(alerte(r, 'DELAI_INSUFFISANT')).toBeUndefined();
  });

  it('voie artérielle de second passage : seuil 30', () => {
    const r = analyse(dossier('programme', (d) => {
      d.voie = 'arterielle_second_passage';
      d.creatinine.valeur = 150;
    }));
    expect(r.patientARisqueRenal).toBe(false);
  });

  it('créatinine invraisemblable non confirmée : jamais utilisée pour décider (metformine, risque)', () => {
    const c = avec((x) => (x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 }));
    const r = analyse(dossier('programme', (d) => {
      d.creatinine.valeur = 2.6; // 2,6 mg/dL saisi en µmol/L
      d.antecedents.metformine = true;
    }), c);
    expect(r.dfgFiable).toBe(false);
    expect(alerte(r, 'METFORMINE_POURSUIVRE')).toBeUndefined();
    expect(alerte(r, 'METFORMINE_DFG_INCONNU')).toBeDefined();
  });

  it('dialyse ou IRA sans dosage : dosage à proposer en nommant le facteur ; « non requis » seulement si tout est « non »', () => {
    const sans = (f: (d: DossierExamen) => void) => analyse(dossier('programme', (d) => {
      d.creatinine.valeur = null;
      f(d);
    }));
    expect(alerte(sans((d) => (d.antecedents.dialyse = true)), 'DOSAGE_A_PROPOSER')!.regle).toBe('Facteur(s) : dialyse');
    expect(alerte(sans((d) => (d.antecedents.insuffisanceRenaleAigue = true)), 'DOSAGE_A_PROPOSER')!.regle).toBe('Facteur(s) : insuffisance rénale aiguë');
    expect(alerte(sans((d) => (d.antecedents.dialyse = null)), 'DOSAGE_A_PROPOSER')!.regle).toBe('Facteurs de risque rénaux non renseignés');
    expect(alerte(sans(() => {}), 'DOSAGE_NON_REQUIS')).toBeDefined();
  });

  it('âge manquant avec créatinine : fonction rénale non évaluée', () => {
    const r = analyse(dossier('urgence', (d) => (d.patient.ageAns = null)));
    expect(alerte(r, 'FONCTION_RENALE_NON_EVALUEE')!.regle).toBe('Âge manquant : formule indéterminée');
  });

  it('eDFG < 15 sans poids : hydratation à adapter quand même', () => {
    const r = analyse(dossier('urgence', (d) => {
      d.creatinine.valeur = 500;
      d.patient.poidsKg = null;
    }));
    expect(alerte(r, 'HYDRATATION_A_ADAPTER')).toBeDefined();
  });

  it('dose fixée sans proposition : radiologue (avant en programmé, après coup en urgence ou après injection)', () => {
    const sansPoids = (mode: Mode, f: (d: DossierExamen) => void) => analyse(dossier(mode, (d) => {
      d.patient.poidsKg = null;
      f(d);
    }));
    expect(alerte(sansPoids('programme', (d) => (d.choix = { volumeMl: 45, debitMlS: 5 })), 'ECART_SANS_PROPOSITION')!.radiologue).toBe('avant_injection');
    expect(alerte(sansPoids('urgence', (d) => (d.choix = { volumeMl: 45, debitMlS: 5 })), 'ECART_SANS_PROPOSITION')!.radiologue).toBe('apres_coup');
    expect(alerte(sansPoids('programme', (d) => (d.injecte = { volumeMl: 45 })), 'ECART_SANS_PROPOSITION')!.radiologue).toBe('apres_coup');
  });

  it('données manquantes bloquantes en programmé : visibles dans les exigences', () => {
    expect(analyse(dossier('programme', (d) => (d.patient.ageAns = null))).exigences.validationManipulateurBloquee).toBe(true);
  });

  it('« seuil inclus » : 30,0 à risque, et la règle affiche le bon comparateur', () => {
    const c = avec((x) => (x.renal.seuilInclus.valeur = true));
    const r = analyse(dossier('programme', (d) => {
      d.creatinine.valeur = 201.7; // 30,0
      d.antecedents.metformine = true;
    }), c);
    expect(alerte(r, 'RISQUE_RENAL')!.regle).toMatch(/^eDFG 30,0 ≤ 30/);
    const r2 = analyse(dossier('programme', (d) => {
      d.creatinine.valeur = 190; // > 30
      d.antecedents.metformine = true;
    }), c);
    expect(alerte(r2, 'METFORMINE_POURSUIVRE')!.regle).toMatch(/> 30$/);
  });

  it('débit choisi au-dessus du débit « veines fragiles » configuré', () => {
    const c = avec((x) => (x.catheter.debitMaxVeinesFragilesMlS.valeur = 3));
    const r = analyse(dossier('programme', (d) => {
      d.veinesFragiles = true;
      d.choix = { volumeMl: 40, debitMlS: 5 };
    }), c);
    expect(alerte(r, 'DEBIT_SUPERIEUR_VEINES_FRAGILES')!.regle).toBe('5 mL/s > 3 mL/s');
  });

  it('ponction à la main ou au poignet : risque d’extravasation (§8)', () => {
    expect(alerte(analyse(dossier('programme', (d) => (d.sitePonction = 'main_poignet'))), 'PONCTION_MAIN_POIGNET')).toBeDefined();
  });

  it('choix invalide (NaN) : signalé, sans calcul d’écart absurde', () => {
    const r = analyse(dossier('programme', (d) => (d.choix = { volumeMl: Number.NaN, debitMlS: 5 })));
    expect(alerte(r, 'CHOIX_INVALIDE')).toBeDefined();
    expect(r.alertes.some((x) => x.regle.includes('NaN'))).toBe(false);
  });
});

describe('Corrections après la contre-vérification n° 2', () => {
  const plage = avec((x) => (x.creatinine.plageVraisemblableMgDl.valeur = { min: 0.2, max: 15 }));
  it('N1 : urgence avec créatinine invraisemblable non confirmée → décision tracée après coup', () => {
    const r = analyse(dossier('urgence', (d) => (d.creatinine.valeur = 2.6)), plage);
    expect(alerte(r, 'FONCTION_RENALE_NON_EVALUEE')).toMatchObject({ radiologue: 'apres_coup', regle: 'Créatinine inhabituelle non confirmée : eDFG non utilisé' });
  });
  it('N2 : débit invalide → bloquant en programmé, et l’écart sur le volume reste détecté', () => {
    const r = analyse(dossier('programme', (d) => (d.choix = { volumeMl: 80, debitMlS: Number.NaN })));
    expect(alerte(r, 'CHOIX_INVALIDE')).toMatchObject({ gravite: 'bloquant', regle: 'Débit invalide' });
    expect(alerte(r, 'ECART_CHOIX')).toBeDefined();
    expect(r.exigences.validationManipulateurBloquee).toBe(true);
  });
  it('N3 : volume injecté invalide → signalé, jamais « NaN » dans un message', () => {
    for (const mode of ['urgence', 'programme'] as Mode[]) {
      for (const poids of [70, null]) {
        const r = analyse(dossier(mode, (d) => {
          d.patient.poidsKg = poids;
          d.choix = { volumeMl: Number.NaN, debitMlS: 5 };
          d.injecte = { volumeMl: Number.NaN };
        }));
        expect(alerte(r, 'VOLUME_INJECTE_INVALIDE')).toBeDefined();
        expect(r.alertes.some((x) => /NaN|Infinity/.test(x.regle + x.message))).toBe(false);
      }
    }
  });
  it('N4 : volume ramené à 50 mL : plus d’alerte « volume au-delà », seulement l’écart', () => {
    const r = analyse(dossier('programme', (d) => {
      d.patient.poidsKg = 100;
      d.produitId = 'p350';
      d.choix = { volumeMl: 50, debitMlS: 5 };
    }));
    expect(alerte(r, 'VOLUME_AU_DESSUS')).toBeUndefined();
    expect(alerte(r, 'ECART_CHOIX')).toBeDefined();
    const garde = analyse(dossier('programme', (d) => {
      d.patient.poidsKg = 100;
      d.produitId = 'p350';
      d.choix = { volumeMl: 55, debitMlS: 5 };
    }));
    expect(alerte(garde, 'VOLUME_AU_DESSUS')!.regle).toBe('55 mL > 50 mL');
  });
  it('N5 : sans proposition, choix puis injection → avis avant (programmé) ET après coup', () => {
    const r = analyse(dossier('programme', (d) => {
      d.patient.poidsKg = null;
      d.choix = { volumeMl: 40, debitMlS: 5 };
      d.injecte = { volumeMl: 40 };
    }));
    expect(r.alertes.filter((x) => x.code === 'ECART_SANS_PROPOSITION').map((x) => x.radiologue)).toEqual(['avant_injection', 'apres_coup']);
  });
});

afterAll(() => {
  // Chaque code d'alerte doit avoir été produit par au moins un test de ce fichier.
  const nonTestes = CODES_ALERTE.filter((c) => !vus.has(c));
  expect(nonTestes, `codes jamais testés : ${nonTestes.join(', ')}`).toEqual([]);
});
