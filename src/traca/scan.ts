// Lecture d'un code-barres ou d'un QR code par la caméra (Q30) : numéro d'examen sur l'étiquette,
// numéro de lot sur la boîte. Bibliothèque libre (ZXing), chargée seulement au premier scan et mise
// en cache par la PWA : fonctionne hors ligne. Jamais obligatoire : la saisie manuelle reste possible.

export interface ScanEnCours {
  arreter: () => void;
}

/**
 * Démarre la caméra arrière dans l'élément vidéo et appelle `surLecture` au premier code lu (le scan
 * s'arrête alors de lui-même). Lève une erreur lisible si la caméra est absente ou refusée.
 */
export async function demarrerScan(video: HTMLVideoElement, surLecture: (texte: string) => void): Promise<ScanEnCours> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Caméra indisponible sur cet appareil (ou page non sécurisée) : saisir le numéro à la main.');
  }
  const { BrowserMultiFormatReader } = await import('@zxing/browser');
  const lecteur = new BrowserMultiFormatReader();
  let fini = false;
  // Le premier code peut être lu avant que la caméra ait fini de démarrer : on arrête alors dès que
  // les contrôles sont disponibles.
  let controles: { stop: () => void } | null = null;
  try {
    controles = await lecteur.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (resultat) => {
      if (resultat && !fini) {
        fini = true;
        controles?.stop();
        surLecture(resultat.getText().trim());
      }
    });
    if (fini) controles.stop();
    const c = controles;
    return { arreter: () => { fini = true; c.stop(); } };
  } catch (e) {
    const nom = (e as Error).name;
    if (nom === 'NotAllowedError') throw new Error('Accès à la caméra refusé : saisir le numéro à la main.');
    if (nom === 'NotFoundError') throw new Error('Aucune caméra trouvée : saisir le numéro à la main.');
    throw new Error(`Scan impossible (${(e as Error).message}) : saisir le numéro à la main.`);
  }
}
