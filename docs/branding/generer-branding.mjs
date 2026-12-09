// Identité visuelle IodoSafe : logos (SVG + PNG), icônes d'application, planche d'identité, affiches,
// bannières et charte graphique PDF. Tout part du logo et des jetons de l'application (tailwind.config.js) :
// rond bleu #326BF1, bouclier coché, Montserrat. L'application elle-même n'est pas modifiée.
// Lancer : PUPPETEER=/chemin/vers/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js node generer-branding.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const puppeteer = (await import(process.env.PUPPETEER ?? 'puppeteer-core')).default;
const RACINE = '/home/hedi/Projects/iodosafe_2.0';
const SORTIE = `${RACINE}/docs/branding`;
const TMP = join(tmpdir(), 'iodosafe-branding');
for (const d of ['logo', 'icones-app', 'affiches', 'reseaux', 'charte']) mkdirSync(`${SORTIE}/${d}`, { recursive: true });
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

// ---------- Jetons (repris de tailwind.config.js ; « Nuit » vient de l'ombre des cartes rgba(23,33,64)) ----------
const C = {
  bleu: '#326BF1', profond: '#2452C4', brume: '#EAF0FE', nuit: '#172140', abysse: '#0D1530',
  encre: '#2D2D2D', gris: '#686868', page: '#F4F5F7', bordure: '#E6E8EC', blanc: '#FFFFFF', ciel: '#8FB0F8',
  bloquant: '#D92D20', bloquantTexte: '#B42318', bloquantFond: '#FEF3F2',
  attention: '#B54708', attentionFond: '#FFFAEB', valide: '#067647', valideFond: '#ECFDF3', info: '#5A5A5A', infoFond: '#EEEFF1',
};

// ---------- Logo (identique à l'en-tête de l'application) ----------
const BOUCLIER = 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z M9 12l2 2 4-4';
const TRACES = {
  bouclier: BOUCLIER,
  utilisateur: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  scanner: 'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2 M8 7v10 M12 7v10 M17 7v10',
  eclair: 'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z',
  calendrier: 'M8 2v4 M16 2v4 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 10h18',
  coche: 'M20 6L9 17l-5-5',
  croix: 'M18 6L6 18 M6 6l12 12',
  triangle: 'M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3 M12 9v4 M12 17h.01',
  cercleAlerte: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 8v4 M12 16h.01',
  info: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 16v-4 M12 8h.01',
  horloge: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 6v6l4 2',
  imprimante: 'M6 9V2h12v7 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z',
  horsLigne: 'M12 20h.01 M8.5 16.43a5 5 0 0 1 7 0 M5 12.86a10 10 0 0 1 5.17-2.69 M19 12.86a10 10 0 0 0-2-1.52 M2 8.82a15 15 0 0 1 4.18-2.64 M22 8.82a15 15 0 0 0-11.29-3.76 M2 2l20 20',
};
const MOT = JSON.parse(readFileSync(`${SORTIE}/mot-iodosafe.json`, 'utf8'));

const ico = (nom, t = 24, coul = 'currentColor', ep = 2) =>
  `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="${coul}" stroke-width="${ep}" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block"><path d="${TRACES[nom]}"/></svg>`;

// Contenu du rond sur une grille de 48 (rond r = 24, bouclier 24 × 24 agrandi 1,16 ×, centré).
const rondInterne = (fond = C.bleu, trait = C.blanc) =>
  `<circle cx="24" cy="24" r="24" fill="${fond}"/><g transform="translate(10.08 10.08) scale(1.16)" fill="none" stroke="${trait}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${BOUCLIER}"/></g>`;

// Logo horizontal, proportions de l'en-tête : rond 48, écart 12, mot 22 px SemiBold (centré sur le rond).
const L = { d: 48, ecart: 12, corps: 22 };
const motEchelle = L.corps / MOT.upm;
const motLargeur = MOT.avance * motEchelle;
const logoLargeur = L.d + L.ecart + motLargeur;
const motGroupe = (coul, x = L.d + L.ecart) =>
  `<g transform="translate(${x.toFixed(3)} ${(24 + (MOT.capHeight * motEchelle) / 2).toFixed(3)}) scale(${motEchelle})" fill="${coul}"><path d="${MOT.d}"/></g>`;

function svgLogo({ fond = C.bleu, trait = C.blanc, texte = C.encre, h = null, mot = true, marge = 0 } = {}) {
  const w = (mot ? logoLargeur : L.d) + marge * 2, hh = L.d + marge * 2;
  const taille = h ? `width="${((w * h) / hh).toFixed(1)}" height="${h}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-marge} ${-marge} ${w} ${hh}" ${taille} style="display:block;flex:none">${rondInterne(fond, trait)}${mot ? motGroupe(texte) : ''}</svg>`;
}
// Logo empilé : rond au-dessus, mot centré dessous.
function svgLogoEmpile({ fond = C.bleu, trait = C.blanc, texte = C.encre, h = null } = {}) {
  const w = Math.max(L.d, motLargeur) * 1.0, ecartV = 14, total = L.d + ecartV + MOT.capHeight * motEchelle;
  const taille = h ? `width="${((w * h) / total).toFixed(1)}" height="${h}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${total}" ${taille} style="display:block;flex:none"><g transform="translate(${(w - L.d) / 2} 0)">${rondInterne(fond, trait)}</g><g transform="translate(${(w - motLargeur) / 2} ${L.d + ecartV + MOT.capHeight * motEchelle}) scale(${motEchelle})" fill="${texte}"><path d="${MOT.d}"/></g></svg>`;
}
// Icône d'application : carré arrondi bleu (rayon iOS ≈ 22,4 %), bouclier blanc. Zone sûre « maskable » respectée.
const svgIconeApp = (t = null, rayon = 0.224) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" ${t ? `width="${t}" height="${t}"` : ''} style="display:block;flex:none"><rect width="48" height="48" rx="${48 * rayon}" fill="${C.bleu}"/><g transform="translate(9.6 9.6) scale(1.2)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${BOUCLIER}"/></g></svg>`;

