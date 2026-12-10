// Application : connexion par compte et PIN, déconnexion après inactivité, accueil (nouvel examen),
// parcours d'un examen, historique et paramètres. Écrans conformes à la maquette validée (partie 5).
import { useCallback, useEffect, useState } from 'react';
import { listerParametres } from './config/config';
import type { ConfigClinique } from './config/types';
import { type Compte, peut } from './traca/comptes';
import { REGLAGES_TECHNIQUES as T } from './traca/reglages-techniques';
import { Depot } from './traca/stockage';
import { Accueil } from './ui/Accueil';
import { ChoixCompteEtPin } from './ui/Connexion';
import { EnteteApp, Logo, type Onglet } from './ui/Entete';
import { ParcoursExamen } from './ui/examen/ParcoursExamen';
import { FiletSecurite } from './ui/FiletSecurite';
import { Historique } from './ui/Historique';
import { Bandeau, Icone } from './ui/kit';
import { Parametres } from './ui/Parametres';

const depot = new Depot();
const MS_PAR_MIN = 60_000;

export default function App() {
  const [config, setConfig] = useState<ConfigClinique | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [utilisateur, setUtilisateur] = useState<Compte | null>(null);
  const [onglet, setOnglet] = useState<Onglet>('accueil');
  const [examenOuvert, setExamenOuvert] = useState<string | null>(null);

  const chargerConfig = useCallback(async () => setConfig(await depot.configActive()), []);
  useEffect(() => {
    const maintenant = new Date().toISOString();
    depot.initialiser(maintenant).then(() => depot.activerSpecificationsFinales(maintenant)).then(() => depot.ajouterProtocolesInitiaux(maintenant)).then(chargerConfig).catch((e: Error) => setErreur(e.message));
  }, [chargerConfig]);

  // Appareil partagé : déconnexion après une période sans action.
  useEffect(() => {
    if (!utilisateur) return;
    let minuteur = window.setTimeout(() => setUtilisateur(null), T.inactiviteMaxMin * MS_PAR_MIN);
    const relancer = () => {
      window.clearTimeout(minuteur);
      minuteur = window.setTimeout(() => setUtilisateur(null), T.inactiviteMaxMin * MS_PAR_MIN);
    };
    const evenements = ['pointerdown', 'keydown'] as const;
    evenements.forEach((e) => window.addEventListener(e, relancer));
    return () => {
      window.clearTimeout(minuteur);
      evenements.forEach((e) => window.removeEventListener(e, relancer));
    };
  }, [utilisateur]);

  const connecter = (c: Compte) => {
    setUtilisateur(c);
    setExamenOuvert(null);
    setOnglet(peut(c.role, 'saisir_examen') ? 'accueil' : 'parametres');
  };
  const deconnecter = () => {
    if (utilisateur) depot.noter({ id: utilisateur.id, nom: utilisateur.nom, role: utilisateur.role }, new Date().toISOString(), 'connexion', 'Déconnexion.');
    setUtilisateur(null);
    setExamenOuvert(null);
  };

  // Configuration non entièrement tirée du document source : signalée sur chaque écran d'examen.
  const configDemo = config ? listerParametres(config).some((p) => p.statut !== 'source') : false;
  const onglets: Onglet[] = utilisateur && peut(utilisateur.role, 'saisir_examen') ? ['accueil', 'historique', 'parametres'] : ['historique', 'parametres'];

  return (
    <div className="flex min-h-screen flex-col bg-page text-texte lg:h-screen print:h-auto print:bg-white">
      <main className="mx-auto flex w-full max-w-[1600px] grow flex-col gap-6 p-6 lg:min-h-0 lg:p-8 print:max-w-none print:p-0">
        {erreur && <Bandeau niveau="bloquant" role="alert">{erreur}</Bandeau>}
        {!erreur && !config && <p>Chargement…</p>}

        {config && !utilisateur && (
          <>
            <header className="flex items-center gap-4">
              <Logo />
              <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-bordure bg-surface px-4 py-2.5 text-[13px] font-medium text-texte-secondaire">
                <Icone nom="horsLigne" className="h-[18px] w-[18px]" />Données sur cet appareil
              </span>
            </header>
            <ChoixCompteEtPin depot={depot} motif="connexion" titre="Qui utilise IodoSafe ?" surSucces={connecter} />
          </>
        )}

        {config && utilisateur && examenOuvert && (
          <FiletSecurite key={examenOuvert} retour={() => setExamenOuvert(null)}>
            <ParcoursExamen depot={depot} utilisateur={utilisateur} id={examenOuvert} configDemo={configDemo} quitter={() => setExamenOuvert(null)} />
          </FiletSecurite>
        )}

        {config && utilisateur && !examenOuvert && (
          <>
            <EnteteApp onglet={onglet} surOnglet={setOnglet} onglets={onglets} utilisateur={utilisateur} surDeconnexion={deconnecter} />
            <FiletSecurite key={onglet}>
              {onglet === 'accueil' && <Accueil depot={depot} utilisateur={utilisateur} config={config} ouvrir={setExamenOuvert} surHistorique={() => setOnglet('historique')} />}
              {onglet === 'historique' && <Historique depot={depot} utilisateur={utilisateur} config={config} ouvrir={setExamenOuvert} />}
              {onglet === 'parametres' && <Parametres depot={depot} utilisateur={utilisateur} config={config} surChangement={chargerConfig} />}
            </FiletSecurite>
          </>
        )}
      </main>
    </div>
  );
}
