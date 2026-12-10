// Composants d'interface partagés (maquette validée : Montserrat, bleu #326BF1, cartes arrondies,
// boutons en pilule, alertes couleur + icône + mot). Cibles tactiles ≥ 48 px ; utilisables au clavier.
import { type ReactNode, useId } from 'react';
import type { Alerte, Gravite } from '../domain/alertes';
import { LIBELLES_STATUT, type StatutExamen } from '../traca/examen';

// ---------- Icônes (traits, 24 × 24) ----------

const TRACES = {
  bouclier: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z M9 12l2 2 4-4',
  utilisateur: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  sortie: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  retour: 'M15 18l-6-6 6-6',
  suivant: 'M9 18l6-6-6-6',
  scanner: 'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2 M8 7v10 M12 7v10 M17 7v10',
  eclair: 'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z',
  calendrier: 'M8 2v4 M16 2v4 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 10h18',
  coche: 'M20 6L9 17l-5-5',
  croix: 'M18 6L6 18 M6 6l12 12',
  triangle: 'M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3 M12 9v4 M12 17h.01',
  cercleAlerte: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 8v4 M12 16h.01',
  info: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 16v-4 M12 8h.01',
  horloge: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 6v6l4 2',
  imprimante: 'M6 9V2h12v7 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z',
  plus: 'M5 12h14 M12 5v14',
  effacer: 'M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z M12 9l6 6 M18 9l-6 6',
  horsLigne: 'M12 20h.01 M8.5 16.43a5 5 0 0 1 7 0 M5 12.86a10 10 0 0 1 5.17-2.69 M19 12.86a10 10 0 0 0-2-1.52 M2 8.82a15 15 0 0 1 4.18-2.64 M22 8.82a15 15 0 0 0-11.29-3.76 M2 2l20 20',
} as const;
export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, className = 'h-6 w-6', label }: { nom: NomIcone; className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={`shrink-0 ${className}`} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      <path d={TRACES[nom]} />
    </svg>
  );
}

// ---------- Boutons ----------

type Variante = 'principal' | 'secondaire' | 'danger' | 'lien';
const VARIANTES: Record<Variante, string> = {
  principal: 'bg-accent text-white hover:bg-accent-fonce',
  secondaire: 'border-[1.5px] border-bordure bg-surface text-texte hover:bg-page',
  danger: 'bg-bloquant text-white hover:bg-bloquant-texte',
  lien: 'text-accent hover:text-accent-fonce px-0',
};

