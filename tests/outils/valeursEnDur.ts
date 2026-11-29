// Détecteur de valeurs cliniques codées en dur.
// Les nombres interdits sont tirés de la configuration elle-même : si une valeur de la configuration
// réapparaît dans le code, c'est qu'elle y a été recopiée au lieu d'être lue.
// Le code est lu avec l'analyseur de TypeScript : commentaires, chaînes et gabarits sont donc
// interprétés exactement comme par le compilateur (pas d'expressions régulières fragiles).

import ts from 'typescript';

/** Tous les nombres présents dans un objet (en valeur absolue), sauf 0 et 1 (trop courants). */
export function nombresDe(objet: unknown): number[] {
  const trouves = new Set<number>();
  const parcourir = (x: unknown) => {
    if (typeof x === 'number' && Number.isFinite(x)) {
      const v = Math.abs(x);
      if (v !== 0 && v !== 1) trouves.add(v);
    } else if (typeof x === 'object' && x !== null) {
      Object.values(x).forEach(parcourir);
    }
  };
  parcourir(objet);
  return [...trouves].sort((a, b) => a - b);
}

/** Ajoute les formes dérivées courantes : conversions mg ↔ g (× 1000, ÷ 1000). */
export function avecDerives(valeurs: number[]): number[] {
  const arrondi = (x: number) => Number(x.toPrecision(12));
  return [...new Set(valeurs.flatMap((v) => [v, arrondi(v * 1000), arrondi(v / 1000)]))];
}

export interface Infraction {
  ligne: number;
  texte: string;
  valeur: number;
}

/** Renvoie les littéraux numériques du code égaux à l'une des valeurs interdites. */
export function trouverValeursEnDur(code: string, interdits: number[], nomFichier = 'code.ts'): Infraction[] {
  const source = ts.createSourceFile(nomFichier, code, ts.ScriptTarget.Latest, true,
    nomFichier.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ensemble = new Set(interdits);
  const resultats: Infraction[] = [];
  const visiter = (noeud: ts.Node) => {
    let valeur: number | null = null;
    if (ts.isNumericLiteral(noeud)) valeur = Number(noeud.text);
    else if (ts.isBigIntLiteral(noeud)) valeur = Number(noeud.text.slice(0, -1));
    if (valeur !== null && ensemble.has(Math.abs(valeur))) {
      const { line } = source.getLineAndCharacterOfPosition(noeud.getStart());
      resultats.push({ ligne: line + 1, texte: code.split('\n')[line].trim(), valeur });
    }
    ts.forEachChild(noeud, visiter);
  };
  visiter(source);
  return resultats;
}
