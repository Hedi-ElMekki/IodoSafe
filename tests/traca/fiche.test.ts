// Contenu de la fiche d'injection imprimable (Q28, §10.4, Q25, Q29, Q33).
import { describe, expect, it } from 'vitest';
import { cloturer, enregistrerAvis, enregistrerInjection, validerPreparation } from '../../src/traca/examen';
import { AVERTISSEMENT_PROTOTYPE, type Fiche, construireFiche } from '../../src/traca/fiche';
import { avec, config } from '../aides';
import { MANIP, RADIO, T0, apres, examenInjecte, nouvelExamen } from './aides-traca';

const ligne = (f: Fiche, rubrique: string, libelle: string) =>
  f.rubriques.find((r) => r.titre === rubrique)?.lignes.find((l) => l.libelle === libelle);

describe("Fiche d'injection", () => {
  const e = cloturer(examenInjecte('urgence', undefined, 45), MANIP, apres(4));
  const f = construireFiche(e, config, apres(5));

  it('reporte la clairance saisie sans afficher de créatinine estimée', () => {
    const examen = examenInjecte('urgence', (d) => { d.creatinine.clairanceCockcroft = 29; });
    const fiche = construireFiche(examen, config, apres(5));
    expect(ligne(fiche, 'Patient', 'Clairance de la créatinine saisie')?.valeur).toBe('29 mL/min');
    expect(JSON.stringify(fiche)).not.toMatch(/créatinine estimée/i);
  });

  it('porte l’avertissement « prototype, ne pas utiliser sur patient » (Q33)', () => {
    expect(f.avertissement).toBe(AVERTISSEMENT_PROTOTYPE);
    expect(f.avertissement).toMatch('NE PAS UTILISER SUR PATIENT');
  });

  it('imprime la version de la configuration et signale une configuration non validée (Q28)', () => {
    expect(f.configuration[0].valeur).toMatch('1.0.0');
    expect(f.configuration[1]).toMatchObject({ signale: true });
    expect(f.configuration[1].valeur).toMatch('NON VALIDÉE');
  });

  it('identifie l’examen par son numéro seulement, sans nom ni date de naissance (Q29)', () => {
    expect(f.numeroExamen).toBe(e.numeroExamen);
    const texte = JSON.stringify(f);
    expect(texte).not.toMatch(/naissance|nom du patient/i);
  });

  it('donne les doses proposée, choisie et injectée en mL et en gI, et l’écart (Q11, Q22)', () => {
    expect(ligne(f, 'Doses et injection', 'Dose proposée')).toMatchObject({ signale: true });
    expect(ligne(f, 'Doses et injection', 'Dose proposée')?.valeur).toMatch(/^40 mL = 14,8 gI \(adulte\) — valeur de démonstration/);
    expect(ligne(f, 'Doses et injection', 'Dose choisie')?.valeur).toMatch('40 mL = 14,8 gI à 5 mL/s');
    expect(ligne(f, 'Doses et injection', 'Dose injectée')?.valeur).toMatch('45 mL = 16,65 gI à 5 mL/s');
    expect(ligne(f, 'Doses et injection', 'Écart choisi → injecté (en iode)')).toMatchObject({ valeur: '+12,5 %', signale: true });
  });

  it('donne le produit, le lot et la péremption (§10.1, §10.4)', () => {
    expect(ligne(f, 'Produit', 'Lot')?.valeur).toBe('LOT-A1');
    expect(ligne(f, 'Produit', 'Péremption')?.valeur).toBe('2027-06-30');
  });

  it("reporte l'anticoagulation pour l'équipe de thrombolyse (Q25)", () => {
    expect(ligne(f, 'Antécédents et traitements', 'Anticoagulation')).toMatchObject({ valeur: 'Oui', signale: true });
  });

  it('liste les alertes avec leur règle, leur source et l’avis attendu ; l’avis manquant est « à faire »', () => {
    const ecart = f.alertes.find((a) => a.titre.startsWith('Écart'))!;
    expect(ecart.regle).toMatch('45 mL injectés');
    expect(ecart.source).toMatch('§10.4');
    expect(ecart).toMatchObject({ enAttente: true });
    expect(ecart.avis).toMatch('EN ATTENTE');
    expect(f.aFaire[0]).toMatch('Avis du radiologue en attente');
  });

  it("une fois l'avis donné, la fiche dit qui l'a donné et quand", () => {
    const avis = enregistrerAvis(e, { decision: 'accord', commentaire: 'Débit plus long, sans conséquence' }, RADIO, apres(30));
    const g = construireFiche(avis, config, apres(31));
    expect(g.alertes.find((a) => a.titre.startsWith('Écart'))!.avis).toMatch(`Accord — ${RADIO.nom} (Radiologue)`);
    expect(g.aFaire).toEqual([]);
    expect(g.rubriques.find((r) => r.titre === 'Validations')!.lignes.map((l) => l.valeur).join(' ')).toMatch('Débit plus long');
  });

  it('dit qui a saisi l’injection, et marque « provisoire » un examen non clôturé (§10.4)', () => {
    expect(ligne(f, 'Validations', 'Injection saisie')?.valeur).toMatch(MANIP.nom);
    expect(f.provisoire).toBe(false);
    expect(construireFiche(examenInjecte('urgence'), config, T0).provisoire).toBe(true);
  });

  it("date l'avis par rapport à l'heure DÉCLARÉE de l'injection (saisie après coup en urgence)", () => {
    const avant = enregistrerAvis(nouvelExamen('urgence', (d) => { d.antecedents.thyroide = true; }), { decision: 'accord', commentaire: '' }, RADIO, apres(20));
    const prep = validerPreparation(avant, null, MANIP, apres(21), config);
    const inj = enregistrerInjection(prep, { heure: apres(2), volumeMl: 40, debitMlS: 5, lot: 'L', peremption: null }, MANIP, apres(22), config);
    expect(inj.avis[0].moment).toBe('avant_injection');
    const libelles = construireFiche(inj, config, T0).rubriques.find((r) => r.titre === 'Validations')!.lignes.map((l) => l.libelle);
    expect(libelles).toContain('Avis radiologue (après coup)');
    // Le journal ne dit pas « avant injection » : l'avis a été saisi avant l'ENREGISTREMENT de l'injection (R5).
    expect(construireFiche(inj, config, T0).journal.map((j) => j.detail).join(' ')).not.toMatch('(avant injection)');
  });

  it('recopie le journal complet', () => {
    expect(f.journal.map((j) => j.detail)).toEqual(e.journal.map((j) => j.detail));
    expect(f.journal[0].qui).toMatch('(Manipulateur)');
  });

  it('signale un lot manquant et un produit périmé', () => {
    const p = examenInjecte('urgence');
    const sansLot = { ...p, injection: { ...p.injection!, lot: null, perime: true, peremption: '2026-11-01' } };
    const g = construireFiche(sansLot, config, T0);
    expect(g.aFaire.join(' ')).toMatch(/lot non renseigné.*périmé/i);
    expect(ligne(g, 'Produit', 'Péremption')?.valeur).toMatch('PÉRIMÉ');
  });

  it('écrit « sans objet » pour la grossesse chez un homme non interrogé (décision b de la partie 3)', () => {
    const h = nouvelExamen('urgence', (d) => { d.antecedents.grossessePossible = null; });
    expect(ligne(construireFiche(h, config, T0), 'Antécédents et traitements', 'Grossesse possible')?.valeur).toBe('Sans objet');
  });

  it("refuse d'imprimer avec une autre version de configuration que celle de l'examen", () => {
    expect(() => construireFiche(e, avec((c) => { c.meta.version = '2.0.0'; }), T0)).toThrow('1.0.0');
  });
});