export function Bouton({ variante = 'principal', grand = false, icone, children, className = '', ...props }:
  { variante?: Variante; grand?: boolean; icone?: NomIcone; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const taille = grand ? 'h-20 shrink-0 text-lg' : 'h-14 shrink-0 text-base';
  return (
    <button type="button" {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${taille} ${VARIANTES[variante]} ${className}`}>
      {icone && <Icone nom={icone} className={`h-5 w-5 ${variante === 'secondaire' ? 'text-accent' : ''}`} />}
      {children}
    </button>
  );
}

// ---------- Mise en page ----------

export function Carte({ children, className = '', titre, action }: { children: ReactNode; className?: string; titre?: string; action?: ReactNode }) {
  return (
    <section className={`rounded-carte bg-surface p-6 shadow-carte ${className}`}>
      {(titre || action) && (
        <div className="mb-4 flex items-center gap-3">
          {titre && <h2 className="grow text-[22px] font-semibold leading-[30px]">{titre}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export const Libelle = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) =>
  htmlFor
    ? <label htmlFor={htmlFor} className="text-sm font-semibold uppercase tracking-wide text-texte-secondaire">{children}</label>
    : <span className="text-sm font-semibold uppercase tracking-wide text-texte-secondaire">{children}</span>;

/** Champ texte avec libellé au-dessus et aide en dessous (formulaires NN/g). */
export function Champ({ libelle, aide, erreur, className = '', ...props }:
  { libelle: ReactNode; aide?: ReactNode; erreur?: string | null } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <Libelle htmlFor={id}>{libelle}</Libelle>
      <input id={id} {...props}
        className={`h-14 min-w-0 rounded-champ border-[1.5px] bg-surface px-4 text-lg font-medium text-texte outline-none focus:border-2 focus:border-accent ${erreur ? 'border-bloquant' : 'border-bordure'}`} />
      {erreur ? <span className="text-[13px] font-medium text-bloquant-texte">{erreur}</span>
        : aide ? <span className="text-[13px] font-medium leading-[18px] text-texte-secondaire">{aide}</span> : null}
    </div>
  );
}

/** Choix exclusif en pilules (Non / Oui, Femme / Homme…). `valeur` null = rien de choisi. */
export function Segmente<T extends string | boolean>({ options, valeur, surChoix, label, compact = false }:
  { options: { valeur: T; libelle: string }[]; valeur: T | null; surChoix: (v: T) => void; label: string; compact?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`flex shrink-0 gap-1 rounded-full bg-page p-1 ${compact ? 'h-12' : 'h-14'}`}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <button key={String(o.valeur)} type="button" aria-pressed={actif} onClick={() => surChoix(o.valeur)}
            className={`min-w-[72px] grow rounded-full px-4 font-semibold ${actif ? 'bg-accent text-white' : 'text-texte hover:bg-surface'}`}>
            {o.libelle}
          </button>
        );
      })}
    </div>
  );
}

/** Choix en pastilles qui se replient sur plusieurs lignes (produit, calibre…). */
export function Pastilles<T extends string>({ options, valeur, surChoix, label }:
  { options: { valeur: T; libelle: string }[]; valeur: T | null; surChoix: (v: T | null) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <button key={o.valeur} type="button" aria-pressed={actif} onClick={() => surChoix(actif ? null : o.valeur)}
            className={`h-14 rounded-full px-5 font-semibold ${actif ? 'border-2 border-accent bg-accent-subtle text-accent-fonce' : 'border-[1.5px] border-bordure bg-surface text-texte hover:bg-page'}`}>
            {o.libelle}
          </button>
        );
      })}
    </div>
  );
}

/** Grande tuile de choix (type d'examen, garder/modifier la dose). */
export function Tuile({ actif, titre, description, icone, surClic }:
  { actif: boolean; titre: string; description: string; icone?: NomIcone; surClic: () => void }) {
  return (
    <button type="button" aria-pressed={actif} onClick={surClic}
      className={`flex flex-1 items-start gap-4 rounded-carte p-6 text-left ${actif ? 'bg-accent text-white' : 'border-[1.5px] border-bordure bg-surface text-texte hover:bg-page'}`}>
      {icone && (
        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-accent ${actif ? 'bg-surface' : 'bg-accent-subtle'}`}>
          <Icone nom={icone} className="h-7 w-7" />
        </span>
      )}
      <span className="flex flex-col gap-1">
        <span className="text-[22px] font-semibold leading-[30px]">{titre}</span>
        <span className={actif ? '' : 'text-texte-secondaire'}>{description}</span>
      </span>
    </button>
  );
}

// ---------- Statuts et alertes ----------

const STATUTS: Record<StatutExamen, string> = {
  en_cours: 'bg-info-subtle text-info',
  prepare: 'bg-accent-subtle text-accent-fonce',
  injecte: 'bg-attention-subtle text-attention',
  cloture: 'bg-valide-subtle text-valide',
  annule: 'bg-bloquant-subtle text-bloquant-texte',
};

