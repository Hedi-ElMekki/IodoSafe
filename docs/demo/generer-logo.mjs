// Logo IodoSafe en PNG transparent, identique à l'en-tête de l'application (rond bleu + bouclier coché, Montserrat 600).
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';

const POLICE = 'data:font/woff2;base64,' + readFileSync('/home/hedi/Projects/iodosafe_2.0/node_modules/@fontsource/montserrat/files/montserrat-latin-600-normal.woff2').toString('base64');
const SORTIE = '/home/hedi/Projects/iodosafe_2.0/docs/presentation/logo';
const BOUCLIER = '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z M9 12l2 2 4-4"/>';

// Rond et bouclier en un seul SVG : bord lisse à toutes les tailles.
const rond = (d) => `<svg viewBox="0 0 48 48" width="${d}" height="${d}" style="flex:none;display:block">
  <circle cx="24" cy="24" r="24" fill="#326BF1"/>
  <g transform="translate(10.08 10.08) scale(1.16)" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${BOUCLIER}</g></svg>`;

const variantes = [
  // Icône seule (carrée), comme le rond de l'en-tête.
  { nom: 'IodoSafe-logo-icone', html: rond(512) },
  // Logo complet : rond + « IodoSafe » en texte foncé (fonds clairs).
  { nom: 'IodoSafe-logo', html: `<div style="display:flex;align-items:center;gap:48px">${rond(256)}<span style="font:600 150px Montserrat;color:#2D2D2D;letter-spacing:-1px">IodoSafe</span></div>` },
  // Logo complet en blanc (fonds foncés ou bleus).
  { nom: 'IodoSafe-logo-blanc', html: `<div style="display:flex;align-items:center;gap:48px">${rond(256)}<span style="font:600 150px Montserrat;color:#FFFFFF;letter-spacing:-1px">IodoSafe</span></div>` },
];

const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 1500, height: 600, deviceScaleFactor: 2 });
for (const v of variantes) {
  await p.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:Montserrat;font-weight:600;src:url('${POLICE}') format('woff2')}
    html,body{margin:0;background:transparent} #l{display:inline-flex;padding:12px}</style></head>
    <body><div id="l">${v.html}</div></body></html>`, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const el = await p.$('#l');
  await el.screenshot({ path: `${SORTIE}/${v.nom}.png`, omitBackground: true });
  console.log('ok', v.nom);
}
await b.close();
