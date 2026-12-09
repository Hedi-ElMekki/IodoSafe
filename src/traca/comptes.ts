// Comptes locaux, rôles et PIN (choix phase 1, Q2 et Q27).
// - Trois rôles : le manipulateur saisit et valide, le radiologue donne son avis (y compris après
//   coup), le référent est le seul à modifier la configuration versionnée.
// - Le PIN (4 à 6 chiffres) n'est jamais stocké : on garde une empreinte PBKDF2 avec un sel propre
//   au compte (Web Crypto, disponible hors ligne). L'authentification serveur est prévue pour la
//   version suivante.

import { REGLAGES_TECHNIQUES as T } from './reglages-techniques';

export type Role = 'manipulateur' | 'radiologue' | 'referent';

export const LIBELLES_ROLE: Record<Role, string> = {
  manipulateur: 'Manipulateur',
  radiologue: 'Radiologue',
  referent: 'Référent',
};

export interface Compte {
  id: string;
  nom: string;
  role: Role;
  /** Sel et empreinte du PIN, en base 64. */
  sel: string;
  empreinte: string;
  iterations: number;
  actif: boolean;
  creeLe: string;
  /** Compte fictif créé au premier lancement (PIN publiés dans le README). */
  demo: boolean;
  /** Essais ratés consécutifs, et fin de l'attente imposée (ISO) après trop d'échecs. */
  echecs: number;
  attenteJusqua: string | null;
}

/** Qui a fait quoi : copié dans chaque trace, pour qu'elle reste lisible même si le compte change. */
export interface Auteur {
  id: string;
  nom: string;
  role: Role;
}

export const auteurDe = (c: Compte): Auteur => ({ id: c.id, nom: c.nom, role: c.role });

export type Action =
  | 'saisir_examen'
  | 'valider_preparation'
  | 'enregistrer_injection'
  | 'ajouter_incident'
  | 'cloturer'
  | 'annuler'
  | 'avis_radiologue'
  | 'exporter'
  | 'modifier_config'
  | 'modifier_config_clinique'
  | 'gerer_comptes'
  | 'restaurer'
  | 'purger';

/**
 * Droits par rôle. Le radiologue peut tout ce que fait le manipulateur, plus l'avis médical (§10.4).
 * Le référent gère la configuration, les comptes, la restauration et la purge, mais ne réalise pas
 * d'examen (Q27 : rôle de paramétrage).
 */
const DROITS: Record<Role, readonly Action[]> = {
  manipulateur: ['saisir_examen', 'valider_preparation', 'enregistrer_injection', 'ajouter_incident', 'cloturer', 'annuler', 'exporter'],
  radiologue: [
    'saisir_examen', 'valider_preparation', 'enregistrer_injection', 'ajouter_incident', 'cloturer', 'annuler', 'exporter',
    'avis_radiologue', 'modifier_config_clinique',
  ],
  referent: ['exporter', 'modifier_config', 'gerer_comptes', 'restaurer', 'purger'],
};

export const peut = (role: Role, action: Action): boolean => DROITS[role].includes(action);

/** Lève une erreur lisible si le rôle n'a pas le droit (garde des fonctions de traçabilité). */
export function exigerDroit(auteur: Auteur, action: Action): void {
  if (!peut(auteur.role, action)) throw new ErreurDroit(`${LIBELLES_ROLE[auteur.role]} : action « ${action} » non autorisée.`);
}

export class ErreurDroit extends Error {
  override name = 'ErreurDroit';
}

/** PIN valide : 4 à 6 chiffres (Q27). */
export const PIN_VALIDE = /^\d{4,6}$/;

// ---------- Empreinte du PIN ----------

function sousCrypto(): SubtleCrypto {
  // Web Crypto n'existe que dans un « contexte sécurisé » (https ou localhost) : voir README.
  if (!globalThis.crypto?.subtle) {
    throw new Error("Chiffrement indisponible : ouvrir l'application en https ou sur localhost.");
  }
  return globalThis.crypto.subtle;
}

const versBase64 = (o: Uint8Array) => btoa(String.fromCharCode(...o));
const depuisBase64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

