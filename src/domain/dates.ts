// Dates : validité de la créatinine (jours calendaires locaux) et délai depuis la dernière injection.
// Une date saisie sans heure (AAAA-MM-JJ) désigne un jour du calendrier local, pas minuit UTC.

const MS_PAR_HEURE = 60 * 60 * 1000;
const DATE_SEULE = /^\d{4}-\d{2}-\d{2}$/;

/** true si le texte est une date sans heure (AAAA-MM-JJ). */
export const estDateSeule = (texte: string) => DATE_SEULE.test(texte);

/** Lit une date ISO ; une date sans heure est lue à minuit heure locale. null si illisible. */
export function lireDate(texte: string | null): Date | null {
  if (!texte) return null;
  if (estDateSeule(texte)) {
    const [a, m, j] = texte.split('-').map(Number);
    const d = new Date(a, m - 1, j);
    return d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === j ? d : null;
  }
  const d = new Date(texte);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Jour calendaire local (à minuit) d'une date. */
export function jourLocal(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Ajoute n mois calendaires à un jour local ; le 31 janvier + 1 mois donne le dernier jour de février. */
export function ajouterMois(jour: Date, mois: number): Date {
  const cible = new Date(jour.getFullYear(), jour.getMonth() + mois, 1);
  const dernierJour = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate();
  return new Date(cible.getFullYear(), cible.getMonth(), Math.min(jour.getDate(), dernierJour));
}

/** Ajoute n jours calendaires à un jour local. */
export function ajouterJours(jour: Date, jours: number): Date {
  return new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + jours);
}

/** Lendemain à minuit local : borne la plus tardive possible d'une date saisie sans heure. */
export function finDuJour(jour: Date): Date {
  return ajouterJours(jourLocal(jour), 1);
}

/** Heures écoulées entre deux dates (négatif si « depuis » est dans le futur). */
export function heuresEntre(depuis: Date, jusqua: Date): number {
  return (jusqua.getTime() - depuis.getTime()) / MS_PAR_HEURE;
}
