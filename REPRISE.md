# IodoSafe : point de reprise

> Fichier à lire **en premier** par toute nouvelle session (Claude Code, Codex ou autre).
> Il résume tout le projet : ce qui est fait, comment on travaille, ce qui reste. Mis à jour le 5 décembre 2026.

## Mise à jour du 9 décembre 2026

- Les spécifications finales sont dans `IodoSafe_finale_thistimeforreaal.docx`, les réponses de l'équipe et les décisions complémentaires dans `docs/validation/`.
- Sept examens sont sélectionnables en démonstration, avec protocoles à valider. Les propositions adultes utilisent le protocole choisi ; aucun volume ou débit pédiatrique n'est proposé automatiquement. CKD-EPI 2021 et Schwartz sont utilisées selon l'âge.
- Paramètres : édition versionnée des protocoles et d'une sélection de règles cliniques par le radiologue ou le référent. Les anciennes configurations sont conservées et les anciens dossiers sont en lecture seule. La configuration est mise à jour une seule fois au démarrage sous une nouvelle version.
- Ajouts : bêtabloquants et indicateur de risque provisoires, réponses « inconnu », autre produit, antécédents séparés, poids estimé, contraste récent, motif obligatoire en cas de passage outre un refus, complément du lot / de la péremption / du calibre avant clôture.
- Le diaporama, sa capture, son pitch et la vidéo locale `docs/presentation/IodoSafe-demo-finale.mp4` ont été actualisés. Les vidéos MP4 restent ignorées par Git.
- Vérifications : tests Vitest, typage et build ; parcours fictifs urgence et programmé dans Chromium, parcours pédiatriques urgence et programmé, et parcours hors ligne avec génération PDF. Réexécuter les vérifications après tout changement.
- À terminer : validation des protocoles et résultats cliniques par l'équipe ; relecture indépendante de l'interface et du nouveau code ; gestion détaillée des références de cathéter et de leur pression, gestion à l'écran de la liste des produits et de leur famille ; test d'utilisabilité. Les valeurs à valider ne sont pas des protocoles approuvés pour un usage sur patient.

Les sections ci-dessous décrivent le contexte du 5 décembre ; les chiffres et le point de reprise y sont historiques.

## 1. Le projet en bref

- **Quoi :** application d'aide à la préparation de l'injection de produit de contraste iodé en **scanner de perfusion cérébrale (urgence AVC)**. Elle calcule le volume, le débit et les alertes pendant la saisie, et trace chaque décision.
- **Pour qui :** manipulateurs radio (saisie, préparation, injection) et radiologues (avis, validation des écarts) d'un CHU en Tunisie.
- **Contexte :** projet de cours (ingénierie biomédicale, encadré par un professeur de biophysique). **Prototype pédagogique, données fictives uniquement, non marqué CE.**
- **Document de référence :** `Compte-rendu-scanner-de-perfusion-cérébrale-AVC.pdf` (racine du projet). Toute valeur clinique cite sa section (§) ou la décision de phase 1 (Q1 à Q34).
- **Dépôt GitHub :** https://github.com/Hedi-ElMekki/IodoSafe (branche `main`).
- **Nom affiché :** « IodoSafe » (pas « IodoSafe 2.0 »).
- **Appareils :** tablette **et** ordinateur (responsive, clavier). Dans les textes, dire « appareil », pas « tablette ».

## 2. Lancer et vérifier

```bash
npm install          # première fois
npm run dev          # http://localhost:5173
npm test             # 400 tests (vitest) ; aussi : TZ=Africa/Tunis npx vitest run
npm run build        # tsc -b + vite build → dist/ (puis : rm -f tsconfig.tsbuildinfo)
npm run preview      # build servi sur http://localhost:4173 (hors ligne complet)
python3 -I tests/reference/reference_calculs.py   # calculs de référence indépendants (Python)
```

Comptes de démonstration (PIN publics) : Manipulateur `1111`, Radiologue `2222`, Référent `3333`.
PIN, caméra et hors ligne exigent `https://` ou `http://localhost` (pas `http://192.168…`).

## 3. Architecture

PWA hors ligne, sans serveur : React 18 + TypeScript + Vite + Tailwind, stockage IndexedDB (Dexie, base « iodosafe-2 »), scan code-barres zxing, police Montserrat embarquée (@fontsource).

