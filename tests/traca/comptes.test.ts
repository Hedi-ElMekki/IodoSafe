// Comptes : empreinte du PIN, attente après échecs, droits par rôle (Q27).
import { describe, expect, it } from 'vitest';
import {
  type Compte, COMPTES_DEMO, ErreurDroit, type Role, empreinteDuPin, exigerDroit, nouveauCompte, peut, pinCorrect, verifierPin,
} from '../../src/traca/comptes';
import { REGLAGES_TECHNIQUES as T } from '../../src/traca/reglages-techniques';

const T0 = new Date('2026-11-11T10:00:00Z');
const plus = (s: number) => new Date(T0.getTime() + s * 1000);

describe('Empreinte du PIN', () => {
  it("ne stocke jamais le PIN et utilise un sel propre à chaque compte", async () => {
    const a = await empreinteDuPin('1234');
    const b = await empreinteDuPin('1234');
    expect(a.empreinte).not.toContain('1234');
    expect(a.sel).not.toBe(b.sel);
    expect(a.empreinte).not.toBe(b.empreinte);
    expect(a.iterations).toBe(T.iterationsPbkdf2);
  });

  it('reconnaît le bon PIN et refuse les autres', async () => {
    const e = await empreinteDuPin('482913');
    expect(await pinCorrect(e, '482913')).toBe(true);
    expect(await pinCorrect(e, '482914')).toBe(false);
    expect(await pinCorrect(e, '48291')).toBe(false);
    expect(await pinCorrect(e, '')).toBe(false);
  });

  it.each(['123', '1234567', '12a4', ' 1234', '12.4'])('refuse le PIN mal formé « %s »', async (pin) => {
    await expect(empreinteDuPin(pin)).rejects.toThrow('4 à 6 chiffres');
  });
});

describe('Attente après trop d’essais (sur ce compte seulement)', () => {
  async function compte(): Promise<Compte> {
    return nouveauCompte({ nom: 'Test', role: 'manipulateur', pin: '1357' }, T0.toISOString());
  }

  it(`impose une attente après ${T.essaisAvantAttente} échecs, même avec le bon PIN, puis la lève`, async () => {
    let c = await compte();
    for (let i = 1; i <= T.essaisAvantAttente; i++) {
      const r = await verifierPin(c, '0000', T0);
      expect(r.ok).toBe(false);
      c = r.compte;
    }
    expect(c.attenteJusqua).not.toBeNull();
    const pendant = await verifierPin(c, '1357', plus(T.attenteApresEchecsS - 1));
    expect(pendant.ok).toBe(false);
    expect(pendant.ok === false && pendant.raison).toBe('attente');
    const ensuite = await verifierPin(c, '1357', plus(T.attenteApresEchecsS));
    expect(ensuite.ok).toBe(true);
    expect(ensuite.compte.echecs).toBe(0);
    expect(ensuite.compte.attenteJusqua).toBeNull();
  });

  it('remet le compteur à zéro après un succès', async () => {
    let c = await compte();
    c = (await verifierPin(c, '0000', T0)).compte;
    expect(c.echecs).toBe(1);
    c = (await verifierPin(c, '1357', T0)).compte;
    expect(c.echecs).toBe(0);
  });

  it('refuse un compte désactivé', async () => {
    const c = { ...(await compte()), actif: false };
    const r = await verifierPin(c, '1357', T0);
    expect(r.ok === false && r.raison).toBe('inactif');
  });

  it('refuse un nom vide', async () => {
    await expect(nouveauCompte({ nom: '  ', role: 'radiologue', pin: '1234' }, T0.toISOString())).rejects.toThrow('nom');
  });
});

describe('Droits par rôle (Q27, §10.4)', () => {
  const cas: [Role, string, boolean][] = [
    ['manipulateur', 'valider_preparation', true],
    ['manipulateur', 'avis_radiologue', false],
    ['manipulateur', 'modifier_config', false],
    ['radiologue', 'avis_radiologue', true],
    ['radiologue', 'valider_preparation', true],
    ['radiologue', 'modifier_config', false],
    ['referent', 'modifier_config', true],
    ['referent', 'gerer_comptes', true],
    ['referent', 'avis_radiologue', false],
    ['referent', 'valider_preparation', false],
  ];
  it.each(cas)('%s → %s : %s', (role, action, attendu) => {
    expect(peut(role, action as never)).toBe(attendu);
  });

  it('seul le radiologue donne un avis, seul le référent modifie la configuration', () => {
    const roles: Role[] = ['manipulateur', 'radiologue', 'referent'];
    expect(roles.filter((r) => peut(r, 'avis_radiologue'))).toEqual(['radiologue']);
    expect(roles.filter((r) => peut(r, 'modifier_config'))).toEqual(['referent']);
    expect(() => exigerDroit({ id: 'x', nom: 'X', role: 'manipulateur' }, 'avis_radiologue')).toThrow(ErreurDroit);
  });

  it('fournit trois comptes de démonstration, un par rôle, avec des PIN valides', () => {
    expect(COMPTES_DEMO.map((c) => c.role).sort()).toEqual(['manipulateur', 'radiologue', 'referent']);
    for (const c of COMPTES_DEMO) expect(c.pin).toMatch(/^\d{4,6}$/);
  });
});
