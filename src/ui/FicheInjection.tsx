// Mise en page de la fiche d'injection (contenu : traca/fiche.ts). Impression du navigateur → PDF,
// hors ligne. En impression, seule la fiche apparaît (classes print:), en noir sur blanc.
import type { Fiche } from '../traca/fiche';

const GRAVITE = {
  bloquant: { mot: 'BLOQUANT', icone: '⛔', classe: 'bg-rose-100 text-rose-900 print:bg-white' },
  attention: { mot: 'ATTENTION', icone: '⚠', classe: 'bg-amber-100 text-amber-900 print:bg-white' },
  info: { mot: 'INFO', icone: 'ℹ', classe: 'bg-sky-100 text-sky-900 print:bg-white' },
} as const;

export function FicheInjection({ fiche }: { fiche: Fiche }) {
  return (
    <article className="fiche mx-auto max-w-3xl space-y-4 bg-white p-6 text-sm text-slate-900 shadow print:max-w-none print:p-0 print:shadow-none">
      <p className="rounded border-2 border-rose-700 p-2 text-center font-bold text-rose-800 print:text-black">⚠ {fiche.avertissement}</p>

      {fiche.provisoire && (
        <p className="border-2 border-slate-900 p-1 text-center text-lg font-bold tracking-widest">FICHE PROVISOIRE — EXAMEN NON CLÔTURÉ</p>
      )}

      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Fiche d'injection de produit de contraste iodé</h1>
          <p>Examen n° <strong>{fiche.numeroExamen}</strong> · {fiche.mode} · {fiche.statut}</p>
          {fiche.configuration.map((l) => (
            <p key={l.libelle} className={l.signale ? 'font-semibold' : ''}>{l.signale ? '⚠ ' : ''}{l.libelle} de la configuration : {l.valeur}</p>
          ))}
        </div>
        {/* Q29 : l'étiquette patient se colle ici ; l'application ne stocke ni nom ni date de naissance. */}
        <div className="flex h-28 w-56 shrink-0 items-center justify-center border-2 border-dashed border-slate-400 text-center text-xs text-slate-500">
          Coller ici l'étiquette patient
        </div>
      </header>

      {fiche.aFaire.length > 0 && (
        <ul className="rounded border-2 border-amber-600 p-2 font-semibold">
          {fiche.aFaire.map((t) => <li key={t}>⚠ À FAIRE : {t}</li>)}
        </ul>
      )}

      <div className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
        {fiche.rubriques.map((r) => (
          <section key={r.titre} className="break-inside-avoid">
            <h2 className="border-b border-slate-300 font-bold uppercase tracking-wide">{r.titre}</h2>
            <dl>
              {r.lignes.map((l, i) => (
                <div key={i} className="flex gap-2 py-0.5">
                  <dt className="w-44 shrink-0 text-slate-600 print:text-black">{l.libelle}</dt>
                  <dd className={l.signale ? 'font-semibold' : ''}>{l.signale ? '⚠ ' : ''}{l.valeur}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <section className="break-inside-avoid">
        <h2 className="border-b border-slate-300 font-bold uppercase tracking-wide">Alertes</h2>
        {fiche.alertes.length === 0 ? <p>Aucune alerte.</p> : (
          <table className="w-full text-left">
            <thead><tr><th>Niveau</th><th>Alerte et règle appliquée</th><th>Source</th><th>Avis du radiologue</th></tr></thead>
            <tbody>
              {fiche.alertes.map((a, i) => (
                <tr key={i} className="border-t border-slate-200 align-top">
                  <td className={`whitespace-nowrap px-1 font-semibold ${GRAVITE[a.gravite].classe}`}>{GRAVITE[a.gravite].icone} {GRAVITE[a.gravite].mot}</td>
                  <td className="px-1"><strong>{a.titre}</strong><br />{a.regle}</td>
                  <td className="px-1">{a.source}</td>
                  <td className={`px-1 ${a.enAttente ? 'font-bold' : ''}`}>{a.avis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="border-b border-slate-300 font-bold uppercase tracking-wide">Journal</h2>
        <ol className="space-y-0.5">
          {fiche.journal.map((j, i) => <li key={i}><span className="text-slate-600 print:text-black">{j.quand} — {j.qui} :</span> {j.detail}</li>)}
        </ol>
      </section>

      <footer className="grid grid-cols-2 gap-8 pt-6">
        <p className="border-t border-slate-400 pt-1">Signature du manipulateur<br />Date et heure :</p>
        <p className="border-t border-slate-400 pt-1">Signature du radiologue<br />Date et heure :</p>
        <p className="col-span-2 text-xs text-slate-500 print:text-black">Imprimée le {fiche.imprimeeLe} · IodoSafe 2.0, prototype pédagogique.</p>
      </footer>
    </article>
  );
}
