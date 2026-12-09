import { useState } from 'react';
import { nouvelleVersion, versionSuivante } from '../config/config';
import { REGLES_CLINIQUES, ecrireRegle, lireRegle } from '../config/regles-cliniques';
import type { ConfigClinique, Fourchette, Statut } from '../config/types';
import { type Compte, auteurDe, peut } from '../traca/comptes';
import { dateLocale } from '../traca/exports';
import type { Depot } from '../traca/stockage';
import { Bandeau, Bouton } from './kit';

export function ReglesCliniques({ config, utilisateur, depot, surChangement }: {
  config: ConfigClinique; utilisateur: Compte; depot: Depot; surChangement: () => Promise<void>;
}) {
  const [brouillon, setBrouillon] = useState(() => structuredClone(config));
  const [info, setInfo] = useState<{ erreur: boolean; message: string } | null>(null);
  const modifiable = peut(utilisateur.role, 'modifier_config_clinique') || peut(utilisateur.role, 'modifier_config');
  const maj = (chemin: string, f: (p: ReturnType<typeof lireRegle>) => ReturnType<typeof lireRegle>) => setBrouillon((ancien) => {
    const copie = structuredClone(ancien);
    ecrireRegle(copie, chemin, f(lireRegle(copie, chemin)));
    return copie;
  });
  const nombre = (s: string) => s.trim() === '' ? null : Number(s);
  const enregistrer = async () => {
    try {
      const r = nouvelleVersion(config, brouillon, { auteur: utilisateur.nom, date: dateLocale(new Date()), commentaire: 'Modification des règles cliniques.' });
      if (!r.config) throw new Error(r.erreurs.join(' '));
      const versions = await depot.versions();
      while (versions.includes(r.config.meta.version)) r.config.meta.version = versionSuivante(r.config.meta.version);
      await depot.enregistrerConfig(r.config, auteurDe(utilisateur), new Date().toISOString(), config.meta.version);
      await surChangement();
      setInfo({ erreur: false, message: `Configuration ${r.config.meta.version} enregistrée.` });
    } catch (e) { setInfo({ erreur: true, message: (e as Error).message }); }
  };
  return <div className="flex flex-col gap-4">
    <h2 className="text-[22px] font-semibold">Valeurs des règles cliniques</h2>
    <Bandeau niveau="attention">Les valeurs modifiées s’appliquent aux nouveaux examens. Une valeur vide reste à valider ; les formules et les règles de décision ne sont pas modifiées.</Bandeau>
    {REGLES_CLINIQUES.map((r) => {
      const p = lireRegle(brouillon, r.chemin);
      const fourchette = typeof p.valeur === 'object' && p.valeur !== null ? p.valeur as Fourchette : null;
      return <fieldset key={r.chemin} className="rounded-champ border border-bordure p-4"><legend className="font-semibold">{r.libelle} ({p.unite})</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {r.genre === 'nombre' ? <label>Valeur<input type="number" step="any" className="block w-full rounded border border-bordure p-2" disabled={!modifiable} value={typeof p.valeur === 'number' ? p.valeur : ''} onChange={(e) => maj(r.chemin, (x) => ({ ...x, valeur: nombre(e.target.value), statut: 'a_valider' }))} /></label>
            : r.genre === 'table' ? Object.entries((p.valeur ?? {}) as Record<string, number | null>).map(([calibre, valeur]) => <label key={calibre}>{calibre}<input type="number" step="any" className="block w-full rounded border border-bordure p-2" disabled={!modifiable} value={valeur ?? ''} onChange={(e) => maj(r.chemin, (x) => ({ ...x, valeur: { ...(x.valeur as Record<string, number | null>), [calibre]: nombre(e.target.value) }, statut: 'a_valider' }))} /></label>)
            : (['min', 'max'] as const).map((borne) => <label key={borne}>{borne === 'min' ? 'Minimum' : 'Maximum'}<input type="number" step="any" className="block w-full rounded border border-bordure p-2" disabled={!modifiable} value={fourchette?.[borne] ?? ''} onChange={(e) => maj(r.chemin, (x) => ({ ...x, valeur: { min: fourchette?.min ?? 0, max: fourchette?.max ?? 0, [borne]: nombre(e.target.value) } as Fourchette, statut: 'a_valider' }))} /></label>)}
          <label>Statut<select className="block w-full rounded border border-bordure p-2" disabled={!modifiable} value={p.statut} onChange={(e) => maj(r.chemin, (x) => ({ ...x, statut: e.target.value as Statut }))}><option value="a_valider">À valider</option><option value="demo">Démo</option><option value="source">Source</option></select></label>
          <label>Source<input className="block w-full rounded border border-bordure p-2" disabled={!modifiable} value={p.origine} onChange={(e) => maj(r.chemin, (x) => ({ ...x, origine: e.target.value }))} /></label>
        </div>
        {modifiable && r.genre === 'fourchette' && <button type="button" className="mt-2 text-sm text-accent" onClick={() => maj(r.chemin, (x) => ({ ...x, valeur: null, statut: 'a_valider' }))}>Effacer la plage</button>}
      </fieldset>;
    })}
    {info && <Bandeau niveau={info.erreur ? 'bloquant' : 'valide'}>{info.message}</Bandeau>}
    {modifiable && <Bouton onClick={enregistrer}>Enregistrer une nouvelle version</Bouton>}
  </div>;
}
