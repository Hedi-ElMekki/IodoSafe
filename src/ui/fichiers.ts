// Téléchargement et lecture de fichiers locaux (exports, imports). Rien ne passe par le réseau.

/** Propose le fichier au téléchargement (dossier « Téléchargements » de la tablette). */
export function telecharger(nom: string, contenu: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  URL.revokeObjectURL(url);
}

/** Ouvre le sélecteur de fichier et renvoie le texte choisi (null si annulé). */
export function choisirFichier(accept: string): Promise<string | null> {
  return new Promise((resoudre) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => resoudre(input.files?.[0] ? await input.files[0].text() : null);
    input.oncancel = () => resoudre(null);
    input.click();
  });
}
