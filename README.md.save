# IodoSafe 2.0 — prototype pédagogique

> **Ne pas utiliser sur patient.** Aide à la préparation de l'injection de produit de contraste iodé
> en scanner de perfusion (AVC). Données fictives uniquement. Statut réglementaire : voir `docs/` (à venir).

Source de référence : `Compte-rendu-scanner-de-perfusion-cérébrale-AVC.pdf`.

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests (Vitest)
npm run build    # typage + build PWA (hors ligne)
```

## Organisation

| Dossier | Contenu |
|---|---|
| `src/config/` | **Toutes** les valeurs cliniques (`config-defaut.json`), leur type, leur contrôle et leur versionnement |
| `src/domain/` | Calculs et règles (parties 2 et 3) — aucune valeur clinique en dur, vérifié par test |
| `src/traca/` | Traçabilité (partie 4) : comptes et PIN, circuit de validation, stockage local, fiche, exports, scan |
| `src/ui/` | Écrans (provisoires jusqu'à la partie 5) |
| `tests/` | Tests ; `aucune-valeur-en-dur.test.ts` échoue si une valeur de la configuration est recopiée dans `src/` |

## Statut des valeurs

Chaque valeur de la configuration porte une **origine** (section du document, publication ou choix de la
phase 1) et un **statut** :

- **source** : document de référence, publication ou choix validé ;
- **démo** : exemple pour tester, à remplacer par la valeur du service ;
- **à valider** : à fournir ou confirmer par le service (peut être vide : l'application alerte au lieu de deviner).

L'onglet « Paramètres » liste tous les paramètres avec leur statut.

## Comptes de démonstration

Créés au premier lancement. **Fictifs : ces PIN sont publics et ne protègent rien.**

| Compte | Rôle | PIN |
|---|---|---|
| Manipulateur Démo | saisit, valide la préparation, enregistre l'injection, clôture | `1111` |
| Radiologue Démo | idem + avis médical (avant injection ou après coup) | `2222` |
| Référent Démo | configuration, comptes, restauration, purge (ne réalise pas d'examen) | `3333` |

Le PIN du radiologue est redemandé à chaque avis. Après 5 essais ratés, le compte attend 30 s (les
autres comptes restent utilisables). Déconnexion automatique après 15 min sans action.

## Traçabilité (partie 4)

- Chaque examen garde : la version de la configuration, la saisie, les doses proposée / choisie /
  injectée (mL et gI), le débit, le lot, la péremption, l'heure, les alertes avec leur règle et leur
  source, les avis du radiologue (qui, quand, accord ou refus), les incidents, et un **journal** en
  ajout seul (le stockage refuse un journal réécrit).
- **Fiche d'injection** : bouton « Imprimer / PDF » (impression du navigateur, fonctionne hors ligne).
- **Exports** : historique CSV (tableur), sauvegarde complète JSON (restaurable par le référent),
  configuration JSON. Un rappel de sauvegarde apparaît après le délai configuré.
- **Conservation** : aucune suppression tant que la durée n'est pas fixée avec le DPO.
- **Scan** d'étiquette ou de lot par la caméra : facultatif, la saisie manuelle reste possible.

## Limites connues (prototype)

- Les données sont **en clair** dans le navigateur de la tablette (IndexedDB) : pas de chiffrement au repos.
- Un PIN de 4 à 6 chiffres ne résiste pas à quelqu'un qui copie la base (au plus un million de
  combinaisons) : l'empreinte PBKDF2 ralentit, sans plus. Authentification serveur : version suivante.
- Le référent peut réinitialiser le PIN d'un radiologue, puis signer à sa place : c'est tracé dans le
  journal de l'application, mais pas empêché (séparation des rôles à organiser par le service).
- Le garde-fou du journal protège contre une erreur du programme, pas contre une modification
  volontaire avec les outils du navigateur.
- Le PIN, la caméra et l'installation hors ligne exigent un **contexte sécurisé** : `https://` ou
  `http://localhost`. Une adresse `http://192.168…` sur le réseau local ne fonctionne pas.
