// Pavé de PIN tactile, utilisable aussi au clavier d'un ordinateur (chiffres, Retour arrière, Entrée).
// Sert à la connexion et à l'avis du radiologue (PIN redemandé, Q27).
import { useCallback, useEffect, useState } from 'react';
import { PIN_VALIDE } from '../traca/comptes';
import { Bandeau, Bouton, Icone } from './kit';

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
/** Le PIN compte au plus 6 chiffres (Q27). */
const LONGUEUR_MAX = 6;

export function ClavierPin({ titre, surValider, erreur, occupe, libelleValider = 'Se connecter' }: {
  titre: string;
  surValider: (pin: string) => void;
  erreur: string | null;
  occupe: boolean;
  libelleValider?: string;
}) {
  const [pin, setPin] = useState('');
  const appuyer = useCallback((t: string) => {
    if (t === '⌫') setPin((p) => p.slice(0, -1));
    else setPin((p) => (p.length < LONGUEUR_MAX ? p + t : p));
  }, []);
  const valider = useCallback(() => {
    if (!PIN_VALIDE.test(pin) || occupe) return;
    surValider(pin);
    setPin('');
  }, [pin, occupe, surValider]);

  // Ordinateur : on peut taper le PIN au clavier.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^\d$/.test(e.key)) appuyer(e.key);
      else if (e.key === 'Backspace') appuyer('⌫');
      else if (e.key === 'Enter') valider();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [appuyer, valider]);

  return (
    <div className="flex h-full w-full flex-col items-center gap-4">
      <p className="text-lg font-medium">{titre}</p>
      <div className="flex h-8 items-center justify-center gap-4" aria-live="polite" aria-label={`${pin.length} chiffre(s) saisi(s)`}>
        {pin.split('').map((_, i) => <span key={i} className="h-[18px] w-[18px] rounded-full bg-texte" />)}
        {pin.length === 0 && <span className="text-texte-secondaire">4 à 6 chiffres</span>}
      </div>
      {erreur && <div className="w-full"><Bandeau niveau="attention" role="alert">{erreur}</Bandeau></div>}
      <div className="grid grid-cols-3 gap-2">
        {TOUCHES.map((t, i) =>
          t ? (
            <button key={i} type="button" disabled={occupe} onClick={() => appuyer(t)} aria-label={t === '⌫' ? 'Effacer' : t}
              className={`flex h-20 w-28 items-center justify-center rounded-champ text-[28px] font-bold disabled:opacity-50 ${t === '⌫' ? 'text-texte-secondaire hover:bg-page' : 'bg-surface-subtle hover:bg-bordure'}`}>
              {t === '⌫' ? <Icone nom="effacer" className="h-7 w-7" /> : t}
            </button>
          ) : <span key={i} />,
        )}
      </div>
      <p className="hidden text-[13px] text-texte-secondaire lg:block">Vous pouvez aussi taper le PIN au clavier, puis Entrée.</p>
      <div className="grow" />
      <Bouton grand className="w-full" disabled={!PIN_VALIDE.test(pin) || occupe} onClick={valider}>
        {occupe ? 'Vérification…' : libelleValider}
      </Bouton>
    </div>
  );
}
