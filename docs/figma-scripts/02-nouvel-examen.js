// Écran « 02 Nouvel examen » (tablette + ordinateur), page Écrans (7:3) du fichier Figma IFC8VC755rsF38NRJn4Dep.
// Pas encore exécuté : la limite d'appels MCP du plan Starter a été atteinte le 2026-11-11.
// À relancer tel quel via use_figma. Les composants référencés existent déjà (page Composants).
const page = await figma.getNodeByIdAsync('7:3'); await figma.setCurrentPageAsync(page);
for (const n of page.children.filter(n=>n.name.startsWith('02'))) n.remove();
const G=id=>figma.getNodeByIdAsync(id);
const [bouton,boutonSec,champSet,tuileSet,ligneEx,statutSet,icUrg,icProg,icDeco] = await Promise.all(['8:2','13:2','13:22','13:37','13:51','13:50','13:62','13:68','13:73'].map(G));
const all = await figma.variables.getLocalVariablesAsync();
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const cid = cols.find(c=>c.name==='Couleurs – Clair').id, did = cols.find(c=>c.name==='Dimensions').id;
const C = n => all.find(v=>v.variableCollectionId===cid && v.name===n);
const Dv = n => all.find(v=>v.variableCollectionId===did && v.name===n);
const TS = {}; for (const s of await figma.getLocalTextStylesAsync()) TS[s.name]=s.id;
const shadow = (await figma.getLocalEffectStylesAsync()).find(s=>s.name==='Ombre / Carte').id;
for (const st of ['Regular','Medium','SemiBold','Bold']) await figma.loadFontAsync({family:'Montserrat',style:st});
const paint = v => figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0}},'color',C(v));
const fill=(n,v)=>{n.fills=[paint(v)];return n;};
const rad=(n,v)=>{for(const k of ['topLeftRadius','topRightRadius','bottomLeftRadius','bottomRightRadius']) n.setBoundVariable(k,Dv(v));};
const padAll=(n,v)=>{for(const k of ['paddingLeft','paddingRight','paddingTop','paddingBottom']) n.setBoundVariable(k,Dv(v));};
const gap=(n,v)=>n.setBoundVariable('itemSpacing',Dv(v));
const txt=(s,style,v)=>{const t=figma.createText();t.textStyleId=TS[style];t.characters=s;fill(t,v);return t;};
const setP=(i,o)=>{const p=i.componentProperties; const s={}; for(const k in p){const base=k.split('#')[0]; if(base in o) s[k]=o[base];} i.setProperties(s);};
const V=(set,name)=>set.children.find(c=>c.name===name);
const SHIELD='<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>';
const USER='<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>';
const svg=(inner,size,colorVar)=>{ const n=figma.createNodeFromSvg(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`); n.resize(size,size); n.fills=[]; for(const v of n.findAll(x=>'strokes' in x && x.strokes.length)) v.strokes=[paint(colorVar)]; return n; };

function build(name,W,H,x,y,rightW){
  const s=figma.createFrame(); s.name=name; s.resize(W,H); s.x=x; s.y=y; fill(s,'bg/page'); s.layoutMode='VERTICAL'; s.primaryAxisSizingMode='FIXED'; s.counterAxisSizingMode='FIXED'; padAll(s,'espace/xl'); gap(s,'espace/lg');
  const top=figma.createAutoLayout('HORIZONTAL',{name:'Barre',counterAxisAlignItems:'CENTER'}); top.fills=[]; s.appendChild(top); top.layoutSizingHorizontal='FILL'; gap(top,'espace/md');
  const logo=figma.createAutoLayout('HORIZONTAL',{name:'Logo',primaryAxisAlignItems:'CENTER',counterAxisAlignItems:'CENTER'}); top.appendChild(logo); logo.resize(48,48); logo.cornerRadius=24; fill(logo,'bg/accent'); logo.appendChild(svg(SHIELD,26,'text/on-accent'));
  top.appendChild(txt('IodoSafe','Titre 2','text/primary'));
  const sp=figma.createFrame(); sp.fills=[]; sp.name='Espace'; top.appendChild(sp); sp.layoutSizingHorizontal='FILL'; sp.resize(sp.width,1);
  const who=figma.createAutoLayout('HORIZONTAL',{name:'Utilisateur',itemSpacing:12,counterAxisAlignItems:'CENTER'}); who.fills=[]; top.appendChild(who);
  const av=figma.createAutoLayout('HORIZONTAL',{primaryAxisAlignItems:'CENTER',counterAxisAlignItems:'CENTER'}); who.appendChild(av); av.resize(44,44); av.cornerRadius=22; fill(av,'bg/accent-subtle'); av.appendChild(svg(USER,22,'text/accent'));
  const wc=figma.createAutoLayout('VERTICAL',{itemSpacing:0}); wc.fills=[]; who.appendChild(wc); wc.appendChild(txt('Manipulateur Démo','Corps fort','text/primary')); wc.appendChild(txt('Manipulateur','Légende','text/secondary'));
  const deco=boutonSec.createInstance(); top.appendChild(deco); setP(deco,{'Libellé':'Se déconnecter','Icône choisie':icDeco.id});
  const body=figma.createAutoLayout('HORIZONTAL',{name:'Corps'}); body.fills=[]; s.appendChild(body); body.layoutSizingHorizontal='FILL'; body.layoutSizingVertical='FILL'; gap(body,'espace/lg');
  const left=figma.createAutoLayout('VERTICAL',{name:'Carte nouvel examen'}); body.appendChild(left); left.layoutSizingHorizontal='FILL'; left.layoutSizingVertical='FILL'; fill(left,'bg/surface'); rad(left,'rayon/lg'); padAll(left,'espace/xl'); gap(left,'espace/lg'); left.effectStyleId=shadow;
  left.appendChild(txt('Nouvel examen','Titre 1','text/primary'));
  const row=figma.createAutoLayout('HORIZONTAL',{name:'Numéro'}); row.fills=[]; left.appendChild(row); row.layoutSizingHorizontal='FILL'; gap(row,'espace/md');
  const f=V(champSet,'État=Focus').createInstance(); row.appendChild(f); f.layoutSizingHorizontal='FILL'; setP(f,{'Valeur':'│'});
  const bw=figma.createAutoLayout('VERTICAL',{name:'Aligne bouton',paddingTop:28}); bw.fills=[]; row.appendChild(bw); const sc=boutonSec.createInstance(); bw.appendChild(sc);
  left.appendChild(txt('TYPE D’EXAMEN','Libellé','text/secondary'));
  const tiles=figma.createAutoLayout('HORIZONTAL',{name:'Type'}); tiles.fills=[]; left.appendChild(tiles); tiles.layoutSizingHorizontal='FILL'; gap(tiles,'espace/md');
  const t1=V(tuileSet,'État=Sélectionné').createInstance(); tiles.appendChild(t1); t1.layoutSizingHorizontal='FILL'; setP(t1,{'Titre':'Urgence AVC','Description':'Rien ne bloque l’examen. L’avis du radiologue peut être donné après coup.','Icône':icUrg.id});
  const t2=V(tuileSet,'État=Défaut').createInstance(); tiles.appendChild(t2); t2.layoutSizingHorizontal='FILL'; setP(t2,{'Titre':'Programmé','Description':'Une alerte bloquante attend l’avis du radiologue avant l’injection.','Icône':icProg.id});
  t1.layoutSizingVertical='FILL'; t2.layoutSizingVertical='FILL';
  const fl=figma.createFrame(); fl.fills=[]; fl.name='Espace'; left.appendChild(fl); fl.layoutSizingVertical='FILL'; fl.resize(1,fl.height);
  const go=bouton.createInstance(); left.appendChild(go); go.layoutSizingHorizontal='FILL'; setP(go,{'Libellé':'Commencer la saisie'});
  const right=figma.createAutoLayout('VERTICAL',{name:'Examens en cours'}); body.appendChild(right); right.resize(rightW,100); right.layoutSizingVertical='FILL'; fill(right,'bg/surface'); rad(right,'rayon/lg'); padAll(right,'espace/lg'); gap(right,'espace/sm'); right.effectStyleId=shadow;
  right.appendChild(txt('Examens en cours','Titre 2','text/primary'));
  right.appendChild(txt('Reprendre un examen non clôturé.','Corps','text/secondary'));
  for (const [num,det,st] of [['Examen 254187','Urgence AVC · 08:12','Statut=Injecté'],['Examen 254203','Urgence AVC · 09:47','Statut=Préparé'],['Examen 254219','Programmé · 10:05','Statut=En cours']]){
    const r=ligneEx.createInstance(); right.appendChild(r); r.layoutSizingHorizontal='FILL'; setP(r,{'Numéro':num,'Détail':det});
    const chip=r.findOne(n=>n.type==='INSTANCE'); chip.swapComponent(V(statutSet,st)); }
  const fl2=figma.createFrame(); fl2.fills=[]; fl2.name='Espace'; right.appendChild(fl2); fl2.layoutSizingVertical='FILL'; fl2.resize(1,fl2.height);
  right.appendChild(txt('Voir l’historique','Bouton','text/accent'));
  return s;
}
const a=build('02 Nouvel examen · Tablette',1194,834,2800,0,400);
const b=build('02 Nouvel examen · Ordinateur',1440,900,2800,1000,460);
return {tablette:a.id, ordinateur:b.id};
