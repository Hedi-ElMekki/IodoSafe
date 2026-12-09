// Parcours d'un examen : Saisie → Vérification → Validation → Injection → Clôture, plus l'avis du
// radiologue et la fiche d'injection. Chaque action passe par les fonctions tracées de traca/examen.ts
// (qui refusent ce qui n'est pas permis) puis est enregistrée sur l'appareil.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ConfigClinique } from '../../config/types';
import { DECIMALES as D } from '../../domain/affichage';
import type { Alerte } from '../../domain/alertes';
import { fr } from '../../domain/nombres';
import { type Auteur, type Compte, auteurDe, peut } from '../../traca/comptes';
import {
  ActionRefusee, type Examen, ajouterIncident, avisEnAttente, avisRevisables, cloturer, completerInjection, enregistrerAvis, enregistrerInjection,
  modifierDossier, obstaclesCloture, obstaclesValidation, refusAConfirmer, validerPreparation,
} from '../../traca/examen';
import { dateHeure } from '../../traca/exports';
import { construireFiche } from '../../traca/fiche';
import type { Depot } from '../../traca/stockage';
import { ChoixCompteEtPin } from '../Connexion';
import { EnteteExamen } from '../Entete';
import { FicheInjection } from '../FicheInjection';
import { Bandeau, Bouton, Carte, CarteAlerte, Champ, Dialogue, GRAVITES, Icone, Libelle, Retour, Tuile } from '../kit';
import { ScanBouton } from '../ScanBouton';
import { etapeDuStatut, lireNombre, libelleMode, uniteCreatinine } from './dossier';
import { Proposition, detailCalcul } from './Proposition';
import { Saisie } from './Saisie';

type Vue = 'saisie' | 'verification' | 'validation' | 'injection' | 'cloture' | 'avis' | 'fiche';
const NUMERO_ETAPE: Record<Vue, number> = { saisie: 1, verification: 2, validation: 3, injection: 4, cloture: 5, avis: 5, fiche: 5 };
type Info = { texte: string; erreur: boolean } | null;

const maintenant = () => new Date().toISOString();
const raisons = (e: unknown) => (e instanceof ActionRefusee ? e.raisons.join(' ') : (e as Error).message);
const heureLocale = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const cle = (a: { code: string; regle: string }) => `${a.code}|${a.regle}`;
const ORDRE = { bloquant: 0, attention: 1, info: 2 };
const trier = (as: Alerte[]) => [...as].sort((a, b) => ORDRE[a.gravite] - ORDRE[b.gravite]);

