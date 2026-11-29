// Saisie sur un seul écran : patient, fonction rénale, produit et voie, antécédents.
// La proposition (volume, débit) et les alertes se recalculent à chaque frappe.
import { type ReactNode, useMemo, useState } from 'react';
import type { ConfigClinique } from '../../config/types';
import { type Analyse, type DossierExamen, type SitePonction, type Voie, analyser } from '../../domain/alertes';
import { Bouton, Carte, CarteAlerte, Champ, Libelle, Pastilles, Segmente } from '../kit';
import { ecrireNombre, lireNombre, uniteCreatinine } from './dossier';
import { Proposition } from './Proposition';

type Antecedent = keyof DossierExamen['antecedents'];
const ANTECEDENTS: [Antecedent, string][] = [
  ['reactionContraste', 'Réaction antérieure à un produit de contraste'],
  ['asthme', 'Asthme'],
  ['maladieCardiaqueSevere', 'Maladie cardiaque sévère'],
  ['autresAllergies', 'Autres allergies'],
  ['thyroide', 'Pathologie thyroïdienne'],
  ['insuffisanceCardiaque', 'Insuffisance cardiaque'],
  ['pathologieRenaleHtaDiabete', 'Pathologie rénale, HTA ou diabète'],
  ['insuffisanceRenaleAigue', 'Insuffisance rénale aiguë'],
  ['dialyse', 'Dialyse'],
  ['metformine', 'Metformine'],
  ['grossessePossible', 'Grossesse possible'],
  ['anticoagulation', 'Traitement anticoagulant (noté, sans alerte)'],
];
const OUI_NON = [{ valeur: false, libelle: 'Non' }, { valeur: true, libelle: 'Oui' }];
const VOIES: { valeur: Voie; libelle: string }[] = [
  { valeur: 'veineuse', libelle: 'Veineuse' },
  { valeur: 'arterielle_premier_passage', libelle: 'Artérielle, 1er passage' },
  { valeur: 'arterielle_second_passage', libelle: 'Artérielle, 2e passage' },
];
const SITES: { valeur: SitePonction; libelle: string }[] = [
  { valeur: 'pli_du_coude', libelle: 'Pli du coude' },
  { valeur: 'avant_bras', libelle: 'Avant-bras' },
  { valeur: 'main_poignet', libelle: 'Main ou poignet' },
];

/** Champ numérique : garde le texte tapé (« 74, » en cours de frappe) et remonte le nombre lu. */
function ChampNombre({ libelle, valeur, surChange, aide, className }:
  { libelle: ReactNode; valeur: number | null; surChange: (n: number | null) => void; aide?: ReactNode; className?: string }) {
  const [texte, setTexte] = useState(ecrireNombre(valeur));
  const illisible = texte.trim() !== '' && lireNombre(texte) === null;
  return (
    <Champ libelle={libelle} inputMode="decimal" value={texte} className={className} aide={aide} erreur={illisible ? 'Nombre illisible.' : null}
      onChange={(e) => { setTexte(e.target.value); surChange(lireNombre(e.target.value)); }} />
  );
}

export function analyseMaintenant(dossier: DossierExamen, config: ConfigClinique): Analyse {
  return analyser({ ...dossier, maintenant: new Date().toISOString() }, config);
}

