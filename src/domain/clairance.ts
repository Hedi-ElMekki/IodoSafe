import coefficients from '../config/cockcroft-gault.json';
import type { Sexe } from './types';

/** Estimation indicative en µmol/L. Ne remplace jamais une créatinine dosée. */
export function creatinineDepuisCockcroft(e: { clairance: number | null; ageAns: number | null; poidsKg: number | null; sexe: Sexe | null; ageAdulteAns: number }): number | null {
  const { clairance, ageAns, poidsKg, sexe, ageAdulteAns } = e;
  if (clairance === null || !Number.isFinite(clairance) || clairance <= 0 || ageAns === null || !Number.isInteger(ageAns) || ageAns < ageAdulteAns || ageAns >= coefficients.ageLimiteAns || poidsKg === null || !Number.isFinite(poidsKg) || poidsKg <= 0 || sexe === null) return null;
  const resultat = (sexe === 'F' ? coefficients.coefficientFemme : coefficients.coefficientHomme) * poidsKg * (coefficients.ageLimiteAns - ageAns) / clairance;
  return Number.isFinite(resultat) && resultat > 0 ? resultat : null;
}
