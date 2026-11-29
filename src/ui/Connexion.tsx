// Connexion : choix du compte (à gauche) puis PIN (à droite) sur un seul écran (Q27).
// Sert aussi à l'avis du radiologue : PIN redemandé au moment de valider.
import { useEffect, useState } from 'react';
import { type Compte, LIBELLES_ROLE, type Role } from '../traca/comptes';
import type { Depot } from '../traca/stockage';
import { ClavierPin } from './ClavierPin';
import { Icone } from './kit';

export function ChoixCompteEtPin({ depot, motif, roleAttendu, titre, surSucces, surAnnuler, libelleValider }: {
  depot: Depot;
  motif: 'connexion' | 'avis';
  roleAttendu?: Role;
  titre: string;
  surSucces: (c: Compte) => void;
  surAnnuler?: () => void;
  libelleValider?: string;
}) {
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [choisi, setChoisi] = useState<Compte | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    depot.listerComptes().then((cs) => {
      const liste = roleAttendu ? cs.filter((c) => c.role === roleAttendu) : cs;
      setComptes(liste);
      if (liste.length === 1) setChoisi(liste[0]);
    });
  }, [depot, roleAttendu]);

  const verifier = async (pin: string) => {
    if (!choisi) return;
    setOccupe(true);
    try {
      const r = await depot.verifier(choisi.id, pin, new Date(), motif, roleAttendu);
      if (r.ok) surSucces(r.compte);
      else setErreur(r.message);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <section className="flex min-w-0 grow flex-col gap-4 rounded-carte bg-surface p-8 shadow-carte">
        <h1 className="text-[28px] font-bold leading-9">{titre}</h1>
        <p className="text-texte-secondaire">Choisissez votre compte, puis saisissez votre PIN.</p>
        <ul className="flex flex-col gap-2 pt-2">
          {comptes.map((c) => {
            const actif = choisi?.id === c.id;
            return (
              <li key={c.id}>
                <button type="button" aria-pressed={actif} onClick={() => { setChoisi(c); setErreur(null); }}
                  className={`flex min-h-[88px] w-full items-center gap-4 rounded-carte px-4 text-left ${actif ? 'border-2 border-accent bg-accent-subtle' : 'border border-bordure bg-surface hover:bg-page'}`}>
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${actif ? 'bg-accent text-white' : 'bg-accent-subtle text-accent'}`}>
                    <Icone nom="utilisateur" />
                  </span>
                  <span className="flex grow flex-col">
                    <span className="text-lg font-medium">{c.nom}</span>
                    <span className="text-[13px] font-medium text-texte-secondaire">{LIBELLES_ROLE[c.role]}{c.demo ? ' · démo' : ''}</span>
                  </span>
                  {actif && <Icone nom="coche" className="h-7 w-7 text-accent" />}
                </button>
              </li>
            );
          })}
          {comptes.length === 0 && <li className="text-texte-secondaire">Aucun compte disponible.</li>}
        </ul>
        {surAnnuler && (
          <button type="button" onClick={surAnnuler} className="mt-auto h-12 self-start font-semibold text-accent hover:text-accent-fonce">Annuler</button>
        )}
      </section>
      <section className="flex w-full shrink-0 flex-col rounded-carte bg-surface p-8 shadow-carte lg:w-[480px]">
        {choisi
          ? <ClavierPin key={choisi.id} titre={`PIN de ${choisi.nom}`} surValider={verifier} erreur={erreur} occupe={occupe} libelleValider={libelleValider} />
          : <p className="m-auto text-center text-texte-secondaire">Touchez d'abord votre compte.</p>}
      </section>
    </div>
  );
}
