// Aides de test : configuration par défaut modifiable.
import { CONFIG_PAR_DEFAUT } from '../src/config/config';
import type { ConfigClinique } from '../src/config/types';

export const config = CONFIG_PAR_DEFAUT;

/** Copie modifiable de la configuration par défaut, transformée par f. */
export function avec(f: (c: any) => void): ConfigClinique {
  const c = structuredClone(CONFIG_PAR_DEFAUT);
  f(c);
  return c;
}