export const PastilleStatut = ({ statut }: { statut: StatutExamen }) => (
  <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${STATUTS[statut]}`}>
    <span className="h-2 w-2 rounded-full bg-current" />{LIBELLES_STATUT[statut]}
  </span>
);

export const GRAVITES: Record<Gravite | 'valide', { mot: string; icone: NomIcone; fond: string; texte: string }> = {
  bloquant: { mot: 'BLOQUANT', icone: 'cercleAlerte', fond: 'bg-bloquant-subtle', texte: 'text-bloquant-texte' },
  attention: { mot: 'ATTENTION', icone: 'triangle', fond: 'bg-attention-subtle', texte: 'text-attention' },
  info: { mot: 'INFO', icone: 'info', fond: 'bg-info-subtle', texte: 'text-info' },
  valide: { mot: 'VALIDÉ', icone: 'coche', fond: 'bg-valide-subtle', texte: 'text-valide' },
};

/** Message court : couleur + icône + mot (jamais la couleur seule). */
export function Bandeau({ niveau, titre, children, action, role }:
  { niveau: Gravite | 'valide'; titre?: string; children?: ReactNode; action?: ReactNode; role?: 'alert' | 'status' | 'note' }) {
  const g = GRAVITES[niveau];
  return (
    <div role={role} className={`flex items-start gap-3 rounded-champ px-4 py-3 ${g.fond}`}>
      <Icone nom={g.icone} className={`mt-0.5 h-5 w-5 ${g.texte}`} />
      <div className="flex grow flex-col gap-0.5">
        <span className={`text-[13px] font-semibold ${g.texte}`}>{g.mot}{titre ? ` — ${titre}` : ''}</span>
        {children && <span className="text-[15px] leading-[22px]">{children}</span>}
      </div>
      {action}
    </div>
  );
}

/** Alerte d'analyse : complète (titre, message, règle, source) ou compacte (titre seul). */
export function CarteAlerte({ alerte, compacte = false }: { alerte: Alerte; compacte?: boolean }) {
  const g = ['CREATININE_ESTIMEE_ELEVEE', 'CLAIRANCE_METFORMINE_PRECAUTION'].includes(alerte.code) ? { ...GRAVITES.bloquant, mot: 'ALERTE NON BLOQUANTE' } : GRAVITES[alerte.gravite];
  return (
    <div className={`flex gap-3 rounded-champ p-3 ${g.fond}`}>
      <Icone nom={g.icone} className={`mt-0.5 h-5 w-5 ${g.texte}`} />
      <div className="flex flex-col gap-0.5">
        <span className={`text-[13px] font-semibold ${g.texte}`}>{g.mot}</span>
        <span className="font-semibold">{alerte.titre}</span>
        {!compacte && <span className="text-sm">{alerte.message}</span>}
        {!compacte && <span className="text-[13px] font-medium text-info">Règle : {alerte.regle} · Source : {alerte.source}</span>}
      </div>
    </div>
  );
}

/** Fenêtre de confirmation (action risquée) : aucun bouton présélectionné. */
export function Dialogue({ titre, surtitre, niveau = 'bloquant', children, actions }:
  { titre: string; surtitre: string; niveau?: Gravite; children: ReactNode; actions: ReactNode }) {
  const g = GRAVITES[niveau];
  const id = useId();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(18,20,23,0.45)] p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby={id} className="flex w-full max-w-xl flex-col gap-5 rounded-carte bg-surface p-8 shadow-carte">
        <div className="flex items-center gap-4">
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${g.fond}`}><Icone nom={g.icone} className={`h-7 w-7 ${g.texte}`} /></span>
          <div className="flex flex-col">
            <span className={`text-[13px] font-semibold ${g.texte}`}>{surtitre}</span>
            <h2 id={id} className="text-[22px] font-semibold leading-[30px]">{titre}</h2>
          </div>
        </div>
        <div className="flex flex-col gap-3">{children}</div>
        <div className="flex flex-wrap gap-3 [&>*]:flex-1">{actions}</div>
      </div>
    </div>
  );
}

/** Message de retour après une action (réussite ou refus avec ses raisons). */
export const Retour = ({ info }: { info: { texte: string; erreur: boolean } | null }) =>
  info ? <Bandeau niveau={info.erreur ? 'bloquant' : 'valide'} role={info.erreur ? 'alert' : 'status'}>{info.texte}</Bandeau> : null;
