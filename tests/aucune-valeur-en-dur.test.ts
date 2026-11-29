import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONFIG_PAR_DEFAUT } from '../src/config/config';
import { avecDerives, nombresDe, trouverValeursEnDur } from './outils/valeursEnDur';

const valeurs = nombresDe(CONFIG_PAR_DEFAUT);
// Logique (.ts) : toutes les valeurs et leurs dérivés mg ↔ g sont interdits.
const interditsLogique = avecDerives(valeurs);
// Interface (.tsx) : les petits entiers (2 à 29) servent aussi à la mise en page ; on y interdit
// seulement les valeurs distinctives (décimales, ou entiers à partir de 30).
const interditsInterface = valeurs.filter((v) => !Number.isInteger(v) || v >= 30);

const racine = join(__dirname, '../src');
// Exceptions, contrôlées ci-dessous : les précisions d'affichage (nombre de décimales) et les réglages
// techniques de sécurité (PIN, session), qui ne sont pas des valeurs cliniques.
const EXEMPTE = join('domain', 'affichage.ts');
const TECHNIQUE = join('traca', 'reglages-techniques.ts');
const fichiers = (readdirSync(racine, { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts') && f !== EXEMPTE && f !== TECHNIQUE)
  .map((f) => join(racine, f));

describe('Détecteur de valeurs en dur', () => {
  it('connaît les valeurs cliniques de la configuration', () => {
    for (const v of [30, 45, 0.413, 88.4, 141, 142, 14.8, 12.95, 370, 48]) expect(valeurs).toContain(v);
  });

  it('repère une valeur recopiée, y compris sous une autre écriture', () => {
    const code = [
      'const u = "http://x"; const s = 30;', // une URL ne masque plus la suite de la ligne
      'const t = `${dfg < 45}`;', // valeur dans un gabarit
      'const a = 30.0, b = .413, c = 3e1;', // autres écritures du même nombre
      'const mg = 14800;', // dérivé de 14,8 gI
      'const k = -0.329;',
    ].join('\n');
    expect(trouverValeursEnDur(code, interditsLogique).map((r) => r.valeur)).toEqual([30, 45, 30, 0.413, 30, 14800, 0.329]);
  });

  it('ignore les commentaires, les chaînes et les nombres différents', () => {
    const code = '// seuil 30 (§8.1)\nconst f = "2009 et 30";\nconst x = 300 + 3.5 + v30;';
    expect(trouverValeursEnDur(code, interditsLogique)).toEqual([]);
  });

  it('parcourt tout src/, sous-dossiers et .tsx compris', () => {
    const noms = fichiers.map((f) => relative(racine, f));
    expect(noms).toContain('App.tsx');
    expect(noms).toContain('config/config.ts');
  });
});

describe('Exception : domain/affichage.ts', () => {
  it('ne contient que des nombres de décimales (entiers de 0 à 3)', async () => {
    const { DECIMALES } = await import('../src/domain/affichage');
    for (const d of Object.values(DECIMALES)) expect(Number.isInteger(d) && d >= 0 && d <= 3).toBe(true);
    const code = readFileSync(join(racine, EXEMPTE), 'utf8');
    expect(code.match(/export /g)).toHaveLength(1);
  });
});

describe('Exception : traca/reglages-techniques.ts', () => {
  it('ne contient que les réglages techniques attendus, sans clé clinique', async () => {
    const { REGLAGES_TECHNIQUES } = await import('../src/traca/reglages-techniques');
    expect(Object.keys(REGLAGES_TECHNIQUES).sort()).toEqual([
      'attenteApresEchecsS', 'bitsEmpreinte', 'essaisAvantAttente', 'inactiviteMaxMin', 'iterationsPbkdf2', 'octetsSel',
    ]);
    const code = readFileSync(join(racine, TECHNIQUE), 'utf8');
    expect(code.match(/export /g)).toHaveLength(1);
    expect(code).not.toMatch(/import /);
  });
});

describe('Aucune valeur clinique codée en dur dans src/', () => {
  it.each(fichiers.map((f) => [relative(racine, f), f]))('%s', (nom, chemin) => {
    const interdits = nom.endsWith('.tsx') ? interditsInterface : interditsLogique;
    const infractions = trouverValeursEnDur(readFileSync(chemin, 'utf8'), interdits, nom);
    expect(infractions, JSON.stringify(infractions, null, 2)).toEqual([]);
  });
});