export function ParcoursExamen({ depot, utilisateur, id, quitter, configDemo }:
  { depot: Depot; utilisateur: Compte; id: string; quitter: () => void; configDemo: boolean }) {
  const moi = auteurDe(utilisateur);
  const [examen, setExamen] = useState<Examen | null>(null);
  const [config, setConfig] = useState<ConfigClinique | null>(null);
  const [vue, setVue] = useState<Vue>('saisie');
  const [retourAvis, setRetourAvis] = useState<Vue>('cloture');
  const [info, setInfo] = useState<Info>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const e = await depot.lireExamen(id);
      if (!e) throw new Error('Examen introuvable sur cet appareil.');
      setConfig(await depot.configExamen(e));
      setExamen(e);
      setVue(etapeDuStatut(e));
    })().catch((err: Error) => setErreur(err.message));
  }, [depot, id]);

  /** Applique une action tracée, enregistre, puis passe à la vue suivante. Renvoie false si refusée. */
  const appliquer = useCallback(async (f: (e: Examen) => Examen, ok: string | null, suite?: Vue): Promise<boolean> => {
    if (!examen) return false;
    try {
      const nouveau = f(examen);
      await depot.sauverExamen(nouveau);
      setExamen(nouveau);
      setInfo(ok ? { texte: ok, erreur: false } : null);
      if (suite) setVue(suite);
      return true;
    } catch (e) {
      setInfo({ texte: raisons(e), erreur: true });
      return false;
    }
  }, [depot, examen]);

  const allerA = (v: Vue) => { setInfo(null); setVue(v); };

  if (erreur) return <Bandeau niveau="bloquant" role="alert">{erreur}</Bandeau>;
  if (!examen || !config) return <p>Chargement…</p>;

  if (!examen.dossier.parcoursActualise) return <div className="flex min-h-0 grow flex-col gap-5">
    <EnteteExamen titre={`Examen ${examen.numeroExamen}`} sousTitre={`${libelleMode(examen.mode, examen.dossier.protocole?.id)} · ancien dossier`} etape={5} retour={quitter} configDemo={configDemo} />
    <Bandeau niveau="info">Ancien examen en lecture seule. Configuration {examen.configVersion} conservée.</Bandeau>
    <Fiche examen={examen} config={config} />
  </div>;

  const retour: Record<Vue, () => void> = {
    saisie: quitter, verification: () => allerA('saisie'), validation: () => allerA('verification'), injection: quitter,
    cloture: quitter, avis: () => allerA(retourAvis), fiche: () => allerA('cloture'),
  };
  const demanderAvis = (depuis: Vue) => { setRetourAvis(depuis); allerA('avis'); };

  return (
    <div className="flex min-h-0 grow flex-col gap-5">
      <EnteteExamen titre={`Examen ${examen.numeroExamen}`} sousTitre={`${libelleMode(examen.mode, examen.dossier.protocole?.id)} · ${utilisateur.nom}`}
        etape={NUMERO_ETAPE[vue]} retour={retour[vue]} configDemo={configDemo} />
      {examen.dossier.protocole && <Bandeau niveau="attention">{examen.dossier.protocole.nom} — protocole de démonstration à valider.</Bandeau>}
      {info && vue !== 'saisie' && <div className="print:hidden"><Retour info={info} /></div>}

      {vue === 'saisie' && (
        <>
          {info?.erreur && <Retour info={info} />}
          <Saisie dossierInitial={examen.dossier} config={config}
            surContinuer={(d) => appliquer((e) => modifierDossier(e, d, moi, maintenant(), config), null, 'verification')} />
        </>
      )}
      {vue === 'verification' && <Verification examen={examen} config={config} surModifier={() => allerA('saisie')} surContinuer={() => allerA('validation')} />}
      {vue === 'validation' && <Validation examen={examen} config={config} moi={moi} appliquer={appliquer} surAvis={() => demanderAvis('validation')} />}
      {vue === 'injection' && <Injection examen={examen} config={config} moi={moi} appliquer={appliquer} />}
      {vue === 'cloture' && (
        <Cloture examen={examen} moi={moi} appliquer={appliquer} surAvis={() => demanderAvis('cloture')} surFiche={() => allerA('fiche')} />
      )}
      {vue === 'avis' && <AvisRadiologue depot={depot} examen={examen} appliquer={appliquer} retour={retour.avis} suite={retourAvis} />}
      {vue === 'fiche' && <Fiche examen={examen} config={config} />}
    </div>
  );
}

// ---------- Vérification ----------

