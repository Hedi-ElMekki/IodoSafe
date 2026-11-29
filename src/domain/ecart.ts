// Écart entre deux doses, mesuré en iode (choix phase 1, Q22) : avant l'injection (proposé → choisi)
// et après (choisi → réellement injecté). Au-delà de la tolérance, le radiologue valide.

import type { ConfigClinique } from '../config/types';
import { comparer, estPositif } from './nombres';

/** Écart relatif en % : (comparée − référence) ÷ référence × 100. */
export function ecartPct(referenceGI: number, compareeGI: number): number {
  return ((compareeGI - referenceGI) / referenceGI) * 100;
}

/** true si l'écart (en valeur absolue) dépasse la tolérance configurée ; avec 0 %, tout écart compte. */
export function depasseTolerance(referenceGI: number, compareeGI: number, config: ConfigClinique): boolean {
  // Valeur invalide ou référence nulle : l'écart ne peut pas être mesuré, il est traité comme un écart
  // (le radiologue valide) plutôt qu'ignoré.
  if (!estPositif(referenceGI) || !Number.isFinite(compareeGI) || compareeGI < 0) return true;
  if (comparer(referenceGI, compareeGI) === 0) return false;
  return comparer(Math.abs(ecartPct(referenceGI, compareeGI)), config.dose.toleranceEcartPct.valeur!) > 0;
}