async function deriver(pin: string, sel: Uint8Array, iterations: number): Promise<Uint8Array> {
  const s = sousCrypto();
  const cle = await s.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel as BufferSource, iterations }, cle, T.bitsEmpreinte);
  return new Uint8Array(bits);
}

/** Calcule sel et empreinte d'un nouveau PIN. */
export async function empreinteDuPin(pin: string): Promise<Pick<Compte, 'sel' | 'empreinte' | 'iterations'>> {
  if (!PIN_VALIDE.test(pin)) throw new Error('Le PIN doit comporter 4 à 6 chiffres.');
  const sel = globalThis.crypto.getRandomValues(new Uint8Array(T.octetsSel));
  const iterations = T.iterationsPbkdf2;
  return { sel: versBase64(sel), empreinte: versBase64(await deriver(pin, sel, iterations)), iterations };
}

/** Compare deux suites d'octets en temps constant (ne révèle pas où elles diffèrent). */
function egales(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function pinCorrect(compte: Pick<Compte, 'sel' | 'empreinte' | 'iterations'>, pin: string): Promise<boolean> {
  if (!PIN_VALIDE.test(pin)) return false;
  const calcule = await deriver(pin, depuisBase64(compte.sel), compte.iterations);
  return egales(calcule, depuisBase64(compte.empreinte));
}

// ---------- Vérification avec attente après échecs ----------

export type ResultatPin =
  | { ok: true; compte: Compte }
  | { ok: false; raison: 'inactif' | 'attente' | 'pin_faux'; compte: Compte; message: string };

/**
 * Vérifie un PIN et renvoie le compte mis à jour (compteur d'échecs, attente) : l'appelant l'enregistre.
 * L'attente ne touche que ce compte : un collègue peut toujours se connecter (urgence).
 */
export async function verifierPin(compte: Compte, pin: string, maintenant: Date): Promise<ResultatPin> {
  if (!compte.actif) return { ok: false, raison: 'inactif', compte, message: 'Compte désactivé.' };
  if (compte.attenteJusqua && new Date(compte.attenteJusqua) > maintenant) {
    const s = Math.ceil((new Date(compte.attenteJusqua).getTime() - maintenant.getTime()) / 1000);
    return { ok: false, raison: 'attente', compte, message: `Trop d'essais : réessayer dans ${s} s.` };
  }
  if (await pinCorrect(compte, pin)) return { ok: true, compte: { ...compte, echecs: 0, attenteJusqua: null } };
  const echecs = compte.echecs + 1;
  const bloque = echecs >= T.essaisAvantAttente;
  const maj: Compte = {
    ...compte,
    echecs: bloque ? 0 : echecs,
    attenteJusqua: bloque ? new Date(maintenant.getTime() + T.attenteApresEchecsS * 1000).toISOString() : null,
  };
  return {
    ok: false,
    raison: 'pin_faux',
    compte: maj,
    message: bloque
      ? `PIN incorrect. Trop d'essais : attendre ${T.attenteApresEchecsS} s.`
      : `PIN incorrect (${T.essaisAvantAttente - echecs} essai(s) avant une attente).`,
  };
}

export async function nouveauCompte(
  infos: { nom: string; role: Role; pin: string; demo?: boolean },
  maintenant: string,
): Promise<Compte> {
  const nom = infos.nom.trim();
  if (!nom) throw new Error('Le nom est obligatoire.');
  return {
    id: globalThis.crypto.randomUUID(),
    nom,
    role: infos.role,
    ...(await empreinteDuPin(infos.pin)),
    actif: true,
    creeLe: maintenant,
    demo: infos.demo ?? false,
    echecs: 0,
    attenteJusqua: null,
  };
}

/**
 * Trois comptes fictifs créés au premier lancement (Q27). Leurs PIN sont publiés dans le README :
 * ils ne protègent rien, ils servent à la démonstration.
 */
export const COMPTES_DEMO: ReadonlyArray<{ nom: string; role: Role; pin: string }> = [
  { nom: 'Manipulateur Démo', role: 'manipulateur', pin: '1111' },
  { nom: 'Radiologue Démo', role: 'radiologue', pin: '2222' },
  { nom: 'Référent Démo', role: 'referent', pin: '3333' },
];