function Verification({ examen, config, surModifier, surContinuer }:
  { examen: Examen; config: ConfigClinique; surModifier: () => void; surContinuer: () => void }) {
  const d = examen.dossier;
  const a = examen.analyse;
  const produit = d.produitId === 'autre' ? d.produitAutre : (config.produits.valeur ?? []).find((p) => p.id === d.produitId);
  const nb = (n: number | null, u: string) => (n === null ? `${u} non renseigné` : `${String(n).replace('.', ',')} ${u}`);
  const oui = Object.entries(d.antecedents).filter(([, v]) => v === true).length;
  const nonRens = Object.entries(d.antecedents).filter(([k, v]) => v === null && !(k === 'grossessePossible' && d.patient.sexe === 'M')).length;
  const lignes: [string, string][] = [
    ['Patient', `${nb(d.patient.ageAns, 'ans')} · ${nb(d.patient.poidsKg, 'kg')} · ${d.patient.sexe === 'F' ? 'femme' : d.patient.sexe === 'M' ? 'homme' : 'sexe non renseigné'}`],
    ['Fonction rénale', d.creatinine.valeur === null ? 'Créatinine non disponible : eDFG non calculé'
      : `Créatinine ${String(d.creatinine.valeur).replace('.', ',')} ${uniteCreatinine(config)}${a.dfg.calcule ? ` → eDFG ${a.dfg.texte} mL/min/1,73 m²` : ''}`],
    ['Produit et voie', [produit?.nom ?? 'Produit non choisi', d.voie === 'veineuse' ? 'voie veineuse' : 'voie artérielle', d.calibre ? `cathéter ${d.calibre}` : 'calibre non renseigné',
      d.veinesFragiles ? 'veines fragiles' : 'veines non fragiles'].join(' · ')],
    ['Antécédents', `${oui} « oui »${nonRens ? `, ${nonRens} non renseigné(s)` : ''}`],
  ];
  const ex = a.exigences;
  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <div className="flex min-w-0 grow flex-col gap-4 lg:overflow-y-auto">
        <Carte>
          <h1 className="mb-2 text-[28px] font-bold leading-9">Vérifier la saisie</h1>
          {lignes.map(([t, v]) => (
            <div key={t} className="flex items-start gap-4 border-t border-bordure py-3">
              <span className="w-48 shrink-0 text-sm font-semibold uppercase leading-6 text-texte-secondaire">{t}</span>
              <span className="grow font-medium">{v}</span>
              <button type="button" onClick={surModifier} className="-my-3 h-12 shrink-0 font-semibold text-accent hover:text-accent-fonce">Modifier</button>
            </div>
          ))}
        </Carte>
        <Carte titre="Pourquoi cette dose ?" action={<span className="text-[13px] font-medium text-texte-secondaire">Configuration {examen.configVersion}</span>}>
          <ol className="flex flex-col gap-2">
            {detailCalcul(a).map((l, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-[13px] font-semibold text-accent-fonce">{i + 1}</span>{l}
              </li>
            ))}
            {detailCalcul(a).length === 0 && <li className="text-texte-secondaire">Pas encore de calcul : compléter la saisie.</li>}
          </ol>
        </Carte>
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[440px]">
        <div className="flex min-h-0 grow flex-col gap-4 lg:overflow-y-auto">
          <Proposition analyse={a} />
          <section className="flex flex-col gap-2.5 rounded-carte bg-surface p-5 shadow-carte">
            <h2 className="text-lg font-semibold">Alertes à lire ({a.alertes.length})</h2>
            {trier(a.alertes).map((x) => <CarteAlerte key={cle(x)} alerte={x} />)}
            {ex.validationManipulateurBloquee && <Bandeau niveau="bloquant">Avis du radiologue requis avant l'injection.</Bandeau>}
            {ex.radiologueApresCoup && <Bandeau niveau="info">Avis du radiologue à enregistrer après coup. En cas de grossesse possible, l’avis est requis avant la clôture.</Bandeau>}
          </section>
        </div>
        <Bouton grand onClick={surContinuer}>Continuer vers la validation</Bouton>
      </aside>
    </div>
  );
}

// ---------- Validation de la préparation ----------

type Appliquer = (f: (e: Examen) => Examen, ok: string | null, suite?: Vue) => Promise<boolean>;

