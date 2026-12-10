// Saisie sur un seul écran : patient, fonction rénale, produit et voie, antécédents.
// La proposition (volume, débit) et les alertes se recalculent à chaque frappe.
import { type ReactNode, useMemo, useState } from 'react';
import type { ConfigClinique } from '../../config/types';
import { type Analyse, type DossierExamen, type SitePonction, type Voie, analyser } from '../../domain/alertes';
import { Bouton, Carte, CarteAlerte, Champ, Libelle, Pastilles, Segmente } from '../kit';
import { ecrireNombre, lireNombre, uniteCreatinine } from './dossier';
import { Proposition } from './Proposition';
import { creatinineDepuisCockcroft } from '../../domain/clairance';

type Antecedent = keyof DossierExamen['antecedents'];
const ANTECEDENTS: [Antecedent, string][] = [
  ['reactionContraste', 'Réaction antérieure à un contraste iodé'],
  ['asthme', 'Asthme'],
  ['maladieCardiaqueSevere', 'Maladie cardiaque sévère'],
  ['autresAllergies', 'Autres allergies'],
  ['thyroide', 'Pathologie thyroïdienne'],
  ['insuffisanceCardiaque', 'Insuffisance cardiaque'],
  ['pathologieRenaleHtaDiabete', 'Pathologie rénale, HTA ou diabète'],
  ['antecedentRenal', 'Antécédent rénal'],
  ['hta', 'Hypertension artérielle'],
  ['diabete', 'Diabète'],
  ['insuffisanceRenaleAigue', 'Insuffisance rénale aiguë'],
  ['dialyse', 'Dialyse'],
  ['metformine', 'Metformine'],
  ['betabloquant', 'Traitement bêtabloquant'],
  ['grossessePossible', 'Grossesse possible'],
  ['anticoagulation', 'Traitement anticoagulant'],
];
const OUI_NON = [{ valeur: false, libelle: 'Non' }, { valeur: true, libelle: 'Oui' }];
const OUI_NON_INCONNU = [...OUI_NON, { valeur: 'inconnu' as const, libelle: 'Inconnu' }];
const INCONNU_POSSIBLE: Antecedent[] = ['reactionContraste', 'autresAllergies', 'grossessePossible', 'anticoagulation', 'betabloquant'];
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
function ChampNombre({ libelle, valeur, surChange, aide, className, positif = false }:
  { libelle: ReactNode; valeur: number | null; surChange: (n: number | null) => void; aide?: ReactNode; className?: string; positif?: boolean }) {
  const [texte, setTexte] = useState(ecrireNombre(valeur));
  const illisible = texte.trim() !== '' && lireNombre(texte) === null;
  return (
    <Champ libelle={libelle} inputMode="decimal" value={texte} className={className} aide={aide} erreur={illisible ? 'Nombre illisible.' : positif && valeur !== null && valeur <= 0 ? 'Saisir une valeur supérieure à zéro.' : null}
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
  const estimation = d.creatinine.clairanceCompatibleCockcroft ? creatinineDepuisCockcroft({ clairance: d.creatinine.clairanceCockcroft ?? null, ageAns: d.patient.ageAns, poidsKg: d.patient.poidsKg, sexe: d.patient.sexe, ageAdulteAns: config.patient.ageAdulteAns.valeur! }) : null;

  const patient = (p: Partial<DossierExamen['patient']>) => setD((x) => ({ ...x, patient: { ...x.patient, ...p }, creatinine: { ...x.creatinine, clairanceCompatibleCockcroft: false } }));
  const creat = (c: Partial<DossierExamen['creatinine']>) => setD((x) => ({ ...x, creatinine: { ...x.creatinine, ...c, ...('clairanceCockcroft' in c ? { clairanceCompatibleCockcroft: false } : {}) } }));
  const ant = (k: Antecedent, v: boolean | 'inconnu') => setD((x) => {
    const antecedents = { ...x.antecedents, [k]: v === 'inconnu' ? null : v };
    if (['antecedentRenal', 'hta', 'diabete'].includes(k)) {
      const facteurs = [antecedents.antecedentRenal, antecedents.hta, antecedents.diabete];
      antecedents.pathologieRenaleHtaDiabete = facteurs.some((f) => f === true) ? true : facteurs.every((f) => f === false) ? false : null;
    }
    return { ...x, antecedents, antecedentsInconnus: [...(x.antecedentsInconnus ?? []).filter((a) => a !== k), ...(v === 'inconnu' ? [k] : [])] };
  });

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
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={d.poidsEstime ?? false} onChange={(e) => setD((x) => ({ ...x, poidsEstime: e.target.checked }))} /> Poids estimé</label>
          {details ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <ChampNombre libelle="Taille (cm)" valeur={d.patient.tailleCm} surChange={(n) => patient({ tailleCm: n })}
                aide="Utile pour l'eDFG de l'enfant (Schwartz)." />
            </div>
          ) : (
            <button type="button" aria-expanded={false} onClick={() => setDetails(true)} className="mt-3 h-12 font-semibold text-accent hover:text-accent-fonce">
              + Taille (nécessaire pour l’eDFG de l’enfant)
            </button>
          )}
        </Carte>

        <Carte titre="Fonction rénale" action={analyse.dfg.calcule ? (
          <span className="rounded-full bg-accent-subtle px-3 py-1 text-sm font-semibold text-accent-fonce">eDFG {analyse.dfg.texte} mL/min/1,73 m²</span>
        ) : analyse.dfgIndirect?.calcule ? (
          <span className="rounded-full bg-accent-subtle px-3 py-1 text-sm font-semibold text-accent-fonce">DFGe indirect {analyse.dfgIndirect.texte} mL/min/1,73 m²</span>
        ) : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampNombre libelle={<>Créatinine <span className="normal-case">({uniteCreatinine(config)})</span></>} valeur={d.creatinine.valeur}
              surChange={(n) => creat({ valeur: n, confirmeeMalgreInvraisemblance: false })} />
            <Champ libelle="Date du dosage" type="date" value={d.creatinine.dateDosage ?? ''}
              onChange={(e) => creat({ dateDosage: e.target.value || null })} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <ChampNombre libelle="Clairance de la créatinine (mL/min)" valeur={d.creatinine.clairanceCockcroft ?? null} positif
              surChange={(n) => creat({ clairanceCockcroft: n })} aide="Facultative ; ne remplace pas le dosage de créatinine." />
          </div>
          {d.creatinine.clairanceCockcroft != null && <div className="mt-3 flex flex-col gap-2">
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-5 w-5" checked={d.creatinine.clairanceCompatibleCockcroft ?? false} onChange={(e) => creat({ clairanceCompatibleCockcroft: e.target.checked })} />
              Je confirme que cette clairance a été calculée par Cockcroft-Gault avec les mêmes âge, poids et sexe.</label>
            {d.creatinine.clairanceCompatibleCockcroft && <div className="rounded-champ bg-page p-4">
              <p className="font-semibold">Créatinine estimée : {estimation === null ? 'non calculable' : `${estimation.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} µmol/L`}</p>
              {analyse.dfgIndirect?.calcule && <p className="font-semibold">DFGe indirect : {analyse.dfgIndirect.texte} mL/min/1,73 m² ({analyse.dfgIndirect.formule})</p>}
              <p className="text-sm">Estimation indirecte chez l’adulte : calculée à partir d’une créatinine reconstruite, non mesurée. Elle ne remplace pas un dosage ni un DFGe de laboratoire et ne guide pas les règles cliniques automatiques.</p>
              {config.creatinine.seuilEstimeAlerteUmolL?.valeur == null && <p className="text-sm font-semibold">Seuil d’alerte non défini par le service : aucune alerte chiffrée n’est active.</p>}
            </div>}
          </div>}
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
                options={[...produits.map((p) => ({ valeur: p.id, libelle: p.nom })), { valeur: 'autre', libelle: 'Autre produit' }]} />
            </div>
            {d.produitId === 'autre' && <div className="grid gap-4 sm:grid-cols-2">
              <Champ libelle="Nom de l’autre produit" value={d.produitAutre?.nom ?? ''} onChange={(e) => setD((x) => ({ ...x, produitAutre: { id: 'autre', nom: e.target.value, concentrationMgIParMl: x.produitAutre?.concentrationMgIParMl ?? 0 } }))} />
              <ChampNombre libelle="Concentration (mgI/mL)" valeur={d.produitAutre?.concentrationMgIParMl || null} surChange={(n) => setD((x) => ({ ...x, produitAutre: { id: 'autre', nom: x.produitAutre?.nom ?? '', concentrationMgIParMl: n ?? 0 } }))} />
            </div>}
            <div className="flex flex-col gap-2"><Libelle>Voie</Libelle>
              <Pastilles label="Voie" valeur={d.voie} surChoix={(v) => v && setD((x) => ({ ...x, voie: v }))} options={VOIES} />
            </div>
            <div className="flex flex-col gap-2"><Libelle>Calibre du cathéter</Libelle>
              <Pastilles label="Calibre" valeur={d.calibre} surChoix={(v) => setD((x) => ({ ...x, calibre: v }))}
                options={calibres.map((c) => ({ valeur: c, libelle: c }))} />
            </div>
            <div className="flex flex-col gap-2"><Libelle>Site de ponction</Libelle>
              <Pastilles label="Site de ponction" valeur={d.sitePonction} surChoix={(v) => setD((x) => ({ ...x, sitePonction: v }))} options={SITES} />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="grow">Veines fragiles</span>
              <Segmente label="Veines fragiles" valeur={d.veinesFragiles} surChoix={(v) => setD((x) => ({ ...x, veinesFragiles: v }))} options={OUI_NON} compact />
            </div>
            {d.parcoursActualise && <div className="flex flex-wrap items-center gap-4"><span className="grow">Contraste iodé récent</span><Segmente label="Contraste iodé récent" valeur={d.contrasteRecent ?? null} surChoix={(v) => setD((x) => ({ ...x, contrasteRecent: v, dernierContraste: v ? x.dernierContraste : null }))} options={OUI_NON} compact /></div>}
            {(!d.parcoursActualise || d.contrasteRecent === true) && <div className="grid gap-4 sm:grid-cols-2">
              <Champ libelle="Date du dernier contraste" type="date" value={dateContraste ?? ''}
                onChange={(e) => setD((x) => ({ ...x, dernierContraste: e.target.value ? (heureContraste ? `${e.target.value}T${heureContraste}` : e.target.value) : null }))} />
              <Champ libelle="Heure (si connue)" type="time" value={heureContraste ?? ''} disabled={!dateContraste}
                onChange={(e) => setD((x) => ({ ...x, dernierContraste: dateContraste ? (e.target.value ? `${dateContraste}T${e.target.value}` : dateContraste) : null }))} />
            </div>}
          </div>
        </Carte>

        <Carte titre="Antécédents">
          <div className="flex flex-col">
            {ANTECEDENTS.filter(([k]) => !(k === 'grossessePossible' && d.patient.sexe === 'M') && (d.parcoursActualise ? k !== 'pathologieRenaleHtaDiabete' : !['antecedentRenal', 'hta', 'diabete'].includes(k))).map(([k, libelle]) => (
              <div key={k} className="flex items-center gap-4 border-b border-bordure py-1 last:border-0">
                <span className="grow">{libelle}</span>
                <Segmente label={libelle} valeur={d.antecedentsInconnus?.includes(k) ? 'inconnu' : d.antecedents[k] ?? null} surChoix={(v) => ant(k, v)} options={INCONNU_POSSIBLE.includes(k) ? OUI_NON_INCONNU : OUI_NON} compact />
              </div>
            ))}
          </div>
          <Champ libelle="Autres traitements (facultatif)" value={d.autresTraitements ?? ''} onChange={(e) => setD((x) => ({ ...x, autresTraitements: e.target.value }))} />
        </Carte>
      </div>

      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[420px]">
        <div className="flex min-h-0 grow flex-col gap-4 lg:overflow-y-auto">
          <Proposition analyse={analyse} direct />
          {analyse.patientARisqueProvisoire && <div className="rounded-champ bg-attention-subtle p-4 font-semibold text-attention">Patient à risque (définition provisoire, à valider)</div>}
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
