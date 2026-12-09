// Diapositives IodoSafe (flux, architecture, qualité) dans le style de la présentation de groupe.
const pptxgen = require('pptxgenjs');
const { applyTheme } = require('/home/hedi/.claude/skills/synced/7245d2e1-c611-4097-be61-c919312f3fe0_9e6bdbed-06b0-48a3-a479-be3438539c27/pptx/scripts/apply_theme.js');

const CAPTURES = '/home/hedi/Projects/iodosafe_2.0/docs/captures';
const OUT = '/home/hedi/Projects/iodosafe_2.0/docs/presentation/IodoSafe-architecture.pptx';

const THEME = {
  name: 'IodoSafe groupe',
  headFontFace: 'Lilita One',
  bodyFontFace: 'Arial',
  colors: {
    dk1: '333333', lt1: 'FFFFFF', dk2: '3F4687', lt2: 'F4F5FA',
    accent1: '4A5899', accent2: '6E7FC2', accent3: 'C8622B', accent4: '2E7D8C', accent5: 'E3E6F0', accent6: '8A93C9',
    hlink: '2E7D8C', folHlink: '4A5899',
  },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9'; // 10 × 5.625
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'IodoSafe — fonctionnement et architecture';
const C = pres.SchemeColor;

// Points décoratifs (grille de petits ronds), comme sur les diapositives du groupe.
function points(x, y, cols, rows) {
  const objs = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    objs.push({ ellipse: { x: x + i * 0.11, y: y + j * 0.11, w: 0.045, h: 0.045, fill: { color: C.text2 }, line: { color: C.text2, width: 0 } } });
  }
  return objs;
}

pres.defineSlideMaster({
  title: 'Contenu titre',
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.9, y: 0.5, w: 8.6, h: 0.8, fontSize: 34, color: C.text2, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'sousTitre', type: 'body', x: 0.9, y: 1.32, w: 8.6, h: 0.3, fontSize: 10.5, bold: true, color: C.accent3, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
  ],
});

/** Décor du groupe : pastille « Partie », demi-cercles bleus et grilles de points. */
function decor(slide) {
  const sh = pres.shapes;
  slide.addShape(sh.OVAL, { x: 3.7, y: -0.62, w: 1.05, h: 1.05, fill: { color: C.accent2 }, line: { color: C.accent2, width: 0 }, objectName: 'Décor cercle haut' });
  slide.addShape(sh.OVAL, { x: -0.55, y: 4.15, w: 1.05, h: 1.4, fill: { color: C.accent2 }, line: { color: C.accent2, width: 0 }, objectName: 'Décor cercle bas' });
  const pts = (x, y, cols, rows, nom) => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      slide.addShape(sh.OVAL, { x: x + i * 0.11, y: y + j * 0.11, w: 0.045, h: 0.045, fill: { color: C.text2 }, line: { color: C.text2, width: 0 }, objectName: `${nom} ${i}-${j}` });
    }
  };
  pts(3.6, 0.26, 5, 3, 'Point haut');
  pts(0.18, 4.45, 3, 6, 'Point bas');
  slide.addShape(sh.ROUNDED_RECTANGLE, { x: 1.45, y: 0.1, w: 1.75, h: 0.34, rectRadius: 0.17, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0 }, objectName: 'Pastille partie' });
  slide.addShape(sh.OVAL, { x: 1.5, y: 0.135, w: 0.27, h: 0.27, fill: { color: C.background1 }, line: { color: C.background1, width: 0 }, objectName: 'Pastille rond' });
  slide.addText('›', { x: 1.5, y: 0.12, w: 0.27, h: 0.27, fontSize: 14, bold: true, color: C.accent1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: 'Pastille flèche' });
  slide.addText('Partie 9 :', { x: 1.9, y: 0.1, w: 1.2, h: 0.34, fontSize: 9, bold: true, color: C.background1, valign: 'middle', margin: 0, isTextBox: true, objectName: 'Pastille texte' });
}

