// Hydratation intraveineuse du patient à risque rénal (§8.1) : environ min à max mL/kg de NaCl 0,9 %
// ou de bicarbonate 1,4 %, avant, pendant et après ; à adapter si le DFG est sous le seuil configuré.

import type { ConfigClinique } from '../config/types';
import { sousLeSeuil } from './egfr';
import { estPositif } from './nombres';

export interface Hydratation {
  minMl: number;
  maxMl: number;
  /** DFG sous le seuil d'adaptation : volume à adapter (insuffisance cardiaque, surcharge…). */
  aAdapter: boolean;
}

export function hydratation(poidsKg: number, dfgAffiche: number | null, config: ConfigClinique): Hydratation | null {
  if (!estPositif(poidsKg)) return null;
  const f = config.renal.hydratationMlParKg.valeur!;
  return {
    minMl: poidsKg * f.min,
    maxMl: poidsKg * f.max,
    aAdapter: dfgAffiche !== null && sousLeSeuil(dfgAffiche, config.renal.seuilAdapterHydratation.valeur!, config),
  };
}
