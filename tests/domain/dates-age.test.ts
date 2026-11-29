import { describe, expect, it } from 'vitest';
import { ageEnAns } from '../../src/domain/age';
import { ajouterJours, ajouterMois, finDuJour, lireDate } from '../../src/domain/dates';

const jour = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe('Dates (jours du calendrier local)', () => {
  it('une date sans heure est un jour local, pas minuit UTC', () => {
    expect(jour(lireDate('2026-11-11')!)).toEqual([2026, 11, 11]);
    expect(lireDate('2026-11-11')!.getHours()).toBe(0);
  });
  it('dates impossibles ou illisibles : null', () => {
    for (const t of ['2026-02-30', '2026-13-01', 'abc', '', null]) expect(lireDate(t)).toBeNull();
  });
  it('fins de mois : 31 janvier + 1 mois = 28 février ; 30 novembre + 3 mois = 28 février ; 29 février 2028 + 12 mois', () => {
    expect(jour(ajouterMois(lireDate('2026-01-31')!, 1))).toEqual([2026, 2, 28]);
    expect(jour(ajouterMois(lireDate('2026-11-30')!, 3))).toEqual([2027, 2, 28]);
    expect(jour(ajouterMois(lireDate('2028-02-29')!, 12))).toEqual([2029, 2, 28]);
    expect(jour(ajouterMois(lireDate('2026-08-11')!, 3))).toEqual([2026, 11, 11]);
  });
  it('ajout de jours à travers un changement de mois et d’heure', () => {
    expect(jour(ajouterJours(lireDate('2026-10-28')!, 7))).toEqual([2026, 11, 4]);
    expect(jour(finDuJour(lireDate('2026-12-31T15:00:00')!))).toEqual([2027, 1, 1]);
  });
});

describe('Âge en années et mois (décision après la partie 2)', () => {
  it('8 mois = 0,667 an ; 1 an et 6 mois = 1,5 an ; rien saisi = null', () => {
    expect(ageEnAns(0, 8)).toBeCloseTo(8 / 12, 10);
    expect(ageEnAns(1, 6)).toBe(1.5);
    expect(ageEnAns(null, null)).toBeNull();
    expect(ageEnAns(45)).toBe(45);
  });
  it('mois invalides (négatifs, ≥ 12, non entiers) ou âge négatif : NaN, refusé ensuite', () => {
    for (const [a, m] of [[0, -1], [0, 12], [0, 1.5], [-2, 0]]) expect(ageEnAns(a, m)).toBeNaN();
  });
});