/** Carte blanche bordée (style des cartes du groupe). */
function carte(slide, x, y, w, h, titre, texte, nom) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: C.background1 }, line: { color: C.accent5, width: 0.75 }, objectName: `${nom} cadre` });
  slide.addText([
    { text: titre, options: { bold: true, color: C.accent4, fontSize: 11.5, breakLine: true } },
    { text: texte, options: { color: C.text1, fontSize: 9.5 } },
  ], { x: x + 0.14, y: y + 0.1, w: w - 0.28, h: h - 0.2, valign: 'top', margin: 0, paraSpaceAfter: 3, isTextBox: true, objectName: nom });
}

function grille(slide, items, y0, h) {
  const x0 = 0.95, gap = 0.16, w = (8.6 - 3 * gap) / 4;
  items.forEach(([t, d], i) => carte(slide, x0 + (i % 4) * (w + gap), y0 + Math.floor(i / 4) * (h + gap), w, h, t, d, `Carte ${i + 1}`));
}

// ---------- 1. Flux de fonctionnement ----------
pres.addSection({ title: 'IodoSafe' });
let s = pres.addSlide({ masterName: 'Contenu titre', sectionTitle: 'IodoSafe' });
decor(s);
s.addText('Comment fonctionne IodoSafe', { placeholder: 'title' });
s.addText('Un parcours guidé, de la connexion à la fiche d’injection : chaque étape est tracée', { placeholder: 'sousTitre' });
grille(s, [
  ['1. Connexion', 'Compte + PIN (manipulateur, radiologue, référent). Déconnexion auto après 15\u00A0min.'],
  ['2. Nouvel examen', 'N° d’examen, mode et type : perfusion ou six protocoles à valider.'],
  ['3. Saisie', 'Patient, créatinine, produit, cathéter et antécédents sur un écran.'],
  ['4. Proposition en direct', 'eDFG, volume et débit adulte selon le protocole ; alertes sourcées.'],
  ['5. Vérification', 'Récapitulatif, « Pourquoi cette dose ? » pas à pas, alertes avec leur source.'],
  ['6. Validation', 'Choix tracé. Avis défavorable : confirmation et motif obligatoires.'],
  ['7. Injection', 'Préremplie : heure, volume réel, débit, n° de lot (scan), péremption.'],
  ['8. Clôture', 'Avis, lot et péremption, incidents, journal et fiche PDF.'],
], 1.85, 1.35);
s.addNotes("En urgence AVC, le manipulateur doit préparer une injection de produit iodé en quelques minutes, avec des informations parfois incomplètes : pas encore de créatinine, des antécédents à vérifier. IodoSafe l'accompagne pas à pas.\n\n(Montrer les cartes de gauche à droite.)\n\nIl se connecte avec son PIN, crée l'examen avec son numéro — jamais le nom du patient —, puis saisit le patient sur un seul écran. Pendant qu'il tape, l'application propose en direct le volume, le débit et les alertes. Il vérifie, valide la préparation, enregistre l'injection réelle, et le radiologue donne son avis avant la clôture. En urgence, l’avis peut généralement suivre l’injection ; en cas de grossesse possible, il est requis avant la clôture. Six autres protocoles sont proposés en démonstration et restent à valider. Chez l’enfant, le volume et le débit sont définis avec le radiologue.\n\n(Transition.) Plutôt que de le décrire, voyons-le en un peu plus d’une minute, sur un patient fictif.\n\n(Lancer la vidéo.)");

