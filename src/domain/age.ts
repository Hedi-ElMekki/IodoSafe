// Saisie de l'âge (décision après la partie 2) : années et mois sous 2 ans, converti en années.

const MOIS_PAR_AN = 12;

/**
 * Âge en années décimales à partir d'une saisie « ans + mois » (mois facultatifs).
 * Renvoie null si rien n'est saisi, NaN si la saisie est invalide (refusée ensuite par les calculs).
 */
export function ageEnAns(ans: number | null, mois: number | null = null): number | null {
  if (ans === null && mois === null) return null;
  const a = ans ?? 0;
  const m = mois ?? 0;
  if (!Number.isInteger(m) || m < 0 || m >= MOIS_PAR_AN || !Number.isFinite(a) || a < 0) return Number.NaN;
  return a + m / MOIS_PAR_AN;
}