| Dossier | Rôle |
|---|---|
| `src/config/` | **Toutes** les valeurs cliniques (`config-defaut.json`) avec origine + statut (`source` / `demo` / `a_valider`), types, contrôle, versionnement |
| `src/domain/` | Calculs et règles : eDFG (CKD-EPI 2009/2021, Schwartz), créatinine, dose, injection, hydratation, écart, alertes. API clé : `analyser(dossier, config)` dans `alertes.ts` |
| `src/traca/` | Comptes et PIN (PBKDF2), circuit examen (préparation, injection, avis, clôture), stockage, fiche d'injection, exports CSV/JSON, scan |
| `src/ui/` | Écrans : Connexion (PIN), Accueil, parcours d'examen en 5 étapes (Saisie, Vérification, Validation, Injection, Clôture), Historique, Paramètres |
| `tests/` | 400 tests, dont `aucune-valeur-en-dur.test.ts` (échoue si une valeur clinique est recopiée dans `src/` ; seule exemption `src/domain/affichage.ts`) et des tests aléatoires |

Règles métier importantes :
- En **urgence**, rien ne bloque l'examen ; le radiologue peut donner son avis après coup. Seule la **grossesse** bloque la clôture tant qu'il n'y a pas d'avis.
- En **programmé**, une alerte bloquante attend l'avis du radiologue avant l'injection.
- Un refus du radiologue donné avant l'injection impose une confirmation tracée « injecté malgré l'avis défavorable » (`malgreRefus: true`).
- Jamais de nom de patient : numéro d'examen ou de dossier seulement.
- Alertes = couleur + icône + mot. Une donnée manquante n'est jamais devinée : l'application alerte.

## 4. Ce qui a été fait (chronologie)