// ---------- 2. Vue d'ensemble de l'architecture ----------
s = pres.addSlide({ masterName: 'Contenu titre', sectionTitle: 'IodoSafe' });
decor(s);
s.addText('Architecture : vue d’ensemble', { placeholder: 'title' });
s.addText('Une application web installable (PWA) : tout tourne sur l’appareil, sans serveur ni internet', { placeholder: 'sousTitre' });
const cols = [
  ['Frontend', 'Écrans (React)', ['Connexion, saisie, validation…', 'Tablette et ordinateur', 'Affiche, ne calcule pas'], C.accent1],
  ['Backend local', 'Logique (TypeScript pur)', ['Calculs : eDFG, dose, débit', 'Règles d’alerte sourcées', 'Traçabilité et droits'], C.accent4],
  ['Données', 'Stockage sur l’appareil', ['IndexedDB (Dexie)', 'Configuration versionnée', 'Exports CSV / JSON / PDF'], C.accent3],
];
const cw = 2.55, cg = 0.48, cx0 = 0.95, cy = 1.9, ch = 2.35;
cols.forEach(([etiquette, titre, lignes, couleur], i) => {
  const x = cx0 + i * (cw + cg);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: cy, w: cw, h: ch, rectRadius: 0.08, fill: { color: C.background1 }, line: { color: C.accent5, width: 0.75 }, objectName: `Couche ${i + 1} cadre` });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.18, y: cy + 0.18, w: 1.35, h: 0.3, rectRadius: 0.15, fill: { color: couleur }, line: { color: couleur, width: 0 }, objectName: `Couche ${i + 1} étiquette fond` });
  s.addText(etiquette, { x: x + 0.18, y: cy + 0.18, w: 1.35, h: 0.3, fontSize: 9.5, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: `Couche ${i + 1} étiquette` });
  s.addText([
    { text: titre, options: { bold: true, color: C.text2, fontSize: 13, breakLine: true } },
    ...lignes.map((l, k) => ({ text: l, options: { bullet: { indent: 10 }, color: C.text1, fontSize: 10.5, breakLine: k < lignes.length - 1 } })),
  ], { x: x + 0.18, y: cy + 0.6, w: cw - 0.36, h: ch - 0.75, valign: 'top', margin: 0, paraSpaceAfter: 5, isTextBox: true, objectName: `Couche ${i + 1} texte` });
  if (i < 2) {
    s.addShape(pres.shapes.RIGHT_ARROW, { x: x + cw + 0.08, y: cy + ch / 2 - 0.15, w: 0.32, h: 0.3, fill: { color: C.accent6 }, line: { color: C.accent6, width: 0 }, objectName: `Flèche ${i + 1}` });
  }
});
s.addText('Les valeurs cliniques ne sont jamais dans le code : elles viennent d’un fichier de configuration, chacune avec son statut (source, démo, à valider).', {
  x: 0.95, y: 4.45, w: 8.6, h: 0.45, fontSize: 10, italic: true, color: C.text2, valign: 'middle', margin: 0, isTextBox: true, objectName: 'Note configuration',
});
s.addNotes("Techniquement, IodoSafe est une application web installable, une PWA. Elle s'ouvre comme un site, mais elle fonctionne sans internet et sans serveur : tout se passe sur la tablette ou l'ordinateur.\n\n(Suivre les flèches.)\n\nElle est construite en trois couches bien séparées. Les écrans affichent et recueillent la saisie, mais ne contiennent aucune règle médicale. La logique fait tous les calculs et applique les règles d'alerte. Et les données sont stockées sur l'appareil lui-même.\n\n(Montrer la phrase du bas.)\n\nAutre choix fort : aucune valeur clinique n'est écrite dans le code. Les seuils, les doses, les débits viennent d'un fichier de configuration, et chaque valeur indique si elle vient du document source, si c'est une valeur de démonstration, ou si elle reste à valider par le service.");

