import { useState } from 'react';
import { nouvelleVersion, versionSuivante } from '../config/config';
import initiaux from '../config/protocoles-initiaux.json';
import type { ConfigClinique, ProtocoleExamen } from '../config/types';
import { type Compte, auteurDe, peut } from '../traca/comptes';
import { dateLocale } from '../traca/exports';
import type { Depot } from '../traca/stockage';
import { Bandeau, Bouton } from './kit';

export function Protocoles({ config, utilisateur, depot, surChangement }: {
  config: ConfigClinique; utilisateur: Compte; depot: Depot; surChangement: () => Promise<void>;
}) {
  const actif = config.protocolesExamens;
  const [protocoles, setProtocoles] = useState<ProtocoleExamen[]>(() => structuredClone(actif?.valeur ?? initiaux.protocoles as ProtocoleExamen[]));
  const [origine, setOrigine] = useState(actif?.origine ?? initiaux.origine);
  const [info, setInfo] = useState<{ erreur: boolean; message: string } | null>(null);
  const modifiable = peut(utilisateur.role, 'modifier_config_clinique') || peut(utilisateur.role, 'modifier_config');
  const modifier = (index: number, champ: 'volumeMin' | 'volumeMax' | 'volumePoids' | 'concentration' | 'debitMin' | 'debitMax' | 'debitPropose', texte: string) => {
    const n = texte.trim() === '' ? null : Number(texte.replace(',', '.'));
    setProtocoles((ps) => ps.map((p, i) => {
      if (i !== index) return p;
      if (champ === 'volumePoids') return { ...p, volumeMlParKg: n };
      if (champ === 'concentration') return { ...p, concentrationMinMgIMl: n as number };
      if (champ === 'debitPropose') return { ...p, debitProposeMlS: n };
      const cle = champ.startsWith('volume') ? 'volumeMl' : 'debitMlS';
      const borne = champ.endsWith('Min') ? 'min' : 'max';
      const ancienne = p[cle];
      return { ...p, [cle]: { min: ancienne?.min ?? 0, max: ancienne?.max ?? 0, [borne]: n } };
    }));
  };
  const enregistrer = async () => {
    try {
      const modifiee = structuredClone(config);
      modifiee.protocolesExamens = { valeur: protocoles, unite: '', statut: 'a_valider', origine: origine.trim() };
      const r = nouvelleVersion(config, modifiee, { auteur: utilisateur.nom, date: dateLocale(new Date()), commentaire: 'Modification des protocoles d’examen.' });
      if (!r.config) throw new Error(r.erreurs.join(' '));
      const versions = await depot.versions();
      while (versions.includes(r.config.meta.version)) r.config.meta.version = versionSuivante(r.config.meta.version);
      await depot.enregistrerConfig(r.config, auteurDe(utilisateur), new Date().toISOString(), config.meta.version);
      await surChangement();
      setInfo({ erreur: false, message: `Configuration ${r.config.meta.version} enregistrée. Les anciens examens gardent leur configuration.` });
    } catch (e) { setInfo({ erreur: true, message: (e as Error).message }); }
  };
  return <div className="flex flex-col gap-4">
    <h2 className="text-[22px] font-semibold">Protocoles d’examen</h2>
    <Bandeau niveau="attention">Protocoles de démonstration à valider ; les modifications ne changent pas encore les calculs du parcours.</Bandeau>
    <label className="flex flex-col gap-1">Source des valeurs
      <input className="rounded border border-bordure p-2" value={origine} disabled={!modifiable} onChange={(e) => setOrigine(e.target.value)} />
    </label>
    {protocoles.map((p, i) => {
      const champs: { cle: Parameters<typeof modifier>[1]; libelle: string; valeur: number | null }[] = [
        ...(p.volumeMl ? [{ cle: 'volumeMin' as const, libelle: 'Volume min. (mL)', valeur: p.volumeMl.min }, { cle: 'volumeMax' as const, libelle: 'Volume max. (mL)', valeur: p.volumeMl.max }] : [{ cle: 'volumePoids' as const, libelle: 'Volume (mL/kg)', valeur: p.volumeMlParKg }]),
        { cle: 'concentration', libelle: 'Concentration minimale (mgI/mL)', valeur: p.concentrationMinMgIMl },
        { cle: 'debitMin', libelle: 'Débit min. (mL/s)', valeur: p.debitMlS?.min ?? null },
        { cle: 'debitMax', libelle: 'Débit max. (mL/s)', valeur: p.debitMlS?.max ?? null },
        { cle: 'debitPropose', libelle: 'Débit proposé (mL/s)', valeur: p.debitProposeMlS },
      ];
      return <fieldset key={p.id} className="rounded-champ border border-bordure p-4"><legend className="font-semibold">{p.nom} — à valider</legend>
        {p.concentrationSupposee && <p>Concentration supposée, à valider.</p>}
        {!p.debitMlS && <p>Débit à définir par le service.</p>}
        <div className="grid gap-3 sm:grid-cols-2">{champs.map((c) => <label key={c.cle} className="flex flex-col gap-1 text-sm">{c.libelle}
          <input type="number" min="0" step="any" className="rounded border border-bordure p-2" value={c.valeur ?? ''} disabled={!modifiable} onChange={(e) => modifier(i, c.cle, e.target.value)} />
        </label>)}</div>
        {modifiable && p.debitMlS && <button type="button" className="mt-2 text-sm text-accent" onClick={() => setProtocoles((ps) => ps.map((x, j) => j === i ? { ...x, debitMlS: null, debitProposeMlS: null } : x))}>Effacer le débit du protocole</button>}
      </fieldset>;
    })}
    {info && <Bandeau niveau={info.erreur ? 'bloquant' : 'valide'}>{info.message}</Bandeau>}
    {modifiable && <Bouton onClick={enregistrer}>Enregistrer une nouvelle version</Bouton>}
  </div>;
}
