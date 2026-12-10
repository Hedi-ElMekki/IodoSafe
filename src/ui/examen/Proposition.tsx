// Carte bleue « Volume proposé » (mise à jour en direct) et détail du calcul (« Pourquoi cette dose ? »).
import { useState } from 'react';
import type { Analyse } from '../../domain/alertes';
import { DECIMALES as D } from '../../domain/affichage';
import type { RaisonDoseNonCalculee } from '../../domain/dose';
import { fr } from '../../domain/nombres';

const RAISONS: Record<RaisonDoseNonCalculee, string> = {
  age_absent: "Saisir l'âge pour obtenir une proposition.",
  age_invalide: "Vérifier l'âge saisi.",
  poids_absent: 'Saisir le poids pour obtenir une proposition.',
  poids_invalide: 'Vérifier le poids saisi.',
  produit_inconnu: 'Choisir le produit.',
  protocole_incomplet: 'Protocole incomplet : volume à définir avec le radiologue.',
  dose_pediatrique_non_configuree: 'Protocole pédiatrique non validé : volume et débit à définir avec le radiologue.',
};

/** Lignes du calcul, de l'eDFG au rinçage. */
export function detailCalcul(a: Analyse): string[] {
  return [...(a.dfg.calcule ? a.dfg.detail : a.dfgIndirect?.calcule ? ['DFGe indirect : créatinine reconstruite, non dosée', ...a.dfgIndirect.detail] : []), ...(a.dose.calculee ? a.dose.detail : []), ...(a.injection?.detail ?? [])];
}

export function Proposition({ analyse, direct = false }: { analyse: Analyse; direct?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const { dose, injection } = analyse;
  return (
    <section aria-live="polite" className="flex flex-col gap-4 rounded-carte bg-accent p-6 text-white">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold uppercase tracking-wide">Volume proposé</span>
        {direct && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[13px] font-medium">
            <span className="h-2 w-2 rounded-full bg-white" />En direct
          </span>
        )}
      </div>
      {dose.calculee ? (
        <>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-[44px] font-bold leading-[52px]">{fr(dose.volumeMl, D.volumeMl)} mL</span>
            {injection && <span className="font-medium">à {fr(injection.debitMlS, D.debitMlS)} mL/s</span>}
          </div>
          <span>{dose.produit.nom} · {fr(dose.doseProposeeGI, D.doseGI)} gI{dose.categorie === 'enfant' ? ' · enfant' : ''}</span>
          {injection && (
            <div className="grid grid-cols-3 gap-2">
              {[['Bolus', `${fr(injection.dureeBolusS, D.dureeS)} s`], ['Rinçage', injection.serumMl === null ? '—' : `${fr(injection.serumMl, D.volumeMl)} mL`], ['Délai', injection.delaiAcquisitionS === null ? '—' : `${fr(injection.delaiAcquisitionS, D.dureeS)} s`]].map(([l, v]) => (
                <div key={l} className="flex flex-col rounded-champ bg-white/15 p-3">
                  <span className="text-[13px] font-medium">{l}</span>
                  <span className="text-lg font-semibold">{v}</span>
                </div>
              ))}
            </div>
          )}
          <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}
            className="h-12 self-start rounded-full border-[1.5px] border-white/60 px-5 font-semibold hover:bg-white/10">
            Pourquoi cette dose ?
          </button>
          {ouvert && (
            <ol className="flex flex-col gap-1.5 rounded-champ bg-white/10 p-4 text-[15px]">
              {detailCalcul(analyse).map((l, i) => <li key={i}>{i + 1}. {l}</li>)}
            </ol>
          )}
        </>
      ) : (
        <>
          <span className="text-[44px] font-bold leading-[52px]">— mL</span>
          <span>{RAISONS[dose.raison]}</span>
        </>
      )}
    </section>
  );
}