// ---------- 3. Frontend ----------
s = pres.addSlide({ masterName: 'Contenu titre', sectionTitle: 'IodoSafe' });
decor(s);
s.addText('Frontend : les écrans', { placeholder: 'title' });
s.addText('React 18 + TypeScript, construit avec Vite, design system maison en Tailwind', { placeholder: 'sousTitre' });
const front = [
  ['Un écran par étape', 'Accueil, Saisie, Vérification, Validation, Injection, Clôture, Historique, Paramètres.'],
  ['Kit de composants', 'Boutons, champs, choix Oui/Non, alertes (couleur + icône + mot), en-tête à étapes.'],
  ['Pensé pour le soin', 'Cibles tactiles ≥ 48 px, saisie au clavier, rien de présélectionné sur les antécédents.'],
  ['Hors ligne', 'PWA + police embarquée : l’application marche sans réseau, en mode avion.'],
];
front.forEach(([t, d], i) => {
  const y = 1.85 + i * 0.68;
  s.addShape(pres.shapes.OVAL, { x: 0.95, y: y + 0.05, w: 0.42, h: 0.42, fill: { color: C.accent2 }, line: { color: C.accent2, width: 0 }, objectName: `Pastille ${i + 1}` });
  s.addText(String(i + 1), { x: 0.95, y: y + 0.05, w: 0.42, h: 0.42, fontSize: 13, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: `Numéro ${i + 1}` });
  s.addText([
    { text: t, options: { bold: true, color: C.accent4, fontSize: 11.5, breakLine: true } },
    { text: d, options: { color: C.text1, fontSize: 10 } },
  ], { x: 1.52, y, w: 3.5, h: 0.6, valign: 'top', margin: 0, isTextBox: true, objectName: `Point ${i + 1}` });
});
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 5.25, y: 2.07, w: 4.3, h: 2.562, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.accent5, width: 0.75 }, objectName: 'Cadre capture' });
s.addImage({ path: `${CAPTURES}/saisie-finale.png`, x: 5.38, y: 2.195, w: 4.04, h: 2.312, altText: 'Écran de saisie IodoSafe : formulaire patient à gauche, volume proposé en direct à droite', objectName: 'Capture saisie' });
s.addNotes("Côté interface, nous avons utilisé React avec TypeScript. Les écrans ont d'abord été dessinés en maquettes, puis validés, avant d'être codés.\n\n(Montrer la capture.)\n\nIci, l'écran de saisie : le formulaire à gauche, et à droite la carte bleue qui recalcule le volume proposé à chaque frappe, avec les alertes juste en dessous.\n\nNous avons pensé l'interface pour le soin : de grandes zones tactiles, faciles à toucher, aucune réponse cochée d'avance sur les antécédents pour ne rien oublier, et des alertes qui associent toujours une couleur, une icône et un mot, pour qu'elles restent lisibles par tous. La même application s'adapte à une tablette et à un ordinateur, et elle marche en mode avion.");

// ---------- 4. Backend local ----------
s = pres.addSlide({ masterName: 'Contenu titre', sectionTitle: 'IodoSafe' });
decor(s);
s.addText('Backend : la logique sur l’appareil', { placeholder: 'title' });
s.addText('Des modules TypeScript purs, séparés de l’interface : testables un par un', { placeholder: 'sousTitre' });
grille(s, [
  ['Calculs', 'DFGe : CKD-EPI 2021 adulte, Schwartz enfant ; dose, volume et débit.'],
  ['Règles d’alerte', 'Gravité bloquant / attention / info, avec la règle appliquée et sa source (§).'],
  ['Circuit de validation', 'Urgence : rien ne bloque. Programmé : accord du radiologue avant l’injection.'],
  ['Traçabilité', 'Statuts de l’examen et journal en ajout seul : qui, quand, quoi.'],
  ['Comptes et PIN', 'Rôles et droits. PIN jamais stocké : empreinte PBKDF2 (Web Crypto).'],
  ['Configuration', 'Protocoles et règles modifiables par le radiologue ; historique par version.'],
  ['Stockage', 'IndexedDB via Dexie : examens, comptes, configurations, journal.'],
  ['Exports', 'Fiche d’injection PDF, historique CSV, sauvegarde et restauration JSON.'],
], 1.85, 1.35);
s.addNotes("Il n'y a pas de serveur : ce que nous appelons le backend, c'est cette logique qui tourne directement dans le navigateur.\n\n(Parcourir les cartes.)\n\nElle calcule le débit de filtration glomérulaire — avec CKD-EPI 2021 chez l'adulte et Schwartz chez l'enfant —, la dose d'iode, le volume et le débit. Elle applique les règles d'alerte, chacune avec la règle utilisée et sa source dans le document de référence. Elle gère le circuit de validation : en urgence l'avis peut généralement suivre l'injection ; en programmé, les alertes bloquantes demandent un accord.\n\nTout est tracé : qui a fait quoi, et quand. Le PIN n'est jamais stocké en clair. Le radiologue et le référent font évoluer les paramètres prévus par versions, et chaque examen garde la version avec laquelle il a été réalisé. Enfin, on peut exporter la fiche en PDF, l'historique en CSV, et sauvegarder toutes les données.");

