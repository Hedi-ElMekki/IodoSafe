// Accueil : nouvel examen (numéro + type) et examens en cours à reprendre.
import { useEffect, useState } from 'react';
import type { ConfigClinique } from '../config/types';
import type { Mode } from '../domain/alertes';
import initiaux from '../config/protocoles-initiaux.json';
import type { ProtocoleExamen } from '../config/types';
import { type Compte, auteurDe, peut } from '../traca/comptes';
import { ActionRefusee, type Examen, creerExamen } from '../traca/examen';
import { dateHeure } from '../traca/exports';
import type { Depot } from '../traca/stockage';
import { dossierVide, libelleMode } from './examen/dossier';
import { Bandeau, Bouton, Champ, Icone, PastilleStatut, Retour, Tuile } from './kit';
import { ScanBouton } from './ScanBouton';

const EN_COURS: Examen['statut'][] = ['en_cours', 'prepare', 'injecte'];

export function Accueil({ depot, utilisateur, config, ouvrir, surHistorique }: {
  depot: Depot; utilisateur: Compte; config: ConfigClinique; ouvrir: (id: string) => void; surHistorique: () => void;
}) {
  const [numero, setNumero] = useState('');
  const [mode, setMode] = useState<Mode>('urgence');
  const [typeExamen, setTypeExamen] = useState('perfusion');
  const protocoles = config.protocolesExamens?.valeur ?? initiaux.protocoles as ProtocoleExamen[];
  const [enCours, setEnCours] = useState<Examen[]>([]);
  const [info, setInfo] = useState<{ texte: string; erreur: boolean } | null>(null);
  const peutSaisir = peut(utilisateur.role, 'saisir_examen');

  useEffect(() => {
    depot.listerExamens().then((es) =>
      setEnCours(es.filter((e) => EN_COURS.includes(e.statut)).sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))));
  }, [depot]);

  const commencer = async () => {
    try {
      const t = new Date().toISOString();
      const protocole = protocoles.find((p) => p.id === typeExamen);
      if (!protocole) throw new Error('Protocole introuvable.');
      const e = creerExamen({ id: crypto.randomUUID(), numeroExamen: numero, dossier: { ...dossierVide(mode), protocole: structuredClone(protocole) } }, auteurDe(utilisateur), t, config);
      await depot.sauverExamen(e);
      ouvrir(e.id);
    } catch (err) {
      setInfo({ texte: err instanceof ActionRefusee ? err.raisons.join(' ') : (err as Error).message, erreur: true });
    }
  };

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <section className="flex min-w-0 grow flex-col gap-6 rounded-carte bg-surface p-8 shadow-carte">
        <h1 className="text-[28px] font-bold leading-9">Nouvel examen</h1>
        {!peutSaisir ? (
          <Bandeau niveau="info">Le référent paramètre l'application mais ne réalise pas d'examen (Q27).</Bandeau>
        ) : (
          <form className="flex grow flex-col gap-6" onSubmit={(ev) => { ev.preventDefault(); if (numero.trim()) commencer(); }}>
            <div className="flex max-w-3xl flex-wrap items-start gap-4">
              <Champ libelle="Numéro d'examen" className="min-w-[240px] grow" value={numero} onChange={(e) => setNumero(e.target.value)}
                placeholder="Numéro sur l'étiquette" autoFocus aide="Numéro d'examen ou de dossier — jamais le nom du patient." />
              <div className="pt-7"><ScanBouton surLecture={setNumero} /></div>
            </div>
            <div className="flex max-w-3xl flex-col gap-2">
              <span className="text-sm font-semibold uppercase tracking-wide text-texte-secondaire">Mode de l'examen</span>
              <div className="flex flex-col gap-4 sm:flex-row">
                <Tuile actif={mode === 'urgence'} surClic={() => setMode('urgence')} icone="eclair" titre="Urgence"
                  description="Les alertes ne retardent pas l’injection ; certaines informations restent requises pour la clôture." />
                <Tuile actif={mode === 'programme'} surClic={() => setMode('programme')} icone="calendrier" titre="Programmé"
                  description="Une alerte bloquante attend l'avis du radiologue avant l'injection." />
              </div>
            </div>
            <label className="flex max-w-3xl flex-col gap-2 text-sm font-semibold uppercase tracking-wide text-texte-secondaire">Type d’examen
              <select className="min-h-12 rounded-champ border border-bordure bg-white px-3 normal-case text-texte" value={typeExamen} onChange={(e) => setTypeExamen(e.target.value)}>
                {protocoles.map((p) => <option key={p.id} value={p.id}>{p.nom} — protocole à valider</option>)}
              </select>
            </label>
            <Retour info={info} />
            <div className="grow" />
            <div className="flex max-w-3xl items-center gap-6">
              <Bouton grand type="submit" className="grow" disabled={!numero.trim()}>Commencer la saisie</Bouton>
              <span className="hidden text-[13px] text-texte-secondaire lg:inline">ou touche Entrée</span>
            </div>
          </form>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col gap-2 rounded-carte bg-surface p-6 shadow-carte lg:w-[420px]">
        <h2 className="text-[22px] font-semibold">Examens en cours</h2>
        <p className="mb-2 text-texte-secondaire">Reprendre un examen non clôturé.</p>
        <ul className="flex flex-col gap-2 overflow-y-auto">
          {enCours.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => ouvrir(e.id)}
                className="flex w-full items-center gap-4 rounded-champ border border-bordure p-4 text-left hover:bg-page">
                <span className="flex grow flex-col items-start gap-1.5">
                  <span className="text-lg font-medium">Examen {e.numeroExamen}</span>
                  <span className="text-[13px] font-medium text-texte-secondaire">{libelleMode(e.mode, e.dossier.protocole?.id)} · {dateHeure(e.creeLe)}</span>
                  <PastilleStatut statut={e.statut} />
                </span>
                <Icone nom="suivant" className="h-6 w-6 text-texte-secondaire" />
              </button>
            </li>
          ))}
          {enCours.length === 0 && <li className="text-texte-secondaire">Aucun examen en cours.</li>}
        </ul>
        <div className="grow" />
        <button type="button" onClick={surHistorique} className="flex h-14 items-center self-start text-lg font-semibold text-accent hover:text-accent-fonce">
          Voir l'historique
        </button>
      </aside>
    </div>
  );
}
