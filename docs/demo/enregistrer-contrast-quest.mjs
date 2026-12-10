// Vidéo de démonstration IodoSafe : parcours complet, légendes à l'écran, clics mis en évidence.
import puppeteer from 'puppeteer-core';

const SORTIE = process.argv[2] ?? 'demo.webm';
const navigateur = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--lang=fr-FR'], env: { ...process.env, LANG: 'fr_FR.UTF-8', LANGUAGE: 'fr_FR:fr', LC_ALL: 'fr_FR.UTF-8' } });
await (await navigateur.pages())[0]?.close();
const page = await navigateur.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await page.setExtraHTTPHeaders({ 'Accept-Language': 'fr-FR,fr' });
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(String(e)));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Calque de légendes, de carte titre et de surbrillance des clics (réinjecté après chaque rechargement).
async function calque() {
  await page.evaluate(() => {
    if (document.getElementById('demo-calque')) return;
    const st = document.createElement('style');
    st.textContent = `
      .lg\\:h-screen{height:calc(100vh - 76px)!important;min-height:0!important}
      /* Vidéo seulement : le bandeau « prototype » est masqué (le caractère prototype est dit à l'oral et sur la carte finale). */
      div.bg-bloquant.text-center{display:none!important}
      #demo-legende{position:fixed;left:0;right:0;bottom:0;height:76px;z-index:99999;background:#3F4687;color:#fff;
        font:600 22px Montserrat,sans-serif;display:flex;gap:14px;align-items:center;justify-content:center;white-space:nowrap}
      #demo-legende b{background:#fff;color:#3F4687;border-radius:999px;padding:2px 12px}
      #demo-carte{position:fixed;inset:0;z-index:100000;background:#3F4687;color:#fff;display:flex;flex-direction:column;
        align-items:center;justify-content:center;gap:16px;font-family:Montserrat,sans-serif;transition:opacity .5s}
      #demo-carte h1{font-size:64px;margin:0;font-weight:700} #demo-carte p{font-size:26px;margin:0;opacity:.9}
      .demo-anneau{position:fixed;z-index:99998;border:4px solid #C8622B;border-radius:18px;pointer-events:none;transition:opacity .4s}`;
    document.head.appendChild(st);
    const d = document.createElement('div');
    d.id = 'demo-calque';
    document.body.appendChild(d);
  });
}
async function legende(num, texte) {
  await calque();
  await page.evaluate((num, texte) => {
    let l = document.getElementById('demo-legende');
    if (!l) { l = document.createElement('div'); l.id = 'demo-legende'; document.body.appendChild(l); }
    l.innerHTML = num ? `<b>${num}</b>${texte}` : texte;
  }, num, texte);
}
async function carte(titre, sousTitre, ms) {
  await calque();
  await page.evaluate((titre, sousTitre) => {
    const c = document.createElement('div');
    c.id = 'demo-carte';
    c.innerHTML = `<h1>${titre}</h1><p>${sousTitre}</p>`;
    document.body.appendChild(c);
  }, titre, sousTitre);
  await pause(ms);
  await page.evaluate(() => { const c = document.getElementById('demo-carte'); c.style.opacity = '0'; setTimeout(() => c.remove(), 500); });
  await pause(500);
}
/** Entoure l'élément, attend, puis clique (on voit ce qui est touché). */
async function cliquer(texte, attente = 500) {
  const ok = await page.evaluate((texte) => {
    const el = [...document.querySelectorAll('button, a')].find((e) => e.innerText.trim().includes(texte) && !e.disabled);
    if (!el) return false;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    window.__cible = el;
    return true;
  }, texte);
  if (!ok) throw new Error(`Bouton introuvable : ${texte}`);
  await pause(250);
  await page.evaluate(() => {
    const r = window.__cible.getBoundingClientRect();
    const a = document.createElement('div');
    a.className = 'demo-anneau';
    Object.assign(a.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
    document.body.appendChild(a);
    setTimeout(() => { a.style.opacity = '0'; setTimeout(() => a.remove(), 400); }, 450);
  });
  await pause(450);
  await page.evaluate(() => window.__cible.click());
  await pause(attente);
}
async function taper(libelle, valeur) {
  const id = await page.evaluate((libelle) => [...document.querySelectorAll('label')].find((l) => l.innerText.trim().toLowerCase().startsWith(libelle.toLowerCase()))?.htmlFor, libelle);
  if (!id) throw new Error(`Champ introuvable : ${libelle}`);
  await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'nearest', behavior: 'smooth' }), id);
  await pause(200);
  await page.click(`[id="${id}"]`);
  await page.type(`[id="${id}"]`, valeur, { delay: 110 });
  await pause(300);
}
async function repondre(groupe, reponse, attente = 120) {
  await page.evaluate((groupe, reponse) => {
    const g = [...document.querySelectorAll('[role=group]')].find((x) => x.getAttribute('aria-label').startsWith(groupe));
    g.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    [...g.querySelectorAll('button')].find((b) => b.innerText.trim() === reponse).click();
  }, groupe, reponse);
  await pause(attente);
}
const attendreTexte = (t) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 8000 }, t);
async function defiler(selecteur, y) {
  await page.evaluate((selecteur, y) => {
    const el = [...document.querySelectorAll(selecteur)].find((e) => e.scrollHeight > e.clientHeight + 10);
    (el ?? document.scrollingElement).scrollTo({ top: y, behavior: 'smooth' });
  }, selecteur, y);
}