function Validation({ examen, config, moi, appliquer, surAvis }:
  { examen: Examen; config: ConfigClinique; moi: Auteur; appliquer: Appliquer; surAvis: () => void }) {
  const a = examen.analyse;
  const propose = a.dose.calculee && a.injection !== null;
  const [modifier, setModifier] = useState(!propose || examen.dossier.choix !== null);
  const [volume, setVolume] = useState(examen.dossier.choix ? String(examen.dossier.choix.volumeMl).replace('.', ',') : '');
  const [debit, setDebit] = useState(examen.dossier.choix ? String(examen.dossier.choix.debitMlS).replace('.', ',') : '');
  const [confirmer, setConfirmer] = useState(false);
  const [motifRefus, setMotifRefus] = useState('');
  const obstacles = obstaclesValidation(examen).filter((r) => !(modifier && r.startsWith('Aucune dose proposée')));
  const refus = refusAConfirmer(examen, new Date());
  const choix = modifier ? { volumeMl: lireNombre(volume) ?? NaN, debitMlS: lireNombre(debit) ?? NaN } : null;
  const peutValider = peut(moi.role, 'valider_preparation') && (!modifier || (lireNombre(volume) !== null && lireNombre(debit) !== null));
  const demanderAvisSurChoix = async () => {
    if (!choix || !Number.isFinite(choix.volumeMl) || !Number.isFinite(choix.debitMlS) || choix.volumeMl <= 0 || choix.debitMlS <= 0) return;
    const ok = await appliquer((e) => modifierDossier(e, { ...e.dossier, choix }, moi, maintenant(), config), null);
    if (ok) surAvis();
  };

  const valider = (malgreRefus: boolean) =>
    appliquer((e) => validerPreparation(e, choix, moi, maintenant(), config, { malgreRefus, motifMalgreRefus: motifRefus }), 'Préparation validée.', 'injection')
      .then(() => setConfirmer(false));

  const prep = a.dose.calculee ? [
    [a.dose.produit.nom, `${fr(modifier && lireNombre(volume) !== null ? lireNombre(volume)! : a.dose.volumeMl, D.volumeMl)} mL`],
    ["Débit de l'injecteur", a.injection ? `${fr(modifier && lireNombre(debit) !== null ? lireNombre(debit)! : a.injection.debitMlS, D.debitMlS)} mL/s` : '—'],
    ['Rinçage au sérum, même débit', a.injection?.serumMl != null ? `${fr(a.injection.serumMl, D.volumeMl)} mL` : '—'],
    ["Délai d'acquisition", a.injection?.delaiAcquisitionS != null ? `${fr(a.injection.delaiAcquisitionS, D.dureeS)} s` : '—'],
  ] : [];
  const ecart = a.dose.calculee && modifier && lireNombre(volume) !== null ? lireNombre(volume)! - a.dose.volumeMl : null;
  const nbAtt = a.alertes.filter((x) => x.gravite === 'attention').length;
  const nbBloq = a.alertes.filter((x) => x.gravite === 'bloquant').length;

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <section className="flex min-w-0 grow flex-col gap-6 overflow-y-auto rounded-carte bg-surface p-8 shadow-carte">
        <h1 className="text-[28px] font-bold leading-9">Valider la préparation</h1>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-texte-secondaire">Dose retenue</legend>
          <div className="flex flex-col gap-4 sm:flex-row">
            {propose && <Tuile actif={!modifier} surClic={() => setModifier(false)} titre="Garder la proposition"
              description={a.dose.calculee ? `${fr(a.dose.volumeMl, D.volumeMl)} mL${a.injection ? ` à ${fr(a.injection.debitMlS, D.debitMlS)} mL/s` : ''} · ${fr(a.dose.doseProposeeGI, D.doseGI)} gI` : ''} />}
            <Tuile actif={modifier} surClic={() => setModifier(true)} titre="Modifier volume ou débit" description="L'écart avec la proposition sera tracé sur la fiche." />
          </div>
        </fieldset>
        {modifier && (
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            <Champ libelle="Volume choisi (mL)" inputMode="decimal" value={volume} onChange={(e) => setVolume(e.target.value)}
              aide={ecart !== null ? `Écart avec la proposition : ${ecart > 0 ? '+' : ''}${fr(ecart, D.volumeMl)} mL` : undefined} />
            <Champ libelle="Débit choisi (mL/s)" inputMode="decimal" value={debit} onChange={(e) => setDebit(e.target.value)} />
          </div>
        )}
        {modifier && <Bouton variante="secondaire" disabled={!peutValider} onClick={demanderAvisSurChoix}>Enregistrer le choix et demander un avis</Bouton>}
        {prep.length > 0 && (
          <div className="flex flex-col gap-2">
            <Libelle>À préparer</Libelle>
            <div className="grid gap-3 sm:grid-cols-2">
              {prep.map(([l, v]) => (
                <div key={l} className="flex flex-col rounded-champ bg-page p-4">
                  <span className="text-[13px] font-medium text-texte-secondaire">{l}</span>
                  <span className="text-lg font-semibold">{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[420px]">
        <Carte titre="Qui valide ?">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-valide-subtle text-valide"><Icone nom="coche" className="h-5 w-5" /></span>
              <span className="flex flex-col"><span className="font-semibold">{moi.nom}</span><span className="text-[13px] text-texte-secondaire">Vous validez la préparation</span></span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-info-subtle text-info"><Icone nom="horloge" className="h-5 w-5" /></span>
              <span className="flex flex-col"><span className="font-semibold">Radiologue</span>
                <span className="text-[13px] text-texte-secondaire">
                  {a.exigences.radiologueAvantInjection ? (a.exigences.validationManipulateurBloquee ? 'Accord requis AVANT l’injection' : 'Avis médical demandé avant l’injection') : a.exigences.radiologueApresCoup ? 'Avis après coup (urgence) — ne bloque pas' : 'Aucun avis requis'}
                </span>
              </span>
            </div>
          </div>
        </Carte>
        {(nbAtt + nbBloq) > 0 && (
          <Bandeau niveau={nbBloq ? 'bloquant' : 'attention'} titre={`${nbBloq ? `${nbBloq} bloquante(s) · ` : ''}${nbAtt} attention`}>Alertes lues à l'étape Vérification.</Bandeau>
        )}
        {obstacles.length > 0 && (
          <Bandeau niveau="bloquant" titre="Validation impossible" role="alert"
            action={peut(moi.role, 'valider_preparation') ? <Bouton variante="secondaire" onClick={surAvis}>Avis du radiologue</Bouton> : undefined}>
            {obstacles.join(' ')}
          </Bandeau>
        )}
        <div className="grow" />
        <Bouton grand disabled={!peutValider || obstacles.length > 0} onClick={() => (refus.length > 0 ? setConfirmer(true) : valider(false))}>
          Valider la préparation
        </Bouton>
      </aside>

      {confirmer && (
        <Dialogue surtitre="AVIS DÉFAVORABLE" titre="Le radiologue a refusé avant l'injection"
          actions={<>
            <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>Revenir sans valider</Bouton>
            <Bouton variante="danger" disabled={!motifRefus.trim()} onClick={() => valider(true)}>Poursuivre malgré l'avis</Bouton>
          </>}>
          <p>Avis défavorable sur :</p>
          {refus.map((r) => (
            <div key={cle(r)} className="flex flex-col rounded-champ bg-page px-4 py-3">
              <span className="font-semibold">{r.titre}</span><span className="text-sm text-texte-secondaire">Règle : {r.regle}</span>
            </div>
          ))}
          <p>Si vous poursuivez, la mention <strong>« malgré l'avis défavorable »</strong> sera inscrite dans le journal et sur la fiche, avec votre nom et l'heure.</p>
          <Champ libelle="Motif de la décision" value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)} />
        </Dialogue>
      )}
    </div>
  );
}

// ---------- Injection ----------

function Injection({ examen, config, moi, appliquer }: { examen: Examen; config: ConfigClinique; moi: Auteur; appliquer: Appliquer }) {
  const prep = examen.preparation!;
  const maintenantHM = new Date().toTimeString().slice(0, 5);
  const [heure, setHeure] = useState(maintenantHM);
  const [volume, setVolume] = useState(String(prep.volumeMl).replace('.', ','));
  const [debit, setDebit] = useState(String(prep.debitMlS).replace('.', ','));
  const [lot, setLot] = useState('');
  const [peremption, setPeremption] = useState('');
  const [confirmer, setConfirmer] = useState(false);
  const [motifRefus, setMotifRefus] = useState('');

  const heureIso = () => {
    const [h, m] = heure.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const refus = heure ? refusAConfirmer(examen, new Date(heureIso())) : [];
  const v = lireNombre(volume), q = lireNombre(debit);
  const produit = examen.dossier.produitId === 'autre' ? examen.dossier.produitAutre : (config.produits.valeur ?? []).find((p) => p.id === examen.dossier.produitId);

  const enregistrer = (malgreRefus: boolean) =>
    appliquer((e) => enregistrerInjection(e, { heure: heureIso(), volumeMl: v ?? NaN, debitMlS: q ?? NaN, lot: lot.trim() || null, peremption: peremption || null, malgreRefus, motifMalgreRefus: motifRefus },
      moi, maintenant(), config), 'Injection enregistrée.', 'cloture').then(() => setConfirmer(false));

  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <section className="flex min-w-0 grow flex-col gap-6 overflow-y-auto rounded-carte bg-surface p-8 shadow-carte">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-9">Enregistrer l'injection</h1>
          <span className="text-texte-secondaire">Prérempli avec la préparation validée. Corrigez seulement ce qui a changé.</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Champ libelle="Heure de l'injection" type="time" value={heure} onChange={(e) => setHeure(e.target.value)} />
            <button type="button" onClick={() => setHeure(new Date().toTimeString().slice(0, 5))} className="h-11 self-start rounded-full border-[1.5px] border-bordure px-4 text-sm font-semibold hover:bg-page">Maintenant</button>
          </div>
          <Champ libelle="Volume injecté (mL)" inputMode="decimal" value={volume} onChange={(e) => setVolume(e.target.value)}
            aide={v === prep.volumeMl ? '✓ Identique à la préparation' : v === null ? undefined : 'Différent de la préparation : écart tracé'} />
          <Champ libelle="Débit (mL/s)" inputMode="decimal" value={debit} onChange={(e) => setDebit(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <Champ libelle="Numéro de lot" className="min-w-[220px] grow" value={lot} onChange={(e) => setLot(e.target.value)}
            aide="Peut être complété après l’injection ; requis avant la clôture." />
          <div className="pt-7"><ScanBouton surLecture={setLot} libelle="Scanner le lot" /></div>
          <Champ libelle="Péremption" aide="Peut être complétée avant la clôture." type="date" className="min-w-[200px]" value={peremption} onChange={(e) => setPeremption(e.target.value)} />
        </div>
      </section>
      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[400px]">
        <section className="flex flex-col gap-2 rounded-carte bg-accent-subtle p-6">
          <span className="text-sm font-semibold uppercase text-accent-fonce">Préparation validée · {heureLocale(prep.quand)}</span>
          <span className="text-[36px] font-bold leading-[44px]">{fr(prep.volumeMl, D.volumeMl)} mL <span className="text-lg font-medium">à {fr(prep.debitMlS, D.debitMlS)} mL/s</span></span>
          <span>{produit?.nom ?? ''}</span>
          <span className="text-[13px] text-info">par {prep.par.nom}</span>
        </section>
        <div className="grow" />
        <Bouton grand disabled={!heure || v === null || q === null || !peut(moi.role, 'enregistrer_injection')}
          onClick={() => (refus.length > 0 ? setConfirmer(true) : enregistrer(false))}>
          Enregistrer l'injection
        </Bouton>
      </aside>
      {confirmer && (
        <Dialogue surtitre="AVIS DÉFAVORABLE" titre="Le radiologue a refusé avant l'injection"
          actions={<>
            <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>Revenir</Bouton>
            <Bouton variante="danger" disabled={!motifRefus.trim()} onClick={() => enregistrer(true)}>Injecté malgré l'avis</Bouton>
          </>}>
          {refus.map((r) => <span key={cle(r)} className="font-semibold">{r.titre}</span>)}
          <p>La mention « injecté malgré l'avis défavorable » sera tracée.</p>
          <Champ libelle="Motif de la décision" value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)} />
        </Dialogue>
      )}
    </div>
  );
}

// ---------- Clôture ----------

function Cloture({ examen, moi, appliquer, surAvis, surFiche }:
  { examen: Examen; moi: Auteur; appliquer: Appliquer; surAvis: () => void; surFiche: () => void }) {
  const [incident, setIncident] = useState('');
  const [lotComplement, setLotComplement] = useState(examen.injection?.lot ?? '');
  const [peremptionComplement, setPeremptionComplement] = useState(examen.injection?.peremption ?? '');
  const [calibreComplement, setCalibreComplement] = useState(examen.dossier.calibre ?? '');
  const attente = examen.statut !== 'annule' ? avisEnAttente(examen) : [];
  const revisables = examen.statut !== 'annule' ? avisRevisables(examen) : [];
  const obstacles = obstaclesCloture(examen);
  const cloture = examen.statut === 'cloture';
  const conditions: { titre: string; detail: string; ok: boolean }[] = [
    { titre: 'Préparation validée', ok: !!examen.preparation,
      detail: examen.preparation ? `${fr(examen.preparation.volumeMl, D.volumeMl)} mL à ${fr(examen.preparation.debitMlS, D.debitMlS)} mL/s · ${heureLocale(examen.preparation.quand)} · ${examen.preparation.par.nom}` : 'À faire' },
    { titre: 'Injection enregistrée', ok: !!examen.injection,
      detail: examen.injection ? `${fr(examen.injection.volumeMl, D.volumeMl)} mL à ${fr(examen.injection.debitMlS, D.debitMlS)} mL/s · ${heureLocale(examen.injection.heure)}${examen.injection.lot || examen.complementInjection?.lot ? ` · lot ${examen.injection.lot ?? examen.complementInjection?.lot}` : ' · lot non renseigné'}` : 'À faire' },
    { titre: 'Avis du radiologue', ok: attente.length === 0,
      detail: attente.length ? `En attente pour : ${attente.map((x) => `« ${x.titre} »`).join(', ')}` : examen.avis.length ? `${examen.avis.length} avis enregistré(s)` : 'Aucun avis requis' },
    { titre: 'Incidents', ok: true, detail: examen.incidents.length ? examen.incidents.map((i) => i.texte).join(' · ') : 'Aucun incident signalé' },
  ];
  return (
    <div className="flex min-h-0 grow flex-col gap-6 lg:flex-row">
      <div className="flex min-w-0 grow flex-col gap-4 lg:overflow-y-auto">
        <Carte>
          <h1 className="mb-2 text-[28px] font-bold leading-9">{cloture ? 'Examen clôturé' : 'Avant de clôturer'}</h1>
          {conditions.map((c) => {
            const g = GRAVITES[c.ok ? 'valide' : 'attention'];
            return (
              <div key={c.titre} className="flex items-start gap-4 border-t border-bordure py-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${g.fond} ${g.texte}`}><Icone nom={c.ok ? 'coche' : 'triangle'} className="h-4 w-4" /></span>
                <span className="flex grow flex-col"><span className="font-semibold">{c.titre}</span><span className="text-sm text-texte-secondaire">{c.detail}</span></span>
                <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${g.fond} ${g.texte}`}>{c.ok ? 'OK' : 'En attente'}</span>
              </div>
            );
          })}
          {obstacles.length > 0 && examen.statut === 'injecte' && <Bandeau niveau="bloquant" titre="Clôture impossible">{obstacles.join(' ')}</Bandeau>}
        </Carte>
        <Carte titre="Journal">
          <ol className="flex flex-col">
            {examen.journal.map((j, i) => (
              <li key={i} className="flex gap-4 py-2">
                <span className="w-[150px] shrink-0 whitespace-nowrap font-semibold">{dateHeure(j.quand)}</span>
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
                <span className="flex flex-col"><span className="font-medium">{j.detail}</span><span className="text-[13px] text-texte-secondaire">{j.par.nom}</span></span>
              </li>
            ))}
          </ol>
        </Carte>
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[400px]">
        <Carte titre="Actions">
          <div className="flex flex-col gap-2.5">
            {examen.dossier.parcoursActualise && examen.statut === 'injecte' && examen.injection && !examen.complementInjection && (!examen.injection.lot || !examen.injection.peremption || !examen.dossier.calibre) && (
              <form className="flex flex-col gap-2" onSubmit={(ev) => { ev.preventDefault(); appliquer((e) => completerInjection(e, { lot: lotComplement, peremption: peremptionComplement, calibre: calibreComplement }, moi, maintenant()), 'Informations complétées.'); }}>
                <Champ libelle="Numéro de lot" value={lotComplement} disabled={!!examen.injection.lot} onChange={(e) => setLotComplement(e.target.value)} />
                <Champ libelle="Péremption" type="date" value={peremptionComplement} disabled={!!examen.injection.peremption} onChange={(e) => setPeremptionComplement(e.target.value)} />
                <Champ libelle="Calibre du cathéter" value={calibreComplement} disabled={!!examen.dossier.calibre} onChange={(e) => setCalibreComplement(e.target.value)} />
                <Bouton variante="secondaire" type="submit" disabled={!lotComplement.trim() || !peremptionComplement || !calibreComplement.trim()}>Enregistrer le complément</Bouton>
              </form>
            )}
            {(attente.length + revisables.length) > 0 && <Bouton variante="secondaire" icone="utilisateur" onClick={surAvis}>Recueillir l'avis du radiologue</Bouton>}
            <Bouton variante="secondaire" icone="imprimante" onClick={surFiche}>Fiche d'injection</Bouton>
            {examen.statut !== 'annule' && peut(moi.role, 'ajouter_incident') && (
              <form className="flex flex-col gap-2 pt-2" onSubmit={(ev) => {
                ev.preventDefault();
                appliquer((e) => ajouterIncident(e, incident, moi, maintenant()), 'Incident enregistré.').then((ok) => ok && setIncident(''));
              }}>
                <Champ libelle="Signaler un incident" value={incident} onChange={(e) => setIncident(e.target.value)} placeholder="Extravasation, réaction…" />
                <Bouton variante="secondaire" type="submit" disabled={!incident.trim()}>Enregistrer l'incident</Bouton>
              </form>
            )}
          </div>
        </Carte>
        {examen.mode === 'urgence' && attente.length > 0 && !obstacles.length && (
          <Bandeau niveau="info">Urgence : l'avis du radiologue peut être ajouté après la clôture. Seule une grossesse possible bloque la clôture (Q24).</Bandeau>
        )}
        <div className="grow" />
        {!cloture && (
          <Bouton grand disabled={obstacles.length > 0 || !peut(moi.role, 'cloturer')}
            onClick={() => appliquer((e) => cloturer(e, moi, maintenant()), 'Examen clôturé.')}>
            Clôturer l'examen
          </Bouton>
        )}
      </aside>
    </div>
  );
}

// ---------- Avis du radiologue ----------

function AvisRadiologue({ depot, examen, appliquer, retour, suite }:
  { depot: Depot; examen: Examen; appliquer: Appliquer; retour: () => void; suite: Vue }) {
  const [radiologue, setRadiologue] = useState<Compte | null>(null);
  const aAviser = useMemo(() => {
    const attente = avisEnAttente(examen);
    return [...attente, ...avisRevisables(examen).filter((a) => !attente.includes(a))];
  }, [examen]);
  const [cochees, setCochees] = useState<Set<string>>(() => new Set(aAviser.map(cle)));
  const [decision, setDecision] = useState<'accord' | 'refus' | null>(null);
  const [commentaire, setCommentaire] = useState('');

  if (!radiologue) {
    return <ChoixCompteEtPin depot={depot} motif="avis" roleAttendu="radiologue" titre="Avis du radiologue : identification"
      surSucces={setRadiologue} surAnnuler={retour} libelleValider="Confirmer mon identité" />;
  }
  const enregistrer = () => decision && appliquer((e) => enregistrerAvis(e, {
    decision, commentaire, alertes: aAviser.filter((a) => cochees.has(cle(a))),
  }, auteurDe(radiologue), maintenant()), 'Avis enregistré.', suite);

  return (
    <section className="flex min-h-0 grow flex-col gap-5 overflow-y-auto rounded-carte bg-surface p-8 shadow-carte">
      <h1 className="text-[28px] font-bold leading-9">Avis de {radiologue.nom}</h1>
      <div className="flex flex-col gap-2">
        <Libelle>Alertes concernées</Libelle>
        {aAviser.map((a) => (
          <label key={cle(a)} className={`flex min-h-12 items-start gap-3 rounded-champ p-3 ${GRAVITES[a.gravite].fond}`}>
            <input type="checkbox" className="mt-1 h-6 w-6 accent-accent" checked={cochees.has(cle(a))}
              onChange={(ev) => setCochees((c) => { const n = new Set(c); if (ev.target.checked) n.add(cle(a)); else n.delete(cle(a)); return n; })} />
            <span className="flex flex-col">
              <span className={`text-[13px] font-semibold ${GRAVITES[a.gravite].texte}`}>{GRAVITES[a.gravite].mot}</span>
              <span className="font-semibold">{a.titre}</span>
              <span className="text-sm text-info">Règle : {a.regle} · Source : {a.source}</span>
            </span>
          </label>
        ))}
        {aAviser.length === 0 && <p className="text-texte-secondaire">Aucune alerte n'attend d'avis.</p>}
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-texte-secondaire">Décision</legend>
        <div className="flex max-w-2xl gap-4">
          {(['accord', 'refus'] as const).map((d) => {
            const actif = decision === d;
            const style = d === 'accord' ? (actif ? 'border-2 border-valide bg-valide-subtle text-valide' : '') : (actif ? 'border-2 border-bloquant bg-bloquant-subtle text-bloquant-texte' : '');
            return (
              <button key={d} type="button" aria-pressed={actif} onClick={() => setDecision(d)}
                className={`flex h-20 flex-1 items-center justify-center gap-2.5 rounded-carte text-xl font-semibold ${style || 'border-[1.5px] border-bordure bg-surface hover:bg-page'}`}>
                <Icone nom={d === 'accord' ? 'coche' : 'croix'} className={`h-6 w-6 ${d === 'accord' ? 'text-valide' : 'text-bloquant'}`} />
                {d === 'accord' ? 'Accord' : 'Refus'}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex max-w-2xl flex-col gap-2">
        <Libelle htmlFor="commentaire">Commentaire {decision === 'refus' ? '(obligatoire en cas de refus)' : '(facultatif)'}</Libelle>
        <textarea id="commentaire" rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)}
          className="resize-none rounded-champ border-[1.5px] border-bordure px-4 py-3 outline-none focus:border-2 focus:border-accent" />
      </div>
      <div className="flex max-w-2xl gap-3">
        <Bouton variante="secondaire" onClick={retour}>Annuler</Bouton>
        <Bouton className="grow" disabled={!decision || cochees.size === 0} onClick={enregistrer}>Enregistrer l'avis</Bouton>
      </div>
    </section>
  );
}

// ---------- Fiche d'injection ----------

function Fiche({ examen, config }: { examen: Examen; config: ConfigClinique }) {
  const fiche = useMemo(() => construireFiche(examen, config, maintenant()), [examen, config]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3 print:hidden">
        <Bouton icone="imprimante" onClick={() => window.print()}>Imprimer / enregistrer en PDF</Bouton>
      </div>
      <FicheInjection fiche={fiche} />
    </div>
  );
}

