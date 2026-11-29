// Parcours complet de démonstration dans Chromium sans affichage, captures à chaque écran.
import puppeteer from 'puppeteer-core';

const [largeur, hauteur, dossier] = [Number(process.argv[2] ?? 1194), Number(process.argv[3] ?? 834), process.argv[4] ?? 'shots'];
const navigateur = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await navigateur.newPage();
await page.setViewport({ width: largeur, height: hauteur });
const erreurs = [];
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(String(e)));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const capture = async (nom) => { await pause(300); await page.screenshot({ path: `${dossier}/${String(++n).padStart(2, '0')}-${nom}.png` }); };
const attendreTexte = (t) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 8000 }, t);
async function cliquer(texte, n = 0) {
  const ok = await page.evaluate((texte, n) => {
    const els = [...document.querySelectorAll('button, a')].filter((e) => e.innerText.trim().includes(texte) && !e.disabled);
    if (!els[n]) return false;
    els[n].scrollIntoView({ block: 'center' });
    els[n].click();
    return true;
  }, texte, n);
  if (!ok) throw new Error(`Bouton introuvable : ${texte}`);
  await pause(250);
}
async function remplir(libelle, valeur) {
  const id = await page.evaluate((libelle) => [...document.querySelectorAll('label')].find((l) => l.innerText.trim().toLowerCase().startsWith(libelle.toLowerCase()))?.htmlFor, libelle);
  if (!id) throw new Error(`Champ introuvable : ${libelle}`);
  await page.click(`[id="${id}"]`, { clickCount: 3 });
  await page.type(`[id="${id}"]`, valeur);
}
/** Répond Non / Oui à un antécédent (groupe aria-label). */
async function repondre(groupe, reponse) {
  await page.evaluate((groupe, reponse) => {
    const g = [...document.querySelectorAll('[role=group]')].find((x) => x.getAttribute('aria-label').startsWith(groupe));
    [...g.querySelectorAll('button')].find((b) => b.innerText.trim() === reponse).click();
  }, groupe, reponse);
}

try {
  await page.goto('http://localhost:4317/', { waitUntil: 'networkidle0' });
  await page.evaluate(() => indexedDB.deleteDatabase('iodosafe-2'));
  await page.reload({ waitUntil: 'networkidle0' });
  await attendreTexte('Qui utilise IodoSafe');
  await capture('connexion');
  await cliquer('Manipulateur Démo');
  await page.keyboard.type('1111');
  await capture('connexion-pin');
  await page.keyboard.press('Enter');
  await attendreTexte('Nouvel examen');
  await capture('accueil');
  await remplir("Numéro d'examen", '254221');
  await cliquer('Commencer la saisie');
  await attendreTexte('Fonction rénale');
  await capture('saisie-vide');
  await remplir('Âge', '67');
  await remplir('Poids', '74');
  await repondre('Sexe', 'Femme');
  await cliquer('Produit à 370');
  await cliquer('18G');
  await cliquer('Pli du coude');
  for (const g of ['Réaction', 'Asthme', 'Maladie cardiaque', 'Autres allergies', 'Pathologie thyroïdienne', 'Insuffisance cardiaque', 'Insuffisance rénale aiguë', 'Dialyse', 'Metformine', 'Grossesse']) await repondre(g, 'Non');
  await repondre('Pathologie rénale', 'Oui');
  await repondre('Traitement anticoagulant', 'Oui');
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture('saisie-remplie');
  await cliquer('Pourquoi cette dose');
  await capture('saisie-pourquoi');
  await cliquer('Vérifier la saisie');
  await attendreTexte('Vérifier la saisie');
  await capture('verification');
  await cliquer('Continuer vers la validation');
  await attendreTexte('Garder la proposition');
  await capture('validation');
  await cliquer('Valider la préparation');
  await pause(1500);
  console.log('APRES VALIDER:', (await page.evaluate(() => document.body.innerText)).slice(0, 400));
  await attendreTexte("Enregistrer l'injection");
  await capture('injection');
  await remplir('Numéro de lot', '24A117');
  await cliquer("Enregistrer l'injection", 0);
  await attendreTexte('Avant de clôturer');
  await capture('cloture');
  await cliquer("Recueillir l'avis du radiologue");
  await attendreTexte('identification');
  await page.keyboard.type('2222');
  await page.keyboard.press('Enter');
  await attendreTexte('Avis de Radiologue');
  await cliquer('Accord');
  await capture('avis');
  await cliquer("Enregistrer l'avis");
  await attendreTexte('Avant de clôturer');
  await capture('cloture-apres-avis');
  await cliquer("Clôturer l'examen");
  await attendreTexte('Examen clôturé');
  await capture('cloture-faite');
  await cliquer("Fiche d'injection");
  await attendreTexte('Imprimer');
  await capture('fiche');
  await page.click('[aria-label="Retour"]'); await pause(200);
  await page.click('[aria-label="Retour"]'); await pause(300);
  await cliquer('Historique');
  await attendreTexte('Exporter CSV');
  await capture('historique');
  await cliquer('Paramètres');
  await attendreTexte('Configuration');
  await capture('parametres');
  console.log('PARCOURS OK');
} catch (e) {
  console.log('ÉCHEC :', e.message);
  console.log((await page.evaluate(() => document.body.innerText)).slice(0, 900));
  await capture('echec');
} finally {
  console.log('Erreurs console :', JSON.stringify(erreurs));
  await navigateur.close();
}