export function Saisie({ dossierInitial, config, surContinuer }:
  { dossierInitial: DossierExamen; config: ConfigClinique; surContinuer: (d: DossierExamen) => void }) {
  const [d, setD] = useState<DossierExamen>(dossierInitial);
  const [details, setDetails] = useState(dossierInitial.patient.tailleCm !== null);
  const analyse = useMemo(() => analyseMaintenant(d, config), [d, config]);
  const urgence = d.mode === 'urgence';

  const patient = (p: Partial<DossierExamen['patient']>) => setD((x) => ({ ...x, patient: { ...x.patient, ...p } }));
  const creat = (c: Partial<DossierExamen['creatinine']>) => setD((x) => ({ ...x, creatinine: { ...x.creatinine, ...c } }));
  const ant = (k: Antecedent, v: boolean) => setD((x) => ({ ...x, antecedents: { ...x.antecedents, [k]: v } }));

  const produits = config.produits.valeur ?? [];
  const calibres = Object.keys(config.catheter.debitMaxMlSParCalibre.valeur ?? {});
  const invraisemblable = analyse.alertes.some((a) => a.code === 'CREATININE_INVRAISEMBLABLE' || a.code === 'CREATININE_CONFIRMEE');
  const [dateContraste, heureContraste] = (d.dernierContraste ?? '').split('T');
  const ordre = { bloquant: 0, attention: 1, info: 2 };
  const alertes = [...analyse.alertes].sort((a, b) => ordre[a.gravite] - ordre[b.gravite]);

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <div className="flex min-w-0 grow flex-col gap-4 lg:overflow-y-auto">
        <Carte titre="Patient">
          <div className="grid gap-4 sm:grid-cols-3">
            <ChampNombre libelle="Âge (ans)" valeur={d.patient.ageAns} surChange={(n) => patient({ ageAns: n })} />
            <ChampNombre libelle="Poids (kg)" valeur={d.patient.poidsKg} surChange={(n) => patient({ poidsKg: n })} />
            <div className="flex flex-col gap-2">
              <Libelle>Sexe</Libelle>
              <Segmente label="Sexe" valeur={d.patient.sexe} surChoix={(s) => patient({ sexe: s })}
                options={[{ valeur: 'F', libelle: 'Femme' }, { valeur: 'M', libelle: 'Homme' }]} />
            </div>
          </div>
          {details ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <ChampNombre libelle="Taille (cm, facultatif)" valeur={d.patient.tailleCm} surChange={(n) => patient({ tailleCm: n })}
                aide="Utile pour l'eDFG de l'enfant (Schwartz)." />
            </div>
          ) : (
            <button type="button" aria-expanded={false} onClick={() => setDetails(true)} className="mt-3 h-12 font-semibold text-accent hover:text-accent-fonce">
              + Détails facultatifs (taille)
            </button>
          )}
        </Carte>

        <Carte titre="Fonction rénale" action={analyse.dfg.calcule ? (
          <span className="rounded-full bg-accent-subtle px-3 py-1 text-sm font-semibold text-accent-fonce">eDFG {analyse.dfg.texte} mL/min/1,73 m²</span>
        ) : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampNombre libelle={<>Créatinine <span className="normal-case">({uniteCreatinine(config)})</span></>} valeur={d.creatinine.valeur}
              surChange={(n) => creat({ valeur: n, confirmeeMalgreInvraisemblance: false })} />
            <Champ libelle="Date du dosage" type="date" value={d.creatinine.dateDosage ?? ''}
              onChange={(e) => creat({ dateDosage: e.target.value || null })} />
          </div>
          {invraisemblable && (
            <label className="mt-3 flex min-h-12 items-center gap-3 font-medium">
              <input type="checkbox" className="h-6 w-6 accent-accent" checked={d.creatinine.confirmeeMalgreInvraisemblance}
                onChange={(e) => creat({ confirmeeMalgreInvraisemblance: e.target.checked })} />
              Je confirme cette valeur de créatinine (unité vérifiée).
            </label>
          )}
          {urgence ? (
            <p className="mt-3 text-[13px] font-medium text-texte-secondaire">Urgence : ne pas attendre le résultat. Laisser vide s'il n'est pas encore disponible.</p>
          ) : (
            <label className="mt-3 flex min-h-12 items-center gap-3 font-medium">
              <input type="checkbox" className="h-6 w-6 accent-accent" checked={d.creatinine.patientAigu} onChange={(e) => creat({ patientAigu: e.target.checked })} />
              Patient hospitalisé ou pathologie aiguë (dosage valable moins longtemps)
            </label>
          )}
        </Carte>

        <Carte titre="Produit et voie veineuse">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2"><Libelle>Produit</Libelle>
              <Pastilles label="Produit" valeur={d.produitId || null} surChoix={(v) => setD((x) => ({ ...x, produitId: v ?? '' }))}
                options={produits.map((p) => ({ valeur: p.id, libelle: p.nom }))} />
            </div>
            <div className="flex flex-col gap-2"><Libelle>Voie</Libelle>
              <Pastilles label="Voie" valeur={d.voie} surChoix={(v) => v && setD((x) => ({ ...x, voie: v }))} options={VOIES} />
            </div>
            <div className="flex flex-col gap-2"><Libelle>Calibre du cathéter</Libelle>
              <Pastilles label="Calibre" valeur={d.calibre} surChoix={(v) => setD((x) => ({ ...x, calibre: v }))}
                options={calibres.map((c) => ({ valeur: c, libelle: c }))} />
            </div>
            <div className="flex flex-col gap-2"><Libelle>Site de ponction (facultatif)</Libelle>
              <Pastilles label="Site de ponction" valeur={d.sitePonction} surChoix={(v) => setD((x) => ({ ...x, sitePonction: v }))} options={SITES} />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="grow">Veines fragiles</span>
              <Segmente label="Veines fragiles" valeur={d.veinesFragiles} surChoix={(v) => setD((x) => ({ ...x, veinesFragiles: v }))} options={OUI_NON} compact />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ libelle="Dernière injection d'iode (facultatif)" type="date" value={dateContraste ?? ''}
                onChange={(e) => setD((x) => ({ ...x, dernierContraste: e.target.value ? (heureContraste ? `${e.target.value}T${heureContraste}` : e.target.value) : null }))} />
              <Champ libelle="Heure (si connue)" type="time" value={heureContraste ?? ''} disabled={!dateContraste}
                onChange={(e) => setD((x) => ({ ...x, dernierContraste: dateContraste ? (e.target.value ? `${dateContraste}T${e.target.value}` : dateContraste) : null }))} />
            </div>
          </div>
        </Carte>

        <Carte titre="Antécédents">
          <div className="flex flex-col">
            {ANTECEDENTS.filter(([k]) => !(k === 'grossessePossible' && d.patient.sexe === 'M')).map(([k, libelle]) => (
              <div key={k} className="flex items-center gap-4 border-b border-bordure py-1 last:border-0">
                <span className="grow">{libelle}</span>
                <Segmente label={libelle} valeur={d.antecedents[k]} surChoix={(v) => ant(k, v)} options={OUI_NON} compact />
              </div>
            ))}
          </div>
        </Carte>
      </div>

      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[420px]">
        <div className="flex min-h-0 grow flex-col gap-4 lg:overflow-y-auto">
          <Proposition analyse={analyse} direct />
          <section className="flex flex-col gap-2.5 rounded-carte bg-surface p-5 shadow-carte">
            <h2 className="text-lg font-semibold">Alertes ({alertes.length})</h2>
            {alertes.map((a) => <CarteAlerte key={`${a.code}|${a.regle}`} alerte={a} compacte />)}
            {alertes.length === 0 && <p className="text-texte-secondaire">Aucune alerte.</p>}
          </section>
        </div>
        <Bouton grand onClick={() => surContinuer(d)}>Vérifier la saisie</Bouton>
      </aside>
    </div>
  );
}
