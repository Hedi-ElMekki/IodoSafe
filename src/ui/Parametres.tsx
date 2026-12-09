// Paramètres (provisoire) : configuration active avec le statut de chaque valeur, export / import
// de la configuration (référent), journal de l'application et purge (référent), par rubrique.
// L'édition des valeurs une à une par le référent arrive en partie 6.
import { useCallback, useEffect, useState } from 'react';
import { controlerConfig, listerParametres } from '../config/config';
import type { ConfigClinique, Statut } from '../config/types';
import { type Compte, auteurDe, peut } from '../traca/comptes';
import { configJson, dateHeure, examensAPurger, preparerImportConfig } from '../traca/exports';
import type { Depot, EvenementApp } from '../traca/stockage';
import { choisirFichier, telecharger } from './fichiers';
import { Bandeau, Bouton } from './kit';
import { Protocoles } from './Protocoles';
import { ReglesCliniques } from './ReglesCliniques';

const BADGES: Record<Statut, { texte: string; classe: string }> = {
  source: { texte: 'Source', classe: 'bg-valide-subtle text-valide' },
  demo: { texte: 'Démo', classe: 'bg-accent-subtle text-accent-fonce' },
  a_valider: { texte: 'À valider', classe: 'bg-attention-subtle text-attention' },
};
const CONSERVATION = '_conservation';
const JOURNAL = '_journal';
const PROTOCOLES = '_protocoles';
const REGLES = '_regles';
const NOMS: Record<string, string> = {
  patient: 'Patient', produits: 'Produits', dose: 'Dose', protocoleAvc: 'Protocole AVC', catheter: 'Cathéter', egfr: 'eDFG',
  creatinine: 'Créatinine', renal: 'Fonction rénale', metformine: 'Metformine', delaiEntreInjections: 'Délais entre injections',
  application: 'Application', [CONSERVATION]: 'Conservation', [JOURNAL]: 'Journal',
  [PROTOCOLES]: 'Protocoles d’examen',
  [REGLES]: 'Règles cliniques',
};

function afficher(valeur: unknown): string {
  if (valeur === null) return '— vide —';
  if (typeof valeur === 'object' && 'min' in valeur && 'max' in valeur) {
    const f = valeur as { min: unknown; max: unknown };
    return `${String(f.min).replace('.', ',')} – ${String(f.max).replace('.', ',')}`;
  }
  if (typeof valeur === 'object') return JSON.stringify(valeur);
  return String(valeur);
}