// ---------- Fichiers logo SVG (vectoriels, sans dépendance à la police) ----------
const declinaisons = {
  'IodoSafe-logo': svgLogo(),
  'IodoSafe-logo-blanc': svgLogo({ texte: C.blanc }),
  'IodoSafe-logo-sur-bleu': svgLogo({ fond: C.blanc, trait: C.bleu, texte: C.blanc }),
  'IodoSafe-logo-monochrome-encre': svgLogo({ fond: C.encre, texte: C.encre }),
  'IodoSafe-logo-monochrome-blanc': svgLogo({ fond: C.blanc, trait: C.nuit, texte: C.blanc }),
  'IodoSafe-logo-empile': svgLogoEmpile(),
  'IodoSafe-logo-empile-blanc': svgLogoEmpile({ texte: C.blanc }),
  'IodoSafe-icone': svgLogo({ mot: false }),
  'IodoSafe-icone-app': svgIconeApp(),
};
for (const [nom, svg] of Object.entries(declinaisons)) writeFileSync(`${SORTIE}/logo/${nom}.svg`, svg.replace(/ style="[^"]*"/, '') + '\n');

// ---------- Polices et styles communs ----------
const police = (p) => 'data:font/woff2;base64,' + readFileSync(`${RACINE}/node_modules/@fontsource/montserrat/files/montserrat-latin-${p}-normal.woff2`).toString('base64');
const POLICES = [400, 500, 600, 700, 800].map((p) => `@font-face{font-family:Montserrat;font-weight:${p};src:url('${police(p)}') format('woff2')}`).join('');
const BASE = `${POLICES}
*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:Montserrat,sans-serif;color:${C.encre};-webkit-font-smoothing:antialiased}
.lbl{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
.num{font-variant-numeric:tabular-nums}
.pill{display:inline-flex;align-items:center;gap:8px;border-radius:999px;font-weight:600;white-space:nowrap}
canvas{display:block}`;

// Trame « perfusion » : coupe axiale de cerveau stylisée en points (demi-teinte), générée sans photo.
// Une zone hypoperfusée (territoire sylvien) reste vide : c'est le sujet de l'examen.
const TRAME = `
function trame(cv){
  const o=JSON.parse(cv.dataset.o||'{}'), r=window.devicePixelRatio||1, W=cv.clientWidth, H=cv.clientHeight;
  cv.width=W*r; cv.height=H*r; const x=cv.getContext('2d'); x.scale(r,r);
  x.fillStyle=o.fond||'${C.abysse}'; x.fillRect(0,0,W,H);
  const g=o.pas||9, cx=W*(o.cx??.5), cy=H*(o.cy??.5), R=Math.min(W,H)*(o.taille??.4), rx=R*.82, ry=R;
  const h=(i,j)=>{let s=Math.sin(i*127.1+j*311.7+(o.graine||3)*74.7)*43758.5453;return s-Math.floor(s)};
  const lisse=t=>t*t*(3-2*t);
  const bruit=(u,v)=>{const i=Math.floor(u),j=Math.floor(v),fu=lisse(u-i),fv=lisse(v-j);
    return h(i,j)*(1-fu)*(1-fv)+h(i+1,j)*fu*(1-fv)+h(i,j+1)*(1-fu)*fv+h(i+1,j+1)*fu*fv};
  const fbm=(u,v)=>bruit(u,v)*.55+bruit(u*2.1,v*2.1)*.3+bruit(u*4.3,v*4.3)*.15;
  for(let py=g/2;py<H;py+=g) for(let px=g/2;px<W;px+=g){
    const u=(px-cx)/rx, v=(py-cy)/ry, a=Math.atan2(v,u);
    const bord=1+.035*Math.sin(a*3+.6)+.02*Math.sin(a*7)-(v<-.6?0:0);
    const d=Math.sqrt(u*u+v*v)/bord; let val=0, coul=o.encre||'${C.bleu}';
    if(d>1.06&&d<1.14){val=.62; coul=o.os||'${C.ciel}';}
    else if(d<1){
      const n=fbm(px/R*5.5,py/R*5.5), sil=Math.abs(fbm(px/R*9+3,py/R*9)-.5)*2;
      val=.12+.78*Math.min(1,Math.max(0,(n-.25)/.5));
      if(d>.74) val=Math.max(val,.5+.5*(d-.74)/.26);
      val*=.55+.45*Math.min(1,sil*2.4);
      if(Math.abs(u)<.035&&Math.abs(v)<.92) val*=.15;
      const ve=((Math.abs(u)-.13)/.07)**2+((v+.05)/.28)**2; if(ve<1) val*=.18;
      if(o.deficit!==false){const du=(u+.55)/.36, dv=(v+.02)/.42, dd=du*du+dv*dv; if(dd<1) val*=.08+.92*dd*dd;}
    }
    val=Math.max(0,Math.min(1,val)); if(val<.06) continue;
    x.fillStyle=coul; x.globalAlpha=.35+.65*val; x.beginPath(); x.arc(px,py,g*.5*Math.sqrt(val),0,7); x.fill();
  }
  x.globalAlpha=1;
  if(o.mire){ const mx=cx-.55*rx, my=cy-.02*ry, m=R*.2; x.strokeStyle=o.mire; x.lineWidth=1.25;
    x.beginPath(); x.arc(mx,my,m,0,7); x.stroke();
    [[-1,0],[1,0],[0,-1],[0,1]].forEach(([a,b])=>{x.beginPath(); x.moveTo(mx+a*m*.7,my+b*m*.7); x.lineTo(mx+a*m*1.35,my+b*m*1.35); x.stroke();}); }
}
document.querySelectorAll('canvas[data-o]').forEach(trame);`;
const trame = (o, style = '') => `<canvas data-o='${JSON.stringify(o)}' style="${style}"></canvas>`;

// Capture réelle de l'application, recadrée sous l'ancien bandeau (32 px sur 900).
const capture = (fichier, extra = '') => `<div style="overflow:hidden;aspect-ratio:1440/864;${extra}"><img src="file://${RACINE}/docs/captures/ordinateur/${fichier}" style="width:100%;display:block;margin-top:-2.5%"></div>`;
const navigateur = (contenu, titre = 'IodoSafe') => `<div style="border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 30px 60px rgba(13,21,48,.35)">
  <div style="height:30px;background:${C.page};display:flex;align-items:center;gap:7px;padding:0 12px;border-bottom:1px solid ${C.bordure}">
    <i style="width:9px;height:9px;border-radius:50%;background:#D9DCE3"></i><i style="width:9px;height:9px;border-radius:50%;background:#D9DCE3"></i><i style="width:9px;height:9px;border-radius:50%;background:#D9DCE3"></i>
    <span style="margin-left:10px;display:flex;align-items:center;gap:6px;background:#fff;border-radius:8px;padding:4px 10px;font-size:10px;font-weight:600">${svgLogo({ mot: false, h: 12 })}${titre}</span>
    <span style="margin-left:auto;display:flex;align-items:center;gap:5px;font-size:9px;font-weight:600;color:${C.gris}">${ico('horsLigne', 11, C.gris)}Hors ligne</span></div>${contenu}</div>`;

// ---------- Composants de marque ----------
const etapes = (active = 1, t = 1) => `<div style="display:flex;gap:${6 * t}px;flex-wrap:wrap">${['Saisie', 'Vérification', 'Validation', 'Injection', 'Clôture'].map((e, i) => {
  const a = i + 1 === active, f = i + 1 < active;
  return `<span class="pill" style="font-size:${12 * t}px;padding:${5 * t}px ${12 * t}px ${5 * t}px ${5 * t}px;background:${a ? C.brume : '#fff'};color:${a ? C.profond : C.gris};border:1px solid ${a ? C.brume : C.bordure}"><span style="width:${20 * t}px;height:${20 * t}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:${10 * t}px;background:${a || f ? C.bleu : '#fff'};color:${a || f ? '#fff' : C.gris};border:1px solid ${a || f ? C.bleu : C.bordure}">${f ? ico('coche', 11 * t, '#fff', 3) : i + 1}</span>${e}</span>`;
}).join('')}</div>`;
const ALERTES = {
  bloquant: [C.bloquantFond, C.bloquantTexte, 'cercleAlerte', 'Bloquant'],
  attention: [C.attentionFond, C.attention, 'triangle', 'Attention'],
  valide: [C.valideFond, C.valide, 'coche', 'Validé'],
  info: [C.infoFond, C.info, 'info', 'Info'],
};
const alerte = (g, texte, t = 1) => { const [f, c, i, m] = ALERTES[g];
  return `<div style="display:flex;gap:${10 * t}px;align-items:flex-start;background:${f};border-radius:${14 * t}px;padding:${10 * t}px ${14 * t}px"><span style="margin-top:${1 * t}px">${ico(i, 17 * t, c)}</span><div><div style="font-size:${9.5 * t}px;font-weight:700;letter-spacing:.08em;color:${c}">${m.toUpperCase()}</div><div style="font-size:${12.5 * t}px;font-weight:600;color:${C.encre};margin-top:${2 * t}px">${texte}</div></div></div>`; };
const puce = (g, t = 1) => { const [f, c, i, m] = ALERTES[g];
  return `<span class="pill" style="background:${f};color:${c};font-size:${12 * t}px;padding:${6 * t}px ${12 * t}px">${ico(i, 14 * t, c)}${m}</span>`; };
const carteVolume = (t = 1) => `<div style="background:${C.bleu};color:#fff;border-radius:${24 * t}px;padding:${22 * t}px ${24 * t}px">
  <div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl" style="font-size:${11 * t}px">Volume proposé</span>
  <span class="pill" style="background:rgba(255,255,255,.16);font-size:${11 * t}px;padding:${4 * t}px ${10 * t}px"><i style="width:${6 * t}px;height:${6 * t}px;border-radius:50%;background:#fff"></i>En direct</span></div>
  <div style="display:flex;align-items:baseline;gap:${10 * t}px;margin-top:${14 * t}px"><span class="num" style="font-size:${46 * t}px;font-weight:700;letter-spacing:-.02em">40 mL</span><span style="font-size:${15 * t}px;font-weight:500">à 5 mL/s</span></div>
  <div style="font-size:${13 * t}px;font-weight:500;opacity:.9;margin-top:${4 * t}px">Produit à 370 mgI/mL · 14,8 gI</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:${8 * t}px;margin-top:${16 * t}px">${[['Bolus', '8 s'], ['Rinçage', '40 mL'], ['Délai', '6 s']].map(([a, b]) => `<div style="background:rgba(255,255,255,.14);border-radius:${12 * t}px;padding:${9 * t}px ${11 * t}px"><div style="font-size:${10.5 * t}px;opacity:.85">${a}</div><div class="num" style="font-size:${15 * t}px;font-weight:600;margin-top:${2 * t}px">${b}</div></div>`).join('')}</div></div>`;
const rangeeIcones = (t = 40, coul = C.bleu, fond = C.brume) => ['bouclier', 'eclair', 'calendrier', 'scanner', 'horloge', 'imprimante', 'utilisateur', 'horsLigne']
  .map((n) => `<span style="width:${t}px;height:${t}px;border-radius:50%;background:${fond};display:flex;align-items:center;justify-content:center">${ico(n, t * 0.5, coul)}</span>`).join('');

// Schéma de construction du rond : grille 48, cercles-repères, boîte du bouclier, coche.
function construction({ t = 260, ligne = C.bleu, fond = 'transparent', notes = true } = {}) {
  const s = `stroke="${ligne}" fill="none" vector-effect="non-scaling-stroke"`;
  let grille = '';
  for (let i = 0; i <= 48; i += 4) grille += `<line x1="${i}" y1="-6" x2="${i}" y2="54" ${s} stroke-width=".5" opacity=".18"/><line x1="-6" y1="${i}" x2="54" y2="${i}" ${s} stroke-width=".5" opacity=".18"/>`;
  const n = (x, y, txt, ancre = 'start') => notes ? `<text x="${x}" y="${y}" font-family="Montserrat" font-weight="600" font-size="1.9" fill="${ligne}" text-anchor="${ancre}" letter-spacing=".12">${txt}</text>` : '';
  return `<svg viewBox="-8 -8 64 64" width="${t}" height="${t}" style="display:block;background:${fond};overflow:visible">${grille}
    <g opacity=".95">${rondInterne(C.bleu, C.blanc)}</g>
    <circle cx="24" cy="24" r="24" ${s} stroke-width="1"/>
    <circle cx="24" cy="24" r="17" ${s} stroke-width=".8" stroke-dasharray="3 3"/>
    <rect x="10.08" y="10.08" width="27.84" height="27.84" ${s} stroke-width=".8" stroke-dasharray="3 3"/>
    <line x1="24" y1="-6" x2="24" y2="54" ${s} stroke-width=".8"/><line x1="-6" y1="24" x2="54" y2="24" ${s} stroke-width=".8"/>
    <line x1="-6" y1="-6" x2="54" y2="54" ${s} stroke-width=".6" opacity=".5"/><line x1="54" y1="-6" x2="-6" y2="54" ${s} stroke-width=".6" opacity=".5"/>
    ${n(-7, -3.2, 'R = 24')}${n(-7, 56, 'BOUCLIER 1,16×')}${n(55, 56, 'GRILLE 48 · PAS 4', 'end')}</svg>`;
}

// ---------- Pages à rendre ----------
const pages = [];
const page = (nom, w, h, corps, { fond = '#fff', ech = 2, pdf = false, css = '' } = {}) =>
  pages.push({ nom, w, h, ech, pdf, html: `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}
  body{width:${w}px;height:${h}px;background:${fond};overflow:hidden}${css}</style></head><body>${corps}<script>${TRAME}</script></body></html>` });

// --- Logos PNG (fond transparent) et icônes d'application ---
const logoPng = (nom, svg, w, h) => page(`logo/${nom}`, w, h, `<div id="cible" style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center">${svg}</div>`, { fond: 'transparent', ech: 1 });
const hLogo = 400, wLogo = Math.round((logoLargeur / L.d) * hLogo);
logoPng('IodoSafe-logo', svgLogo({ h: hLogo }), wLogo, hLogo);
logoPng('IodoSafe-logo-blanc', svgLogo({ h: hLogo, texte: C.blanc }), wLogo, hLogo);
logoPng('IodoSafe-logo-sur-bleu', svgLogo({ h: hLogo, fond: C.blanc, trait: C.bleu, texte: C.blanc }), wLogo, hLogo);
logoPng('IodoSafe-logo-monochrome-encre', svgLogo({ h: hLogo, fond: C.encre, texte: C.encre }), wLogo, hLogo);
logoPng('IodoSafe-logo-empile', svgLogoEmpile({ h: 600 }), Math.round(600 * motLargeur / (L.d + 14 + MOT.capHeight * motEchelle)), 600);
logoPng('IodoSafe-icone', svgLogo({ mot: false, h: 1024 }), 1024, 1024);
for (const t of [16, 32, 48, 180, 192, 512, 1024]) logoPng(`../icones-app/icone-${t}`, t === 180 ? svgIconeApp(t, 0) : t <= 48 ? svgLogo({ mot: false, h: t }) : svgIconeApp(t), t, t);
// Version « maskable » (Android) : fond plein, bouclier dans la zone sûre de 80 %.
logoPng('../icones-app/icone-maskable-512', `<svg viewBox="0 0 48 48" width="512" height="512"><rect width="48" height="48" fill="${C.bleu}"/><g transform="translate(13.2 13.2) scale(.9)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${BOUCLIER}"/></g></svg>`, 512, 512);

// --- Planche d'identité 3 × 3 (3840 × 2400) ---
const panneau = (num, titre, fond, contenu, coulLbl = C.gris, extra = '') =>
  `<section style="position:relative;background:${fond};border-radius:22px;overflow:hidden;${extra}">${contenu}
   <div class="lbl" style="position:absolute;left:24px;bottom:20px;color:${coulLbl};font-size:9.5px;display:flex;gap:10px"><span style="opacity:.6">${num}</span>${titre}</div></section>`;
const planche = `<div style="padding:40px;height:100%;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:20px">
${panneau('01', 'Logo', '#fff', `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${svgLogo({ h: 84 })}</div>
  <div class="lbl" style="position:absolute;right:24px;bottom:20px;font-size:9.5px;color:${C.gris}">Identité visuelle · 2026</div>`)}
${panneau('02', 'Construction', C.brume, `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding-bottom:14px">${construction({ t: 270 })}</div>`, C.profond)}
${panneau('03', 'Application', C.bleu, `<div style="position:absolute;left:50%;width:450px;margin-left:-225px;top:24px">${navigateur(capture('05-saisie-remplie.png'), 'IodoSafe — Examen 254221')}</div>`, '#fff')}
${panneau('04', 'Promesse', C.nuit, `<div style="position:absolute;left:40px;top:44px;right:40px">
  <div style="font-size:52px;line-height:1.02;font-weight:700;color:#fff;letter-spacing:-.025em">Chaque millilitre,<br><span style="color:${C.ciel}">vérifié.</span></div>
  <div style="margin-top:26px;font-size:14px;font-weight:500;color:rgba(255,255,255,.72)">IodoSafe propose, le radiologue décide.</div></div>`, 'rgba(255,255,255,.6)')}
${panneau('05', 'Couleurs', '#fff', `<div style="position:absolute;left:24px;right:24px;top:24px;bottom:56px;display:grid;grid-template-columns:1.5fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:8px">
  ${[[C.bleu, 'Bleu IodoSafe', '#326BF1', '#fff', 'grid-row:span 2'], [C.profond, 'Bleu profond', '#2452C4', '#fff'], [C.nuit, 'Nuit', '#172140', '#fff'], [C.brume, 'Brume', '#EAF0FE', C.profond], [C.page, 'Page', '#F4F5F7', C.encre]]
    .map(([f, n, h, c, x = '']) => `<div style="background:${f};border-radius:14px;padding:14px;display:flex;flex-direction:column;justify-content:flex-end;color:${c};${x};${f === C.page ? `border:1px solid ${C.bordure}` : ''}"><div style="font-size:12px;font-weight:600">${n}</div><div class="num" style="font-size:10px;font-weight:500;opacity:.75;margin-top:2px">${h}</div></div>`).join('')}</div>
  <div style="position:absolute;right:24px;bottom:18px;display:flex;gap:6px">${[C.bloquant, C.attention, C.valide].map((c) => `<i style="width:14px;height:14px;border-radius:50%;background:${c}"></i>`).join('')}</div>`)}
${panneau('06', 'Typographie', C.page, `<div style="position:absolute;left:32px;top:22px;font-size:150px;font-weight:600;letter-spacing:-.04em;line-height:1">Aa</div>
  <div style="position:absolute;right:32px;top:40px;text-align:right"><div style="font-size:22px;font-weight:600">Montserrat</div>
  <div style="font-size:11.5px;font-weight:500;color:${C.gris};margin-top:8px;line-height:1.8">Regular 400<br>Medium 500<br><b style="font-weight:600;color:${C.encre}">SemiBold 600</b><br><b style="font-weight:700;color:${C.encre}">Bold 700</b></div></div>
  <div class="num" style="position:absolute;left:34px;bottom:52px;font-size:24px;font-weight:600;color:${C.bleu}">40 mL · 5 mL/s · 14,8 gI</div>`)}
${panneau('07', 'Étiquette d\'injecteur', '#DDE5F6', `
  <div style="position:absolute;left:62px;top:62px;width:300px;height:200px;border-radius:16px;background:${C.nuit};transform:rotate(-7deg);box-shadow:0 18px 40px rgba(13,21,48,.25);padding:20px;display:flex;flex-direction:column;justify-content:space-between">
    ${svgLogo({ h: 26, texte: '#fff' })}<div class="lbl" style="color:rgba(255,255,255,.55);font-size:9px">Manipulateur · accès PIN</div></div>
  <div style="position:absolute;right:46px;top:46px;width:310px;border-radius:16px;background:#fff;box-shadow:0 18px 40px rgba(13,21,48,.18);transform:rotate(3deg);overflow:hidden">
    <div style="background:${C.bleu};color:#fff;display:flex;align-items:center;justify-content:space-between;padding:10px 16px">${svgLogo({ h: 22, fond: '#fff', trait: C.bleu, texte: '#fff' })}<span class="lbl" style="font-size:9px">Préparation validée</span></div>
    <div style="padding:14px 16px;display:grid;grid-template-columns:1fr 1fr;gap:10px 14px">
      ${[['Examen', '254221'], ['Produit', '370 mgI/mL'], ['Volume', '40 mL'], ['Débit', '5 mL/s']].map(([a, b]) => `<div><div class="lbl" style="font-size:8.5px;color:${C.gris}">${a}</div><div class="num" style="font-size:15px;font-weight:700;margin-top:2px">${b}</div></div>`).join('')}</div>
    <div style="border-top:1px dashed ${C.bordure};padding:9px 16px;display:flex;align-items:center;gap:6px;font-size:10px;font-weight:600;color:${C.valide}">${ico('coche', 13, C.valide, 3)}Vérifiée à 14:32 · tracée</div></div>`, C.profond)}
${panneau('08', 'Image', C.abysse, trame({ pas: 6, taille: .37, cy: .45, mire: 'rgba(255,255,255,.75)' }, 'position:absolute;inset:0;width:100%;height:100%') +
  `<div class="lbl" style="position:absolute;right:24px;bottom:20px;font-size:9.5px;color:rgba(255,255,255,.55)">Trame perfusion</div>`, 'rgba(255,255,255,.6)')}
${panneau('09', 'Système', '#fff', `<div style="position:absolute;left:24px;right:24px;top:26px;display:flex;flex-direction:column;gap:16px">
  ${etapes(3)}<div style="display:flex;gap:8px;flex-wrap:wrap">${puce('bloquant')}${puce('attention')}${puce('valide')}${puce('info')}</div>
  <div style="display:flex;gap:8px">${rangeeIcones(36)}</div>
  <div class="pill" style="background:${C.bleu};color:#fff;font-size:14px;padding:13px 0;justify-content:center;width:100%">Vérifier la saisie</div></div>`)}
</div>`;
page('IodoSafe-planche-identite', 1920, 1200, planche, { fond: '#0B1228' });

// --- Affiches A3 (297 × 420 mm : 1123 × 1587 px CSS, PNG 2480 × 3508) ---
const A3 = { w: 1123, h: 1587, ech: 3508 / 1587 };
const pied = (coul, logo) => `<div style="position:absolute;left:80px;right:80px;bottom:70px;display:flex;align-items:center;justify-content:space-between">${logo}<span class="lbl" style="color:${coul};font-size:12px">Scanner de perfusion · Urgence AVC</span></div>`;
const affiches = {
  'IodoSafe-affiche-1-chaque-millilitre': [C.abysse, `
    ${trame({ pas: 12, taille: .29, cy: .34, mire: 'rgba(255,255,255,.8)' }, 'position:absolute;inset:0;width:100%;height:100%')}
    <div style="position:absolute;left:80px;top:80px">${svgLogo({ h: 52, texte: '#fff' })}</div>
    <div class="lbl" style="position:absolute;right:80px;top:100px;color:rgba(255,255,255,.55);font-size:12px">Coupe axiale · perfusion</div>
    <div style="position:absolute;left:80px;right:80px;bottom:190px">
      <div style="font-size:112px;line-height:.98;font-weight:700;color:#fff;letter-spacing:-.035em">Chaque<br>millilitre,<br><span style="color:${C.ciel}">vérifié.</span></div>
      <div style="margin-top:34px;max-width:720px;font-size:22px;line-height:1.45;font-weight:500;color:rgba(255,255,255,.72)">Volume, débit et alertes calculés pendant la saisie, pour préparer l'injection de produit de contraste iodé en quelques minutes.</div></div>
    <div style="position:absolute;left:80px;right:80px;bottom:150px;height:1px;background:rgba(255,255,255,.15)"></div>
    ${pied('rgba(255,255,255,.55)', `<span class="lbl" style="color:rgba(255,255,255,.55);font-size:12px">IodoSafe propose, le radiologue décide.</span>`)}`],
  'IodoSafe-affiche-2-en-direct': [C.bleu, `
    <div style="position:absolute;left:80px;top:80px">${svgLogo({ h: 52, fond: '#fff', trait: C.bleu, texte: '#fff' })}</div>
    <div style="position:absolute;left:62px;top:250px;font-size:330px;line-height:.85;font-weight:700;letter-spacing:-.055em;color:#fff" class="num">40<span style="font-size:170px;letter-spacing:-.03em"> mL</span></div>
    <div style="position:absolute;left:80px;top:560px;font-size:30px;font-weight:600;color:rgba(255,255,255,.8)">à 5 mL/s · en direct, à chaque frappe</div>
    <div style="position:absolute;left:80px;right:80px;top:680px;display:grid;grid-template-columns:1.1fr .9fr;gap:24px;align-items:start">
      <div style="box-shadow:0 30px 70px rgba(13,21,48,.35);border-radius:28px;outline:1px solid rgba(255,255,255,.25)">${carteVolume(1.55)}</div>
      <div style="background:#fff;border-radius:28px;padding:22px;display:flex;flex-direction:column;gap:12px;box-shadow:0 30px 70px rgba(13,21,48,.35)">
        <div style="font-size:24px;font-weight:600;padding:4px 6px">Alertes (3)</div>${alerte('attention', 'Fonction rénale non évaluée', 1.35)}${alerte('valide', 'Cathéter 18G compatible', 1.35)}${alerte('info', 'Délai calculé : 6 s', 1.35)}</div></div>
    <div style="position:absolute;left:80px;right:80px;bottom:190px">
      <div style="font-size:84px;line-height:1;font-weight:700;color:#fff;letter-spacing:-.03em">Le bon volume,<br>pendant la saisie.</div></div>
    <div style="position:absolute;left:80px;right:80px;bottom:150px;height:1px;background:rgba(255,255,255,.25)"></div>
    ${pied('rgba(255,255,255,.75)', `<span class="lbl" style="color:rgba(255,255,255,.75);font-size:12px">Hors ligne · sur l'appareil · sans serveur</span>`)}`],
  'IodoSafe-affiche-3-le-radiologue-decide': [C.page, `
    <div style="position:absolute;left:80px;top:80px">${svgLogo({ h: 52 })}</div>
    <div style="position:absolute;left:80px;right:80px;top:250px;font-size:90px;line-height:1.02;font-weight:700;letter-spacing:-.035em">IodoSafe propose.<br><span style="color:${C.bleu}">Le radiologue décide.</span></div>
    <div style="position:absolute;left:80px;right:80px;top:560px;display:flex;flex-direction:column">
      ${[['Saisie', 'Patient sur un seul écran. Jamais son nom.'], ['Vérification', 'Volume, débit et alertes, expliqués.'], ['Validation', 'Le manipulateur confirme la préparation.'], ['Injection', 'Les valeurs réelles sont enregistrées.'], ['Clôture', 'Avis du radiologue, puis tout est tracé.']]
        .map(([e, d], i) => `<div style="display:grid;grid-template-columns:96px 300px 1fr;align-items:center;padding:42px 0;border-top:1.5px solid ${C.bordure}">
          <span style="width:62px;height:62px;border-radius:50%;background:${i === 4 ? C.bleu : '#fff'};border:1.5px solid ${i === 4 ? C.bleu : C.bordure};display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:${i === 4 ? '#fff' : C.bleu}">${i + 1}</span>
          <span style="font-size:34px;font-weight:600">${e}</span><span style="font-size:22px;font-weight:500;color:${C.gris}">${d}</span></div>`).join('')}</div>
    <div style="position:absolute;left:80px;right:80px;bottom:150px;height:1.5px;background:${C.bordure}"></div>
    ${pied(C.gris, `<span class="lbl" style="color:${C.gris};font-size:12px">En urgence, rien ne bloque l'examen</span>`)}`],
};
for (const [nom, [fond, corps]] of Object.entries(affiches)) page(`affiches/${nom}`, A3.w, A3.h, corps, { fond, ech: A3.ech, pdf: true });

// --- Bannières réseaux ---
page('reseaux/IodoSafe-banniere-github-1280x640', 1280, 640, `
  ${trame({ pas: 9, taille: .4, cx: .78, cy: .5, mire: 'rgba(255,255,255,.75)' }, 'position:absolute;inset:0;width:100%;height:100%')}
  <div style="position:absolute;left:80px;top:80px">${svgLogo({ h: 48, texte: '#fff' })}</div>
  <div style="position:absolute;left:80px;bottom:84px"><div style="font-size:64px;line-height:1;font-weight:700;color:#fff;letter-spacing:-.03em">Chaque millilitre,<br><span style="color:${C.ciel}">vérifié.</span></div>
  <div style="margin-top:22px;font-size:17px;font-weight:500;color:rgba(255,255,255,.7)">Injection de contraste iodé · scanner de perfusion · urgence AVC</div></div>`, { fond: C.abysse, ech: 1 });
page('reseaux/IodoSafe-banniere-linkedin-1584x396', 1584, 396, `
  ${trame({ pas: 8, taille: .46, cx: .86, cy: .5, mire: 'rgba(255,255,255,.75)' }, 'position:absolute;inset:0;width:100%;height:100%')}
  <div style="position:absolute;left:440px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:16px">
  ${svgLogo({ h: 40, texte: '#fff' })}<div style="font-size:44px;font-weight:700;color:#fff;letter-spacing:-.025em">Chaque millilitre, <span style="color:${C.ciel}">vérifié.</span></div></div>`, { fond: C.abysse, ech: 1 });
page('reseaux/IodoSafe-carre-1080', 1080, 1080, `
  ${trame({ pas: 11, taille: .33, cy: .4, mire: 'rgba(255,255,255,.75)' }, 'position:absolute;inset:0;width:100%;height:100%')}
  <div style="position:absolute;left:72px;top:72px">${svgLogo({ h: 44, texte: '#fff' })}</div>
  <div style="position:absolute;left:72px;bottom:72px;font-size:76px;line-height:1;font-weight:700;color:#fff;letter-spacing:-.03em">Chaque millilitre,<br><span style="color:${C.ciel}">vérifié.</span></div>`, { fond: C.abysse, ech: 1 });

// --- Charte graphique (PDF 16:9, 12 pages) ---
const W = 1600, H = 900;
const pageCharte = (num, titre, fond, contenu, sombre = false) => `<section style="position:relative;width:${W}px;height:${H}px;background:${fond};overflow:hidden;break-after:page">
  ${contenu}<div class="lbl" style="position:absolute;left:72px;bottom:44px;font-size:10.5px;color:${sombre ? 'rgba(255,255,255,.55)' : C.gris};display:flex;gap:14px"><span>${num}</span><span>${titre}</span></div>
  <div style="position:absolute;right:72px;bottom:38px">${svgLogo({ h: 22, texte: sombre ? '#fff' : C.encre })}</div></section>`;
const titreCharte = (sur, t, sombre = false) => `<div style="position:absolute;left:72px;top:68px"><div class="lbl" style="color:${sombre ? C.ciel : C.bleu};font-size:12px">${sur}</div>
  <div style="font-size:46px;font-weight:700;letter-spacing:-.025em;margin-top:12px;color:${sombre ? '#fff' : C.encre}">${t}</div></div>`;
const texte = (t, s = 17, c = C.gris) => `<p style="font-size:${s}px;line-height:1.55;font-weight:500;color:${c}">${t}</p>`;
const interdit = (contenu, legende) => `<div><div style="height:170px;border-radius:18px;background:${C.page};display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">${contenu}
  <span style="position:absolute;top:12px;right:12px;width:28px;height:28px;border-radius:50%;background:${C.bloquant};display:flex;align-items:center;justify-content:center">${ico('croix', 16, '#fff', 3)}</span></div>
  <div style="font-size:14px;font-weight:600;margin-top:12px">${legende}</div></div>`;
const nuancier = [
  ['Bleu IodoSafe', C.bleu, '50 · 107 · 241', 'Couleur de marque. Logo, boutons principaux, carte du volume.', '#fff'],
  ['Bleu profond', C.profond, '36 · 82 · 196', 'Survol, texte bleu sur Brume (contraste 6,0:1).', '#fff'],
  ['Nuit', C.nuit, '23 · 33 · 64', 'Fonds sombres de marque : affiches, couvertures, badges.', '#fff'],
  ['Brume', C.brume, '234 · 240 · 254', 'Sélection, fonds d\'accent doux.', C.profond],
  ['Encre', C.encre, '45 · 45 · 45', 'Texte principal (12,6:1 sur Page).', '#fff'],
  ['Page', C.page, '244 · 245 · 247', 'Fond de l\'application.', C.encre],
];
const charte = [
  `<section style="position:relative;width:${W}px;height:${H}px;background:${C.abysse};overflow:hidden;break-after:page">
    ${trame({ pas: 10, taille: .42, cx: .74, cy: .5, mire: 'rgba(255,255,255,.75)' }, 'position:absolute;inset:0;width:100%;height:100%')}
    <div style="position:absolute;left:96px;top:96px">${svgLogo({ h: 56, texte: '#fff' })}</div>
    <div style="position:absolute;left:96px;bottom:110px"><div class="lbl" style="color:${C.ciel};font-size:13px">Charte graphique · version 1.0</div>
    <div style="font-size:92px;line-height:1;font-weight:700;color:#fff;letter-spacing:-.035em;margin-top:22px">Identité<br>visuelle</div>
    <div style="font-size:18px;font-weight:500;color:rgba(255,255,255,.65);margin-top:26px">Décembre 2026</div></div></section>`,
  pageCharte('02', 'La marque', '#fff', `${titreCharte('La marque', 'Pourquoi IodoSafe existe')}
    <div style="position:absolute;left:72px;right:72px;top:230px;display:grid;grid-template-columns:1.2fr 1fr;gap:80px">
      <div>${texte('En urgence AVC, le manipulateur prépare une injection de produit de contraste iodé en quelques minutes, parfois sans créatinine ni antécédents vérifiés. IodoSafe l\'accompagne pas à pas : il calcule le volume et le débit pendant la saisie, signale ce qui manque et trace chaque décision.', 21, C.encre)}
        <div style="margin-top:44px;padding:30px 34px;border-radius:24px;background:${C.bleu};color:#fff"><div class="lbl" style="font-size:11px;opacity:.8">Promesse</div><div style="font-size:34px;font-weight:700;letter-spacing:-.02em;margin-top:10px">IodoSafe propose,<br>le radiologue décide.</div></div></div>
      <div style="display:flex;flex-direction:column;gap:14px">${[['bouclier', 'Sûr', 'Aucune valeur devinée. Ce qui manque est affiché, jamais inventé.'], ['eclair', 'Rapide', 'En urgence, l\'outil informe sans retarder la prise en charge.'], ['coche', 'Tracé', 'Chaque préparation, injection et avis est enregistré.'], ['horloge', 'Calme', 'Une interface sobre, lisible en situation de stress.']]
        .map(([i, t, d]) => `<div style="display:flex;gap:18px;padding:20px 22px;border-radius:20px;background:${C.page}"><span style="width:48px;height:48px;border-radius:50%;background:${C.brume};display:flex;align-items:center;justify-content:center">${ico(i, 24, C.bleu)}</span><div><div style="font-size:19px;font-weight:600">${t}</div><div style="font-size:14.5px;font-weight:500;color:${C.gris};margin-top:4px;line-height:1.5">${d}</div></div></div>`).join('')}</div></div>`),
  pageCharte('03', 'Logo', '#fff', `${titreCharte('Logo', 'Un bouclier qui vérifie')}
    <div style="position:absolute;left:72px;top:220px;width:760px;height:500px;border-radius:28px;background:${C.page};display:flex;align-items:center;justify-content:center">${svgLogo({ h: 110 })}</div>
    <div style="position:absolute;left:900px;right:72px;top:236px;display:flex;flex-direction:column;gap:34px">
      ${[['Le rond', 'C\'est le même repère que dans l\'application : il ouvre l\'en-tête et sert d\'icône. Il se lit à 16 px.'], ['Le bouclier', 'La protection du patient : l\'outil sécurise la préparation, il ne la remplace pas.'], ['La coche', 'La vérification. Rien n\'est injecté sans avoir été vérifié, validé et tracé.'], ['Le mot', 'Montserrat SemiBold, sans effet. « Iodo » pour le produit iodé, « Safe » pour la sécurité.']]
        .map(([t, d]) => `<div><div style="font-size:20px;font-weight:600">${t}</div>${texte(d, 16)}</div>`).join('')}</div>`),
  pageCharte('04', 'Construction', '#fff', `${titreCharte('Logo', 'Construction et zone de protection')}
    <div style="position:absolute;left:72px;top:210px;width:520px;height:540px;border-radius:28px;background:${C.brume};display:flex;align-items:center;justify-content:center">${construction({ t: 400 })}</div>
    <div style="position:absolute;left:630px;right:72px;top:210px;height:340px;border-radius:28px;background:${C.page};display:flex;align-items:center;justify-content:center">
      <div style="position:relative;padding:48px;outline:1.5px dashed ${C.bleu};outline-offset:0">${svgLogo({ h: 96 })}
        ${['top:0;left:0;right:0;height:48px', 'bottom:0;left:0;right:0;height:48px', 'top:0;bottom:0;left:0;width:48px', 'top:0;bottom:0;right:0;width:48px'].map((p) => `<i style="position:absolute;${p};background:rgba(50,107,241,.10)"></i>`).join('')}
        <span class="lbl" style="position:absolute;top:-28px;left:0;color:${C.bleu}">Marge = ½ rond</span></div></div>
    <div style="position:absolute;left:630px;right:72px;top:580px;display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div style="height:170px;border-radius:24px;background:${C.page};display:flex;align-items:center;gap:26px;padding:0 30px">${svgLogo({ h: 24 })}<div><div style="font-size:17px;font-weight:600">Logo ≥ 120 px</div><div style="font-size:13.5px;color:${C.gris};font-weight:500">30 mm en impression</div></div></div>
      <div style="height:170px;border-radius:24px;background:${C.page};display:flex;align-items:center;gap:26px;padding:0 30px">${svgLogo({ h: 16, mot: false })}<div><div style="font-size:17px;font-weight:600">Icône ≥ 16 px</div><div style="font-size:13.5px;color:${C.gris};font-weight:500">En dessous, la coche disparaît</div></div></div></div>`),
  pageCharte('05', 'Déclinaisons', '#fff', `${titreCharte('Logo', 'Déclinaisons')}
    <div style="position:absolute;left:72px;right:72px;top:210px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:250px 250px;gap:22px">
      ${[['#fff', svgLogo({ h: 64 }), 'Principal · fonds clairs', `border:1.5px solid ${C.bordure}`], [C.nuit, svgLogo({ h: 64, texte: '#fff' }), 'Blanc · fonds sombres'], [C.bleu, svgLogo({ h: 64, fond: '#fff', trait: C.bleu, texte: '#fff' }), 'Inversé · fond bleu'],
        [C.page, svgLogo({ h: 64, fond: C.encre, texte: C.encre }), 'Monochrome · impression noir et blanc'], ['#fff', svgLogoEmpile({ h: 120 }), 'Empilé · formats carrés', `border:1.5px solid ${C.bordure}`], [C.page, `<div style="display:flex;gap:26px;align-items:center">${svgIconeApp(110)}${svgLogo({ mot: false, h: 80 })}</div>`, 'Icône d\'application · rond']]
        .map(([f, l, n, b = '']) => `<div style="position:relative;border-radius:24px;background:${f};${b};display:flex;align-items:center;justify-content:center">${l}<span class="lbl" style="position:absolute;left:22px;bottom:18px;font-size:10px;color:${f === C.nuit || f === C.bleu ? 'rgba(255,255,255,.7)' : C.gris}">${n}</span></div>`).join('')}</div>`),
  pageCharte('06', 'Usages interdits', '#fff', `${titreCharte('Logo', 'À ne pas faire')}
    <div style="position:absolute;left:72px;right:72px;top:220px;display:grid;grid-template-columns:repeat(3,1fr);gap:28px 26px">
      ${interdit(`<div style="transform:scaleX(1.5)">${svgLogo({ h: 44 })}</div>`, 'Déformer ou étirer')}
      ${interdit(svgLogo({ h: 44, fond: '#E8562A', texte: '#7A2BB5' }), 'Changer les couleurs')}
      ${interdit(`<div style="transform:rotate(-14deg)">${svgLogo({ h: 44 })}</div>`, 'Faire pivoter')}
      ${interdit(`<div style="filter:drop-shadow(6px 8px 6px rgba(0,0,0,.45))">${svgLogo({ h: 44 })}</div>`, 'Ajouter ombre ou effet')}
      ${interdit(`<div style="position:absolute;inset:0;background:repeating-linear-gradient(45deg,#7fa1f3 0 14px,#f1c27a 14px 28px)"></div><div style="position:relative">${svgLogo({ h: 44 })}</div>`, 'Poser sur un fond chargé')}
      ${interdit(`<div style="display:flex;align-items:center;gap:12px">${svgLogo({ h: 44, mot: false })}<span style="font:italic 800 30px Georgia,serif">IodoSafe</span></div>`, 'Changer la police du mot')}</div>`),
  pageCharte('07', 'Couleurs', '#fff', `${titreCharte('Couleurs', 'Un bleu, du calme, des signaux')}
    <div style="position:absolute;left:72px;right:72px;top:210px;display:grid;grid-template-columns:repeat(6,1fr);gap:16px">
      ${nuancier.map(([n, h, rgb, d, c]) => `<div><div style="height:240px;border-radius:22px;background:${h};padding:20px;display:flex;flex-direction:column;justify-content:flex-end;color:${c};${h === C.page || h === C.brume ? `border:1px solid ${C.bordure}` : ''}"><div style="font-size:17px;font-weight:600">${n}</div><div class="num" style="font-size:13px;font-weight:600;margin-top:4px">${h.toUpperCase()}</div><div class="num" style="font-size:11.5px;font-weight:500;opacity:.75;margin-top:2px">RVB ${rgb}</div></div>
        <div style="font-size:13px;line-height:1.5;font-weight:500;color:${C.gris};margin-top:12px">${d}</div></div>`).join('')}</div>
    <div style="position:absolute;left:72px;right:72px;top:612px;display:grid;grid-template-columns:auto 1fr;gap:40px;align-items:center;padding:26px 30px;border-radius:24px;background:${C.page}">
      <div style="display:flex;gap:10px">${puce('bloquant', 1.2)}${puce('attention', 1.2)}${puce('valide', 1.2)}${puce('info', 1.2)}</div>
      <div style="font-size:15px;line-height:1.55;font-weight:500;color:${C.gris}"><b style="color:${C.encre};font-weight:600">Couleurs de signal : réservées aux alertes.</b> Toujours couleur + icône + mot, jamais la couleur seule. Bloquant #D92D20 · Attention #B54708 · Validé #067647.</div></div>`),
  pageCharte('08', 'Typographie', '#fff', `${titreCharte('Typographie', 'Montserrat, et rien d\'autre')}
    <div style="position:absolute;left:72px;top:190px;font-size:330px;font-weight:600;letter-spacing:-.05em;line-height:1">Aa</div>
    <div style="position:absolute;left:72px;top:560px;font-size:22px;font-weight:500;letter-spacing:.02em;color:${C.gris};line-height:1.6">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br><span class="num" style="color:${C.bleu};font-weight:600">0123456789 · mL · mL/s · mgI/mL</span></div>
    <div style="position:absolute;left:820px;right:72px;top:210px;display:flex;flex-direction:column">
      ${[['Chiffre clé', 'Bold 700 · 46 px', '40 mL', 'font-size:46px;font-weight:700;letter-spacing:-.02em'], ['Titre', 'SemiBold 600 · 22 / 30 px', 'Nouvel examen', 'font-size:22px;font-weight:600'], ['Étiquette', 'SemiBold 600 · 13 px · capitales', 'NUMÉRO D\'EXAMEN', 'font-size:13px;font-weight:600;letter-spacing:.06em;color:#686868'], ['Texte', 'Regular 400 · 16 px', 'Reprendre un examen non clôturé.', 'font-size:16px;font-weight:400'], ['Note', 'Medium 500 · 13 px', 'Numéro d\'examen ou de dossier, jamais le nom du patient.', 'font-size:13px;font-weight:500;color:#686868']]
        .map(([r, s, ex, st]) => `<div style="display:grid;grid-template-columns:200px 1fr;align-items:center;gap:20px;padding:20px 0;border-top:1px solid ${C.bordure}"><div><div style="font-size:14px;font-weight:600">${r}</div><div style="font-size:12px;font-weight:500;color:${C.gris};margin-top:3px">${s}</div></div><div class="num" style="${st}">${ex}</div></div>`).join('')}</div>`),
  pageCharte('09', 'Composants', C.page, `${titreCharte('Système', 'Icônes et composants')}
    <div style="position:absolute;left:72px;right:72px;top:210px;display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div style="background:#fff;border-radius:24px;padding:30px;display:flex;flex-direction:column;gap:22px"><div class="lbl" style="color:${C.gris}">Icônes · trait 2 px · grille 24</div><div style="display:flex;gap:12px">${rangeeIcones(52)}</div>
        <div class="lbl" style="color:${C.gris};margin-top:8px">Parcours en 5 étapes</div>${etapes(2, 1.15)}
        <div class="lbl" style="color:${C.gris};margin-top:8px">Boutons · pilule · cible ≥ 48 px</div>
        <div style="display:flex;gap:12px"><span class="pill" style="background:${C.bleu};color:#fff;font-size:15px;padding:16px 34px">Vérifier la saisie</span><span class="pill" style="background:#fff;border:1.5px solid ${C.bordure};font-size:15px;padding:15px 26px">${ico('scanner', 18, C.bleu)}Scanner l'étiquette</span></div></div>
      <div style="display:flex;flex-direction:column;gap:14px">${carteVolume(1)}<div style="background:#fff;border-radius:24px;padding:18px;display:flex;flex-direction:column;gap:10px">${alerte('bloquant', 'Allergie grave connue : avis du radiologue requis')}${alerte('attention', 'Fonction rénale non évaluée')}</div></div></div>`),
  pageCharte('10', 'Image', C.abysse, `${titreCharte('Image', 'La trame perfusion', true)}
    <div style="position:absolute;left:72px;top:210px;width:860px;height:560px;border-radius:28px;overflow:hidden">${trame({ pas: 10, taille: .42, mire: 'rgba(255,255,255,.8)' }, 'width:100%;height:100%')}</div>
    <div style="position:absolute;left:990px;right:72px;top:226px;display:flex;flex-direction:column;gap:28px">
      ${[['Une coupe, pas une photo', 'Une coupe axiale de cerveau rendue en points, comme une carte de perfusion. Abstraite, jamais un vrai patient.'], ['La zone vide', 'Le territoire hypoperfusé reste sans points, repéré par une mire : c\'est ce que l\'examen cherche.'], ['Deux couleurs', 'Bleu IodoSafe et Ciel #8FB0F8 sur fond Abysse #0D1530. Pas de dégradé, pas de rouge.'], ['À éviter', 'Photos de soignants en banque d\'images, cerveaux 3D brillants, imagerie réelle de patient.']]
        .map(([t, d]) => `<div><div style="font-size:19px;font-weight:600;color:#fff">${t}</div>${texte(d, 15.5, 'rgba(255,255,255,.65)')}</div>`).join('')}</div>`, true),
  pageCharte('11', 'Ton', '#fff', `${titreCharte('Écriture', 'Le ton : clair, factuel, jamais alarmiste')}
    <div style="position:absolute;left:72px;right:72px;top:220px;display:grid;grid-template-columns:1fr 1fr;gap:26px">
      ${[['À écrire', C.valide, C.valideFond, 'coche', ['Fonction rénale non évaluée', 'Volume proposé : 40 mL à 5 mL/s', 'Avis du radiologue requis avant l\'injection', 'Donnée manquante : aucune valeur affichée']],
        ['À éviter', C.bloquantTexte, C.bloquantFond, 'croix', ['DANGER !!! Risque rénal majeur', 'La dose idéale pour votre patient', 'Impossible de continuer', 'Valeur estimée automatiquement']]]
        .map(([t, c, f, i, l]) => `<div style="border-radius:24px;background:${C.page};padding:30px"><div style="display:flex;align-items:center;gap:10px;font-size:20px;font-weight:600;color:${c}"><span style="width:32px;height:32px;border-radius:50%;background:${f};display:flex;align-items:center;justify-content:center">${ico(i, 17, c, 3)}</span>${t}</div>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:22px">${l.map((x) => `<div style="background:#fff;border-radius:14px;padding:16px 20px;font-size:17px;font-weight:500">${x}</div>`).join('')}</div></div>`).join('')}</div>
    <div style="position:absolute;left:72px;right:72px;top:700px;font-size:15.5px;line-height:1.55;font-weight:500;color:${C.gris}">Phrases courtes, verbes d'action, unités toujours écrites (mL, mL/s, mgI/mL). On dit « appareil », pas « tablette ». On ne nomme jamais le patient.</div>`),
  pageCharte('12', 'Applications', C.page, `${titreCharte('Applications', 'La marque en situation')}
    <div style="position:absolute;left:72px;top:210px;width:820px">${navigateur(capture('03-accueil.png'), 'IodoSafe — Accueil')}</div>
    <div style="position:absolute;left:930px;right:72px;top:210px;display:grid;grid-template-columns:1fr 1fr;gap:18px">
      ${['IodoSafe-affiche-1-chaque-millilitre', 'IodoSafe-affiche-2-en-direct'].map((a) => `<img src="file://${SORTIE}/affiches/${a}.png" style="width:100%;border-radius:12px;box-shadow:0 16px 36px rgba(13,21,48,.18);display:block">`).join('')}</div>`),
];
page('charte/IodoSafe-charte-graphique', W, H, charte.join(''), { ech: 1, pdf: 'seul', css: `body{height:auto;overflow:visible}@page{size:${W}px ${H}px;margin:0}` });
// Aperçus PNG de chaque page de la charte.
charte.forEach((s, i) => page(`charte/apercus/page-${String(i + 1).padStart(2, '0')}`, W, H, s, { ech: 1 }));

// ---------- Rendu ----------
mkdirSync(`${SORTIE}/charte/apercus`, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
const filtre = process.argv[2];
// La page 12 de la charte affiche les affiches : on les rend d'abord.
pages.sort((a, c) => (a.nom.startsWith('charte') ? 1 : 0) - (c.nom.startsWith('charte') ? 1 : 0));
for (const pg of pages) {
  if (filtre && !pg.nom.includes(filtre)) continue;
  const fichier = join(TMP, pg.nom.replace(/[/.]+/g, '_') + '.html');
  writeFileSync(fichier, pg.html);
  await p.setViewport({ width: pg.w, height: pg.h, deviceScaleFactor: pg.ech });
  await p.goto('file://' + fichier, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const base = `${SORTIE}/${pg.nom}`;
  if (pg.pdf) await p.pdf({ path: `${base}.pdf`, width: `${pg.w}px`, height: `${pg.h}px`, printBackground: true, pageRanges: '' });
  if (pg.pdf !== 'seul') await p.screenshot({ path: `${base}.png`, omitBackground: true, clip: { x: 0, y: 0, width: pg.w, height: pg.h } });
  console.log('ok', pg.nom);
}
await b.close();
