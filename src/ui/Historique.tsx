// Historique des examens de l'appareil : recherche, filtre par statut, exports CSV / sauvegarde JSON,
// restauration (référent) et rappel de sauvegarde. Un examen s'ouvre dans son parcours (clôture, fiche).
import { useCallback, useEffect, useState } from 'react';
import type { ConfigClinique } from '../config/types';
import { type Compte, auteurDe, peut } from '../traca/comptes';
import { type Examen, type StatutExamen, avisEnAttente } from '../traca/examen';
import { dateHeure, dateLocale, historiqueCsv, lireSauvegarde, rappelSauvegarde, sauvegardeJson } from '../traca/exports';
import type { Depot } from '../traca/stockage';
import { libelleMode } from './examen/dossier';
import { choisirFichier, telecharger } from './fichiers';
import { FiletSecurite } from './FiletSecurite';
import { Bandeau, Bouton, PastilleStatut, Retour } from './kit';

const maintenant = () => new Date().toISOString();
const FILTRES: { nom: string; statuts: StatutExamen[] | null }[] = [
  { nom: 'Tous', statuts: null },
  { nom: 'En cours', statuts: ['en_cours', 'prepare', 'injecte'] },
  { nom: 'Clôturés', statuts: ['cloture'] },
  { nom: 'Annulés', statuts: ['annule'] },
];

