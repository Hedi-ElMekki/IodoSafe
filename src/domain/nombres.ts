// Outils numériques communs. Aucune valeur clinique ici.

/** Conversion d'unité : 1 g = 1000 mg (la dose se configure en gI, la concentration en mgI/mL). */
export const MG_PAR_G = 1000;

/**
 * Tolérance relative pour neutraliser les erreurs d'arrondi des nombres à virgule.
 * Exemple : 12,95 × 1000 ÷ 370 donne 34,999999999999996 au lieu de 35 en JavaScript.
 */
const EPSILON = 1e-9;

/** Nombre fini et strictement positif (poids, taille, créatinine, volume…). */
export const estPositif = (x: number | null | undefined): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x > 0;

/** Nombre fini et positif ou nul (âge). */
export const estPositifOuNul = (x: number | null | undefined): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;

/**
 * Compare a et b en ignorant les erreurs d'arrondi : -1 si a < b, 0 si égaux, 1 si a > b.
 * Les valeurs non finies sont refusées : elles doivent être écartées en amont (gardes d'entrée).
 */
export function comparer(a: number, b: number): -1 | 0 | 1 {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new RangeError(`Comparaison impossible : ${a} et ${b}.`);
  if (Math.abs(a - b) <= EPSILON * Math.max(1, Math.abs(a), Math.abs(b))) return 0;
  return a < b ? -1 : 1;
}

/** Position d'une valeur dans une fourchette, bornes incluses, sans erreur d'arrondi. */
export function position(valeur: number, f: { min: number; max: number }): 'en_dessous' | 'dans' | 'au_dessus' {
  if (comparer(valeur, f.min) < 0) return 'en_dessous';
  if (comparer(valeur, f.max) > 0) return 'au_dessus';
  return 'dans';
}

/**
 * Arrondi à n décimales, tel qu'affiché. Note : toFixed travaille sur la valeur binaire
 * (29,95 → 29,9) ; l'affichage et les comparaisons passant tous deux par ici, ils restent cohérents.
 */
export function arrondi(valeur: number, decimales: number): number {
  return Number(valeur.toFixed(decimales));
}

/**
 * Arrondi vers le bas à n décimales (sert à ne jamais dépasser un plafond à cause de l'arrondi).
 * Le pas (0,1 pour 1 décimale) est construit sans écrire de nombre en dur.
 */
export function arrondiInferieur(valeur: number, decimales: number): number {
  const pas = Number(`1e-${decimales}`);
  return arrondi(Math.floor(valeur / pas + EPSILON) * pas, decimales);
}

/** Affichage français (virgule), décimales inutiles retirées : 14,8 ; 12,95 ; 40. */
export function fr(valeur: number, decimales: number): string {
  return arrondi(valeur, decimales).toLocaleString('fr-FR', { maximumFractionDigits: decimales });
}

/** Affichage français à décimales fixes : un eDFG de 30 s'affiche « 30,0 » (choix phase 1, Q23). */
export function frFixe(valeur: number, decimales: number): string {
  return arrondi(valeur, decimales).toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}