1. **Phase 1 (10/11)** : 34 décisions de cadrage (Q1 à Q34) avec l'utilisateur.
2. **Phase 2** : plan de réalisation validé.
3. **Phase 3, parties 1 à 4 (10–11/11)** : configuration, calculs, règles d'alerte, traçabilité et comptes. Chaque partie relue deux fois par un vérificateur indépendant.
4. **Design (11/11)** : références `docs/inspiration/` (base EHR-Med), maquettes Figma « IodoSafe 2.0 — Design » (https://www.figma.com/design/IFC8VC755rsF38NRJn4Dep), HTML dans `docs/maquettes/`.
5. **Partie 5, interface (11/11)** : tous les écrans codés selon les maquettes, parcours complet vérifié dans Chromium (tablette 1194×834 et ordinateur 1440×900), captures dans `docs/captures/`.
6. **Présentation (11–12/11)** : diaporama architecture `docs/presentation/IodoSafe-architecture.pptx` + PNG 4K, pitch `docs/presentation/pitch.md`, vidéo de démo (MP4 locaux, **non versionnés**). Démo présentée le 12/11/2026.
7. **Après la démo** :
   - bandeau rouge « Prototype pédagogique » retiré de l'écran (`src/App.tsx`) ; la mention reste sur la fiche imprimée, dans le manifeste PWA et dans la configuration ;
   - dépôt Git créé et poussé sur GitHub (vidéos exclues par `*.mp4`) ;
   - **identité visuelle complète** dans `docs/branding/` (voir son README) : planche 3×3, charte graphique PDF de 12 pages, logos SVG/PNG, icônes d'application, 3 affiches A3, bannières. Promesse « Chaque millilitre, vérifié. », signature « IodoSafe propose, le radiologue décide. ». Le logo de l'application n'a pas été redessiné.

**Non commité au 5/12 :** `docs/branding/`, la ligne `*.mp4` du `.gitignore`, ce fichier. À commiter.

## 5. Ce qu'il reste à faire

### A. Valeurs cliniques à faire fixer par le service (bloquant pour un vrai usage)
Sur 43 paramètres : 24 « source », **7 « démo »**, **12 « à valider »** (liste à jour dans l'onglet Paramètres).
- Démo : grille de dose adulte (12,95 / 14,8 / 18,5 gI), dose pédiatrique 370 mgI/kg, plafond pédiatrique 14,8 gI, protocole AVC (débit 4–6 et 5 mL/s, sérum 40 mL, délai 6 s).
- Vides (l'application alerte) : plage de poids, débit max par cathéter 18G/20G, débit max veines fragiles, réduction de dose si risque rénal, plage de vraisemblance de la créatinine, durée de conservation (avec le DPO).
- À confirmer : âge adulte 18 ans, CKD-EPI 2009 ou 2021 (labo du CHU), unité créatinine µmol/L, tolérance d'écart 0 %, rappel de sauvegarde 7 jours, liste des produits.
- Pas d'éditeur de configuration à l'écran : le référent importe un JSON (`preparerImportConfig`).

### B. Vérifications jamais faites
- Relecture indépendante de la **partie 5 (interface)**.
- Mode **programmé** testé de bout en bout dans l'interface.
- **Parcours pédiatrique** testé dans l'interface.
- Test **hors ligne / mode avion**, y compris l'impression de la fiche.
- Vérification finale des **7 critères de réussite** (Q34) : urgence < 30 s et ≤ ~10 touches ; 100 % des tests numériques ; aucune valeur en dur ; chaque règle du §10.3 testée ; hors ligne avec PDF ; traçabilité complète ; aucune divergence ouverte après revue indépendante.
- **Test d'utilisabilité** avec 3 à 5 personnes.

### C. Réglementaire
- **Note réglementaire jamais rédigée** (prévue) : comparaison MDR règle 11, ISO 14971, IEC 62304, cadre tunisien à vérifier.
- Un vrai usage exige marquage CE ou homologation, analyse de risques, conformité protection des données (INPDP, DPO).

### D. Technique (déploiement)
- Remplacer `public/icon.svg` (ancienne goutte, hors charte) par les icônes de `docs/branding/icones-app/`.
- `vite.config.ts` : nom du manifeste « IodoSafe — prototype pédagogique » et `theme_color: '#0f172a'` hors charte (bleu `#326BF1`).
- Hébergement **HTTPS** (ex. GitHub Pages) pour une démo en ligne.
- Limites connues (README) : données en clair dans IndexedDB, PIN faible sans serveur, le référent peut réinitialiser un PIN de radiologue puis signer à sa place (tracé, pas empêché), sauvegarde manuelle seulement, comptes démo à PIN publics à remplacer.
- Plus tard : thème sombre, authentification serveur et synchronisation, lien avec RIS/DPI.

## 6. Point de reprise

**Prochaine étape suggérée** (à confirmer avec l'utilisateur) :
1. Commiter `docs/branding/`, `.gitignore`, `REPRISE.md`.
2. Correctifs rapides de déploiement (D) : icône PWA, nom et couleur du manifeste. **Ne pas modifier l'UX/UI** sans accord explicite.
3. Vérifications (B), en commençant par une relecture indépendante de l'interface et le mode programmé.
4. Rédiger la note réglementaire (C).
5. Préparer avec l'utilisateur la liste des valeurs à soumettre au référent clinique (A).

## 7. Méthode de travail (à respecter)

- Échanges **en français**, vocabulaire accessible ; expliquer les termes médicaux et réglementaires. L'utilisateur code à un niveau intermédiaire/avancé.
- **Ne jamais inventer de valeur clinique** : champ vide + statut « à valider » + alerte. Chaque valeur et chaque alerte cite sa source ; une déduction est marquée « déduction, à valider ».
- Pour une décision : une question à la fois, options a/b/c avec une recommandation.
- Chaque partie est présentée ainsi : « Ce que fait cette partie », « Livrable / code », « Vérification », « Sources des valeurs », « Mes étapes d'action ». Attendre le retour de l'utilisateur avant la partie suivante.
- **Créateur ≠ vérificateur** : après chaque partie, faire relire par un agent neuf (lecture seule), corriger, puis contre-vérification.
- Avant de rendre : `npx vitest run`, `npx tsc -b` (puis `rm -f tsconfig.tsbuildinfo`), `npx vite build`.
- Design : thème clair seulement pour l'instant ; jetons dans `tailwind.config.js` (bleu `#326BF1`, Montserrat, cartes arrondies 24 px, boutons en pilule, cibles ≥ 48 px). L'utilisateur veut valider le design avec lui (références → palette → Figma), pas qu'on le devine.
- L'utilisateur lance souvent son propre serveur `vite` : ne jamais l'arrêter, n'arrêter que les processus qu'on a lancés soi-même.
- Scripts de rendu (`docs/demo/*.mjs`, `docs/branding/generer-branding.mjs`) : ils utilisent `puppeteer-core` (non installé dans le projet, à installer dans un dossier à part) et `/usr/bin/chromium`.