// Préparation (hors enregistrement) : Chromium utilise un profil temporaire vide.
await page.goto(process.env.IODOSAFE_DEMO_URL ?? 'http://localhost:4317/', { waitUntil: 'networkidle0' });
await attendreTexte('Qui utilise IodoSafe');
await calque();

// Enregistreur en pleine résolution (pixels réels ×2) : images horodatées, assemblées ensuite par ffmpeg.
const fs = await import('node:fs');
const DOSSIER = SORTIE + '.images';
fs.mkdirSync(DOSSIER);
const cdp = await page.createCDPSession();
const images = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const nom = `${DOSSIER}/${String(images.length).padStart(6, '0')}.jpg`;
  fs.writeFileSync(nom, Buffer.from(data, 'base64'));
  images.push({ nom, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 3200, maxHeight: 1800, everyNthFrame: 1 });
const enregistreur = {
  async stop() {
    await cdp.send('Page.stopScreencast');
    const fin = Date.now() / 1000;
    const lignes = images.map((im, i) => `file '${im.nom}'\nduration ${((images[i + 1]?.t ?? fin) - im.t).toFixed(4)}`);
    lignes.push(`file '${images[images.length - 1].nom}'`);
    fs.writeFileSync(`${DOSSIER}/liste.txt`, lignes.join('\n'));
    console.log('images :', images.length);
  },
};
try {
  await carte('IodoSafe', 'Cas 4 du professeur adapté · données complémentaires fictives', 5500);

  await legende('1', 'Connexion : on choisit son compte, puis son PIN');
  await pause(900);
  await cliquer('Manipulateur Démo', 500);
  await page.keyboard.type('1111', { delay: 220 });
  await pause(400);
  await cliquer('Se connecter', 900);
  await attendreTexte('Nouvel examen');

  await legende('2', "Nouvel examen : numéro d'examen, jamais le nom du patient");
  await pause(600);
  await taper("Numéro d'examen", 'CAS-04-DEMO');
  await cliquer('Urgence', 600);
  await cliquer('Commencer la saisie', 900);
  await attendreTexte('Fonction rénale');

  await legende('3', 'Saisie : la proposition se recalcule à chaque frappe');
  await pause(900);
  await taper('Âge', '55');
  await taper('Poids', '70');
  await repondre('Sexe', 'Homme', 500);
  await legende('3', 'Cas 4 adapté : âge 55 ans et poids 70 kg choisis pour la démo');
  await pause(3200);
  await pause(300);
  await legende('3', 'Simulation : clairance 29 supposée calculée par Cockcroft-Gault');
  await taper('Clairance de la créatinine', '29');
  await page.evaluate(() => {
    const l = [...document.querySelectorAll('label')].find((x) => x.textContent.includes('Je confirme que cette clairance'));
    if (!l) throw new Error('Confirmation de la méthode introuvable');
    l.querySelector('input').click();
  });
  await pause(4800);
  await legende('3', 'DFGe indirect : estimation à partir de la créatinine reconstruite');
  await attendreTexte('DFGe indirect');
  await pause(4000);
  await cliquer('Produit à 370', 900);
  await legende('3', 'Examen abdominal du cas adapté ici au parcours de perfusion');
  await pause(1800);
  await cliquer('18G', 400);
  await cliquer('Pli du coude', 400);
  await repondre('Contraste iodé récent', 'Non');
  await legende('3', 'Antécédents : chaque question attend une réponse');
  for (const g of ['Réaction', 'Asthme', 'Maladie cardiaque', 'Autres allergies', 'Pathologie thyroïdienne', 'Insuffisance cardiaque']) await repondre(g, 'Non', 220);
  await repondre('Antécédent rénal', 'Non', 350);
  await repondre('Hypertension artérielle', 'Oui');
  await repondre('Diabète', 'Oui');
  for (const g of ['Insuffisance rénale aiguë', 'Dialyse']) await repondre(g, 'Non', 220);
  await repondre('Metformine', 'Oui', 600);
  await legende('3', 'Clairance < 30 et metformine : précaution à valider avec le médecin');
  await attendreTexte('Clairance basse et metformine');
  await pause(4200);
  await repondre('Traitement anticoagulant', 'Non', 600);
  await repondre('Traitement bêtabloquant', 'Non');
  await defiler('div', 0);
  await pause(500);
  await legende('3', '« Pourquoi cette dose ? » : le calcul pas à pas');
  await cliquer('Pourquoi cette dose', 2600);
  await cliquer('Vérifier la saisie', 900);
  await attendreTexte('Vérifier la saisie');

  await legende('4', 'Vérification : récapitulatif, calcul et alertes avec leur source');
  await pause(2600);
  await page.evaluate(() => {
    const cible = [...document.querySelectorAll('aside span')].find((e) => e.textContent.trim() === 'Clairance basse et metformine — précaution');
    if (!cible) throw new Error('Alerte rouge introuvable à la vérification');
    cible.closest('div.flex.gap-3')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  await legende('4', 'Alerte rouge non bloquante : metformine 48 h et hydratation à discuter');
  await pause(8500);
  const alerteVisible = await page.evaluate(() => {
    const cible = [...document.querySelectorAll('aside span')].find((e) => e.textContent.trim() === 'Clairance basse et metformine — précaution');
    const carte = cible?.closest('div.flex.gap-3');
    const r = carte?.getBoundingClientRect();
    return !!r && r.top >= 0 && r.bottom <= innerHeight - 76 && carte.textContent.includes('hydratation');
  });
  if (!alerteVisible) throw new Error('Alerte rouge insuffisamment visible dans la vidéo');
  await cliquer('Continuer vers la validation', 900);
  await attendreTexte('Garder la proposition');

  await legende('5', 'Validation : garder la proposition ou la modifier (écart tracé)');
  await pause(2600);
  await cliquer('Valider la préparation', 1000);
  await attendreTexte("Enregistrer l'injection");

  await legende('6', 'Injection : préremplie, on ajoute le numéro de lot');
  await pause(1200);
  await taper('Numéro de lot', '24A117');
  await page.evaluate(() => {
    const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === 'Péremption');
    const el = l && document.getElementById(l.htmlFor);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '2030-12-31');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await pause(600);
  await cliquer("Enregistrer l'injection", 1000);
  await attendreTexte('Avant de clôturer');

  await legende('7', "Clôture : l'avis du radiologue reste à recueillir");
  await pause(2400);
  await cliquer("Recueillir l'avis du radiologue", 900);
  await attendreTexte('identification');
  await legende('7', 'Le radiologue signe avec son propre PIN');
  await pause(700);
  await page.keyboard.type('2222', { delay: 220 });
  await pause(300);
  await cliquer('Confirmer mon identité', 900);
  await attendreTexte('Avis de Radiologue');
  await legende('7', "Il donne son accord sur l'alerte concernée");
  await pause(900);
  await cliquer('Accord', 900);
  await cliquer("Enregistrer l'avis", 1200);
  await attendreTexte('Avant de clôturer');
  await legende('7', 'Toutes les conditions sont remplies');
  await pause(1500);
  await cliquer("Clôturer l'examen", 1200);
  await attendreTexte('Examen clôturé');
  await legende('7', 'Le journal garde qui a fait quoi, et quand');
  await defiler('div', 500);
  await pause(2000);

  await legende('8', "Fiche d'injection imprimable en PDF");
  await cliquer("Fiche d'injection", 1000);
  await pause(1500);
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'smooth' }));
  await pause(2200);

  await legende('9', 'Historique : retrouver le dossier et exporter les données');
  await page.evaluate(() => document.querySelector('button[aria-label=Retour]').click());
  await pause(900);
  await page.evaluate(() => document.querySelector('button[aria-label=Retour]').click());
  await attendreTexte('Nouvel examen');
  await cliquer('Historique', 1500);
  await attendreTexte('Historique');
  await legende('9', 'Historique : recherche, filtre, export CSV et sauvegarde JSON');
  await pause(4800);
  await cliquer('Paramètres', 1500);
  await legende('10', 'Paramètres : valeurs, sources et versions de configuration');
  await pause(3500);
  await cliquer('Protocoles d’examen', 1200);
  await legende('10', 'Sept protocoles configurables et identifiés comme à valider');
  await pause(5000);
  await cliquer('Règles cliniques', 1200);
  await legende('10', 'Règles cliniques : paramètres et limites du cathéter');
  await pause(5000);
  await carte('IodoSafe propose, le radiologue décide', 'Cas adapté : clairance informative · validation clinique nécessaire', 6500);
  if ((await page.evaluate(() => document.body.innerText)).includes('ConstraintError')) throw new Error('Erreur IndexedDB affichée à l’écran.');
  console.log('VIDEO OK');
} catch (e) {
  console.log('ÉCHEC :', e.message); process.exitCode = 1;
} finally {
  await enregistreur.stop();
  console.log('Erreurs page :', JSON.stringify(erreurs));
  await navigateur.close();
}
