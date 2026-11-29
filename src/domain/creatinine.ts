// Créatinine : conversion vers le mg/dL (unité des formules) et contrôle de vraisemblance.
// Choix phase 1 (Q19) : une seule unité, celle du laboratoire, fixée dans la configuration ;
// une valeur invraisemblable demande une confirmation, sans jamais bloquer.

import type { ConfigClinique, UniteCreatinine } from '../config/types';

export const LIBELLES_UNITE: Record<UniteCreatinine, string> = {
  umol_L: 'µmol/L',
  mg_L: 'mg/L',
  mg_dL: 'mg/dL',
};

/** Convertit une créatinine exprimée dans l'unité donnée en mg/dL. */
export function creatinineEnMgDl(valeur: number, unite: UniteCreatinine, config: ConfigClinique): number {
  switch (unite) {
    case 'umol_L':
      return valeur / config.creatinine.umolLParMgDl.valeur!;
    case 'mg_L':
      return valeur / config.creatinine.mgLParMgDl.valeur!;
    case 'mg_dL':
      return valeur;
  }
}

export type Vraisemblance = 'vraisemblable' | 'invraisemblable' | 'plage_non_configuree';

/**
 * Compare la créatinine (convertie en mg/dL) à la plage vraisemblable de la configuration.
 * Une valeur hors plage fait souvent penser à une erreur d'unité (ex. 12 saisi au lieu de 106 µmol/L).
 */
export function vraisemblanceCreatinine(valeurMgDl: number, config: ConfigClinique): Vraisemblance {
  const plage = config.creatinine.plageVraisemblableMgDl.valeur;
  if (plage === null) return 'plage_non_configuree';
  return valeurMgDl < plage.min || valeurMgDl > plage.max ? 'invraisemblable' : 'vraisemblable';
}