export function Historique({ depot, utilisateur, config, ouvrir }:
  { depot: Depot; utilisateur: Compte; config: ConfigClinique; ouvrir: (id: string) => void }) {
  const moi = auteurDe(utilisateur);
  const [examens, setExamens] = useState<Examen[]>([]);
  const [derniere, setDerniere] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState(0);
  const [info, setInfo] = useState<{ texte: string; erreur: boolean } | null>(null);

  const recharger = useCallback(async () => {
    setExamens((await depot.listerExamens()).sort((a, b) => b.creeLe.localeCompare(a.creeLe)));
    setDerniere(await depot.derniereSauvegarde());
  }, [depot]);
  useEffect(() => { recharger(); }, [recharger]);

  const agir = async (f: () => Promise<unknown>, ok: string) => {
    try {
      await f();
      setInfo({ texte: ok, erreur: false });
      await recharger();
    } catch (e) {
      setInfo({ texte: (e as Error).message, erreur: true });
    }
  };

  // Une donnée inattendue ne doit pas empêcher d'ouvrir l'historique (ni de sauvegarder).
  let rappel: ReturnType<typeof rappelSauvegarde>;
  try {
    rappel = rappelSauvegarde(examens, derniere, new Date(), config);
  } catch {
    rappel = { du: true, nonSauvegardes: examens.length, message: 'Date de dernière modification illisible : sauvegarder par précaution.' };
  }

  const exporterCsv = () => agir(async () => {
    const configs = new Map((await depot.toutesConfigs()).map((c) => [c.meta.version, c]));
    telecharger(`iodosafe-historique-${dateLocale(new Date())}.csv`, historiqueCsv(examens, configs), 'text/csv;charset=utf-8');
    await depot.noter(moi, maintenant(), 'export', `Historique CSV exporté (${examens.length} examen(s)).`);
  }, 'Historique CSV exporté.');

  const sauvegarder = () => agir(async () => {
    const quand = maintenant();
    telecharger(`iodosafe-sauvegarde-${dateLocale(new Date())}.json`, sauvegardeJson(examens, await depot.toutesConfigs(), moi, quand), 'application/json');
    await depot.marquerSauvegarde(moi, quand, examens.length);
  }, "Sauvegarde exportée. Ranger le fichier hors de l'appareil.");

  const restaurer = () => agir(async () => {
    const texte = await choisirFichier('application/json,.json');
    if (texte === null) return;
    const versions = new Set((await depot.toutesConfigs()).map((c) => c.meta.version));
    const { sauvegarde, erreurs, avertissements } = lireSauvegarde(texte, versions);
    if (!sauvegarde) throw new Error(erreurs.join(' '));
    if (avertissements.length > 0 && !window.confirm(`Restaurer malgré ces avertissements ?\n\n${avertissements.join('\n')}`)) return;
    const r = await depot.restaurer(sauvegarde, moi, maintenant(), avertissements);
    setInfo({ texte: `${r.examens} examen(s) restauré(s), ${r.ignores} déjà présent(s).`, erreur: false });
  }, 'Restauration terminée.');

  const statuts = FILTRES[filtre].statuts;
  const visibles = examens.filter((e) => (!statuts || statuts.includes(e.statut)) && e.numeroExamen.toLowerCase().includes(recherche.trim().toLowerCase()));

  return (
    <div className="flex min-h-0 grow flex-col gap-5">
      {rappel.du && (
        <Bandeau niveau="attention" titre="Sauvegarde à faire" role="alert" action={<Bouton onClick={sauvegarder} className="h-12">Sauvegarder maintenant</Bouton>}>
          {rappel.message} Les données ne sont que sur cet appareil.
        </Bandeau>
      )}
      <Retour info={info} />
      <section className="flex min-h-0 grow flex-col gap-4 rounded-carte bg-surface p-6 shadow-carte">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="grow text-[28px] font-bold leading-9">Historique</h1>
          <Bouton variante="secondaire" className="h-12" onClick={exporterCsv} disabled={examens.length === 0}>Exporter CSV</Bouton>
          <Bouton variante="secondaire" className="h-12" onClick={sauvegarder} disabled={examens.length === 0}>Sauvegarde JSON</Bouton>
          {peut(utilisateur.role, 'restaurer') && <Bouton variante="secondaire" className="h-12" onClick={restaurer}>Restaurer</Bouton>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="recherche" className="sr-only">Rechercher un numéro d'examen</label>
          <input id="recherche" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un numéro d'examen"
            className="h-[52px] min-w-[240px] grow rounded-champ border-[1.5px] border-bordure px-4 outline-none focus:border-2 focus:border-accent" />
          <div role="group" aria-label="Filtrer par statut" className="flex gap-1.5 rounded-full bg-page p-1">
            {FILTRES.map((f, i) => (
              <button key={f.nom} type="button" aria-pressed={i === filtre} onClick={() => setFiltre(i)}
                className={`h-11 rounded-full px-4 text-sm font-semibold ${i === filtre ? 'bg-accent text-white' : 'hover:bg-surface'}`}>{f.nom}</button>
            ))}
          </div>
        </div>
        <div className="min-h-0 grow overflow-auto">
          <table className="w-full border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-[13px] uppercase text-texte-secondaire">
                {['Numéro', 'Date', 'Mode', 'Statut', 'Injecté', 'Avis radiologue'].map((t) => <th key={t} className="px-3 py-2.5 font-semibold">{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {visibles.map((e) => (
                <FiletSecurite key={e.id}>
                  <tr className="h-[60px] cursor-pointer border-t border-bordure hover:bg-page" onClick={() => ouvrir(e.id)}>
                    <td className="px-3 py-2 font-semibold">
                      <button type="button" onClick={() => ouvrir(e.id)} className="text-accent-fonce hover:underline">{e.numeroExamen}</button>
                    </td>
                    <td className="px-3 py-2">{dateHeure(e.creeLe)}</td>
                    <td className="px-3 py-2">{libelleMode(e.mode, e.dossier.protocole?.id)}</td>
                    <td className="px-3 py-2"><PastilleStatut statut={e.statut} /></td>
                    <td className="px-3 py-2">{e.injection ? `${String(e.injection.volumeMl).replace('.', ',')} mL` : '—'}</td>
                    <td className="px-3 py-2 text-info">
                      {e.statut !== 'annule' && avisEnAttente(e).length > 0 ? <span className="font-semibold text-attention">En attente</span>
                        : e.avis.length ? `${e.avis[e.avis.length - 1].decision === 'accord' ? 'Accord' : 'Refus'} · ${dateHeure(e.avis[e.avis.length - 1].quand)}` : 'Non requis'}
                    </td>
                  </tr>
                </FiletSecurite>
              ))}
            </tbody>
          </table>
          {visibles.length === 0 && <p className="p-4 text-texte-secondaire">Aucun examen.</p>}
        </div>
      </section>
    </div>
  );
}
