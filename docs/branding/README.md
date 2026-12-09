# Identité visuelle IodoSafe

Tout part du logo et des couleurs de l'application (rond bleu #326BF1, bouclier coché, Montserrat). L'application n'est pas modifiée.

| Dossier / fichier | Contenu |
|---|---|
| `IodoSafe-planche-identite.png` | Planche 3 × 3 (3840 × 2400) : logo, construction, application, promesse, couleurs, typographie, étiquette, image, composants |
| `charte/IodoSafe-charte-graphique.pdf` | Charte en 12 pages (marque, logo, construction, déclinaisons, interdits, couleurs, typographie, composants, image, ton, applications) ; aperçus PNG dans `charte/apercus/` |
| `logo/` | Logos en SVG vectoriels (mot vectorisé, aucune police requise) et PNG transparents : principal, blanc, sur bleu, monochrome, empilé, icône |
| `icones-app/` | Icônes d'application 16 à 1024 px, Apple 180 px, Android « maskable » 512 px |
| `affiches/` | 3 affiches A3 en PDF (impression) et PNG 2480 × 3508 |
| `reseaux/` | Bannière GitHub 1280 × 640, bannière LinkedIn 1584 × 396, visuel carré 1080 |

**Promesse :** « Chaque millilitre, vérifié. » · **Signature :** « IodoSafe propose, le radiologue décide. »

## Régénérer

```bash
npm i puppeteer-core            # dans un dossier à part
PUPPETEER=<dossier>/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js node generer-branding.mjs
```

`mot-vectoriel.py` refait `mot-iodosafe.json` (contours du mot « IodoSafe » en Montserrat SemiBold, avec crénage) si la police change.