// ---------- 5. Qualité et sécurité ----------
s = pres.addSlide({ masterName: 'Contenu titre', sectionTitle: 'IodoSafe' });
decor(s);
s.addText('Qualité et sécurité', { placeholder: 'title' });
s.addText('Un prototype pédagogique vérifié à chaque étape (non marqué CE)', { placeholder: 'sousTitre' });
const stats = [
  ['400+', 'tests automatisés (calculs, alertes, traçabilité)'],
  ['0', 'valeur clinique codée en dur, vérifié par un test'],
  ['0', 'serveur : données uniquement sur l’appareil'],
  ['3', 'rôles : manipulateur, radiologue, référent'],
];
const sw = (8.6 - 3 * 0.16) / 4;
stats.forEach(([n, l], i) => {
  const x = 0.95 + i * (sw + 0.16);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.85, w: sw, h: 1.55, rectRadius: 0.06, fill: { color: C.background2 }, line: { color: C.accent5, width: 0.75 }, objectName: `Chiffre ${i + 1} cadre` });
  s.addText(n, { x: x + 0.1, y: 1.92, w: sw - 0.2, h: 0.75, fontFace: 'Lilita One', fontSize: 40, color: C.accent1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: `Chiffre ${i + 1}` });
  s.addText(l, { x: x + 0.15, y: 2.68, w: sw - 0.3, h: 0.62, fontSize: 10, color: C.text1, align: 'center', valign: 'top', margin: 0, isTextBox: true, objectName: `Chiffre ${i + 1} légende` });
});
grille(s, [
  ['Valeurs sourcées', 'Chaque alerte cite le § du document ; les déductions sont marquées « à valider ».'],
  ['Jamais deviner', 'Donnée manquante = pas de calcul et une alerte, jamais une valeur inventée.'],
  ['Décision médicale', 'L’outil propose ; le radiologue décide. Tout écart est tracé.'],
  ['Vérification croisée', 'Calculs comparés à un programme de référence indépendant (Python).'],
], 3.62, 1.2);
s.addNotes("Pour un outil d'aide à la décision, la fiabilité passe avant tout.\n\n(Montrer les chiffres.)\n\nPlus de 400 tests automatiques vérifient les calculs, les alertes et la traçabilité à chaque modification. Un test parcourt tout le code pour garantir qu'aucune valeur clinique n'y est écrite en dur. Les calculs sont aussi comparés à un programme de référence indépendant. Et quand une donnée manque, l'application ne devine jamais : elle n'affiche pas de valeur et le signale.\n\nPour conclure : IodoSafe propose, le radiologue décide, et tout est tracé. C'est un prototype pédagogique, sa configuration doit encore être validée par le service et il n'est pas marqué CE — mais chaque valeur à valider est déjà repérée et listée.\n\n(Transition vers la démo.)");

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('écrit', OUT);
})();
