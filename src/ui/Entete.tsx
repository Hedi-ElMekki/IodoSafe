// En-têtes : pendant un examen (retour, numéro, étapes) ou dans l'application (menu, compte connecté).
import { type Compte, LIBELLES_ROLE } from '../traca/comptes';
import { Icone } from './kit';

export const ETAPES = ['Saisie', 'Vérification', 'Validation', 'Injection', 'Clôture'] as const;

export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white"><Icone nom="bouclier" className="h-7 w-7" /></span>
      <span className="text-[22px] font-semibold">IodoSafe</span>
    </span>
  );
}

export function EnteteExamen({ titre, sousTitre, etape, retour, configDemo }:
  { titre: string; sousTitre: string; etape: number; retour: () => void; configDemo: boolean }) {
  return (
    <header className="flex flex-wrap items-center gap-4 print:hidden">
      <button type="button" onClick={retour} aria-label="Retour"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[1.5px] border-bordure bg-surface hover:bg-page">
        <Icone nom="retour" />
      </button>
      <div className="flex min-w-0 flex-col">
        <span className="text-[22px] font-semibold leading-[30px]">{titre}</span>
        <span className="text-[13px] font-medium text-texte-secondaire">{sousTitre}</span>
      </div>
      {configDemo && (
        <span role="note" title="Configuration non validée par le service : valeurs de démonstration ou à valider"
          className="inline-flex items-center gap-1.5 rounded-full bg-attention-subtle px-3 py-1.5 text-[13px] font-semibold text-attention">
          <Icone nom="triangle" className="h-4 w-4" />Config. démo
        </span>
      )}
      <ol aria-label="Étapes de l'examen" className="ml-auto flex flex-wrap items-center gap-1">
        {ETAPES.map((nom, i) => {
          const n = i + 1, courant = n === etape, fait = n < etape;
          return (
            <li key={nom} aria-current={courant ? 'step' : undefined}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-2.5 text-[13px] font-semibold ${courant ? 'bg-accent-subtle text-accent-fonce' : fait ? 'text-valide' : 'text-texte-secondaire'}`}>
              <span className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-xs ${courant ? 'bg-accent text-white' : fait ? 'bg-valide-subtle' : 'border border-bordure bg-surface'}`}>
                {fait ? '✓' : n}
              </span>
              {nom}
            </li>
          );
        })}
      </ol>
    </header>
  );
}

export type Onglet = 'accueil' | 'historique' | 'parametres';

export function EnteteApp({ onglet, surOnglet, utilisateur, surDeconnexion, onglets }:
  { onglet: Onglet; surOnglet: (o: Onglet) => void; utilisateur: Compte; surDeconnexion: () => void; onglets: Onglet[] }) {
  const noms: Record<Onglet, string> = { accueil: 'Accueil', historique: 'Historique', parametres: 'Paramètres' };
  return (
    <header className="flex flex-wrap items-center gap-4 print:hidden">
      <Logo />
      <nav aria-label="Navigation" className="ml-2 flex gap-1 rounded-full border border-bordure bg-surface p-1">
        {onglets.map((o) => (
          <button key={o} type="button" onClick={() => surOnglet(o)} aria-current={o === onglet ? 'page' : undefined}
            className={`h-12 rounded-full px-5 text-[15px] font-semibold ${o === onglet ? 'bg-accent text-white' : 'text-texte hover:bg-page'}`}>
            {noms[o]}
          </button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-subtle text-accent"><Icone nom="utilisateur" className="h-5 w-5" /></span>
        <span className="flex flex-col">
          <span className="font-medium">{utilisateur.nom}</span>
          <span className="text-[13px] font-medium text-texte-secondaire">{LIBELLES_ROLE[utilisateur.role]}{utilisateur.demo ? ' · démo' : ''}</span>
        </span>
      </div>
      <button type="button" onClick={surDeconnexion}
        className="inline-flex h-14 items-center gap-2 rounded-full border-[1.5px] border-bordure bg-surface px-5 font-semibold hover:bg-page">
        <Icone nom="sortie" className="h-5 w-5 text-accent" />Se déconnecter
      </button>
    </header>
  );
}
