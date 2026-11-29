// Bouton « Scanner l'étiquette » (Q30) : facultatif, la saisie manuelle reste toujours possible.
import { useEffect, useRef, useState } from 'react';
import { type ScanEnCours, demarrerScan } from '../traca/scan';
import { Bouton } from './kit';

export function ScanBouton({ surLecture, libelle = "Scanner l'étiquette" }: { surLecture: (t: string) => void; libelle?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!ouvert || !video.current) return;
    let scan: ScanEnCours | null = null;
    let actif = true;
    demarrerScan(video.current, (t) => { surLecture(t); setOuvert(false); })
      .then((s) => { if (actif) scan = s; else s.arreter(); })
      .catch((e: Error) => setErreur(e.message));
    return () => { actif = false; scan?.arreter(); };
  }, [ouvert, surLecture]);

  return (
    <>
      <Bouton variante="secondaire" icone="scanner" className="shrink-0 whitespace-nowrap" onClick={() => { setErreur(null); setOuvert(true); }}>
        {libelle}
      </Bouton>
      {ouvert && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/80 p-4">
          {erreur ? <p role="alert" className="rounded-champ bg-white p-4 text-bloquant-texte">✖ {erreur}</p>
            : <video ref={video} className="max-h-[60vh] w-full max-w-lg rounded-xl" muted playsInline />}
          <button type="button" onClick={() => setOuvert(false)} className="h-12 rounded-full bg-white px-6 font-semibold text-texte">
            Fermer (saisie manuelle)
          </button>
        </div>
      )}
    </>
  );
}