export function Parametres({ depot, utilisateur, config, surChangement }: {
  depot: Depot; utilisateur: Compte; config: ConfigClinique; surChangement: () => Promise<void>;
}) {
  const moi = auteurDe(utilisateur);
  const referent = peut(utilisateur.role, 'modifier_config');
  const [info, setInfo] = useState<{ texte: string[]; erreur: boolean } | null>(null);
  const [aImporter, setAImporter] = useState<{ config: ConfigClinique; avertissements: string[] } | null>(null);
  const [journal, setJournal] = useState<EvenementApp[]>([]);
  const [nbPurgeables, setNbPurgeables] = useState<number | null>(null);

  const recharger = useCallback(async () => {
    if (!referent) return;
    setJournal((await depot.journalApp()).reverse());
    const p = examensAPurger(await depot.listerExamens(), new Date(), config);
    setNbPurgeables(p === null ? null : p.length);
  }, [depot, referent, config]);
  useEffect(() => { recharger(); }, [recharger]);

  const { erreurs, avertissements } = controlerConfig(config);
  const params = listerParametres(config);
  const sections = [...new Set(params.map((p) => p.chemin.split('.')[0]))].filter((s) => s !== 'protocolesExamens');

  const importer = async () => {
    const texte = await choisirFichier('application/json,.json');
    if (texte === null) return;
    const r = preparerImportConfig(texte, config, moi, new Date(), await depot.versions());
    if (!r.config) setInfo({ texte: r.erreurs, erreur: true });
    else setAImporter({ config: r.config, avertissements: r.avertissements });
  };
  const confirmerImport = async () => {
    try {
      await depot.enregistrerConfig(aImporter!.config, moi, new Date().toISOString());
      setInfo({ texte: [`Version ${aImporter!.config.meta.version} enregistrée et activée.`], erreur: false });
      setAImporter(null);
      await surChangement();
    } catch (e) {
      setInfo({ texte: [(e as Error).message], erreur: true });
    }
  };
  const purger = async () => {
    const p = examensAPurger(await depot.listerExamens(), new Date(), config);
    if (!p || p.length === 0 || !window.confirm(`Supprimer définitivement ${p.length} examen(s) ? Faire une sauvegarde avant.`)) return;
    try {
      await depot.purger(p.map((e) => e.id), moi, new Date().toISOString());
      setInfo({ texte: [`${p.length} examen(s) supprimé(s).`], erreur: false });
      await recharger();
    } catch (e) {
      setInfo({ texte: [(e as Error).message], erreur: true });
    }
  };

  const [rubrique, setRubrique] = useState<string>(sections.includes('protocoleAvc') ? 'protocoleAvc' : sections[0]);
  const nb = (st: Statut) => params.filter((p) => p.statut === st).length;
  const rubriques = [PROTOCOLES, REGLES, ...sections, ...(referent ? [CONSERVATION, JOURNAL] : [])];

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <nav aria-label="Rubriques" className="flex shrink-0 flex-col gap-1 overflow-y-auto rounded-carte bg-surface p-4 shadow-carte lg:w-[260px]">
        {rubriques.map((r) => {
          const n = params.filter((p) => p.chemin.split('.')[0] === r && p.statut === 'a_valider').length;
          const actif = r === rubrique;
          return (
            <button key={r} type="button" aria-current={actif ? 'page' : undefined} onClick={() => setRubrique(r)}
              className={`flex min-h-12 items-center justify-between gap-2 rounded-champ px-3 text-left text-[15px] font-semibold ${actif ? 'bg-accent text-white' : 'hover:bg-page'}`}>
              {NOMS[r] ?? r}
              {n > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-attention-subtle px-1.5 text-xs text-attention">{n}</span>}
            </button>
          );
        })}
      </nav>

      <section className="flex min-w-0 grow flex-col gap-5 overflow-y-auto rounded-carte bg-surface p-7 shadow-carte">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex grow flex-col">
            <h1 className="text-[28px] font-bold leading-9">Configuration {config.meta.version}</h1>
            <span className="text-sm text-texte-secondaire">du {config.meta.date} · {config.meta.auteur}</span>
          </div>
          {referent && <Bouton variante="secondaire" className="h-12" onClick={importer}>Importer</Bouton>}
          <Bouton variante="secondaire" className="h-12"
            onClick={() => telecharger(`iodosafe-config-${config.meta.version}.json`, configJson(config), 'application/json')}>
            Exporter
          </Bouton>
        </div>
        {config.meta.commentaire && <Bandeau niveau="bloquant">{config.meta.commentaire}</Bandeau>}
        <div className="flex flex-wrap gap-2.5">
          <span className="rounded-full bg-valide-subtle px-3.5 py-1.5 text-sm font-semibold text-valide">{nb('source')} tirées du document source</span>
          <span className="rounded-full bg-accent-subtle px-3.5 py-1.5 text-sm font-semibold text-accent-fonce">{nb('demo')} de démonstration</span>
          <span className="rounded-full bg-attention-subtle px-3.5 py-1.5 text-sm font-semibold text-attention">{nb('a_valider')} à valider</span>
          <span className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${erreurs.length ? 'bg-bloquant-subtle text-bloquant-texte' : 'bg-valide-subtle text-valide'}`}>
            {erreurs.length === 0 ? 'Configuration acceptée' : `${erreurs.length} erreur(s)`}
          </span>
        </div>

        {info && <Bandeau niveau={info.erreur ? 'bloquant' : 'valide'} role="status">{info.texte.join(' ')}</Bandeau>}

        {aImporter && (
          <Bandeau niveau="info" titre={`Nouvelle version ${aImporter.config.meta.version}`}
            action={<span className="flex gap-2"><Bouton className="h-12" onClick={confirmerImport}>Enregistrer et activer</Bouton><Bouton variante="secondaire" className="h-12" onClick={() => setAImporter(null)}>Annuler</Bouton></span>}>
            Signée {aImporter.config.meta.auteur}. Les examens déjà faits gardent leur version.
            {aImporter.avertissements.map((a) => <span key={a} className="block">⚠ {a}</span>)}
          </Bandeau>
        )}
        {avertissements.length > 0 && <Bandeau niveau="attention">{avertissements.join(' ')}</Bandeau>}

        {rubrique === CONSERVATION && (
          <div className="flex flex-col gap-3">
            <h2 className="text-[22px] font-semibold">Conservation des données (Q29)</h2>
            {nbPurgeables === null ? (
              <Bandeau niveau="info">Durée de conservation non fixée (à valider avec le DPO) : aucune suppression proposée.</Bandeau>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p>{nbPurgeables} examen(s) clôturé(s) ou annulé(s) au-delà de {config.application.conservationJours.valeur} jours.</p>
                <Bouton variante="danger" disabled={nbPurgeables === 0} onClick={purger}>Supprimer</Bouton>
              </div>
            )}
          </div>
        )}

        {rubrique === PROTOCOLES && <Protocoles key={config.meta.version} config={config} utilisateur={utilisateur} depot={depot} surChangement={surChangement} />}
        {rubrique === REGLES && <ReglesCliniques key={config.meta.version} config={config} utilisateur={utilisateur} depot={depot} surChangement={surChangement} />}

        {rubrique === JOURNAL && (
          <div className="flex flex-col gap-3">
            <h2 className="text-[22px] font-semibold">Journal de l'application</h2>
            <ol className="flex flex-col gap-1 text-sm">
              {journal.map((j) => (
                <li key={j.n} className="border-b border-bordure py-1.5">{dateHeure(j.quand)} — {j.par?.nom ?? 'Système'} — {j.action} : {j.detail}</li>
              ))}
            </ol>
          </div>
        )}

        {sections.includes(rubrique) && (
          <div className="flex flex-col">
            <h2 className="mb-1.5 text-[22px] font-semibold">{NOMS[rubrique] ?? rubrique}</h2>
            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] uppercase text-texte-secondaire">
                  <th className="py-2 pr-3 font-semibold">Paramètre</th><th className="px-3 py-2 font-semibold">Valeur</th><th className="px-3 py-2 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {params.filter((p) => p.chemin.split('.')[0] === rubrique).map((p) => (
                  <tr key={p.chemin} className="border-t border-bordure align-top">
                    <td className="py-3 pr-3"><code className="text-sm font-medium">{p.chemin.split('.').slice(1).join('.') || p.chemin}</code>
                      <span className="block text-[13px] text-texte-secondaire">{p.origine}</span></td>
                    <td className="break-words px-3 py-3 font-semibold">{afficher(p.valeur)} {p.vide ? '' : p.unite}</td>
                    <td className="px-3 py-3"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold ${BADGES[p.statut].classe}`}>{BADGES[p.statut].texte}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
