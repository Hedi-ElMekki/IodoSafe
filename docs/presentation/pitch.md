# Pitch IodoSafe — texte à dire (≈ 6 min avec la vidéo)

Repères : ~130 mots par minute, débit calme. Les phrases en *italique* sont des gestes ou des transitions.

**Déroulé :** Diapo 1 (≈ 50 s) → **vidéo de démo** `IodoSafe-demo.mp4` (1 min 26, muette, légendée) → Diapos 2 à 5 (≈ 3 min 45). Total ≈ 6 min.
Pendant la vidéo, pas besoin de parler : les légendes guident. Au besoin, souligner seulement l'étape 3 (« regardez, le volume apparaît dès que le produit est choisi »).

---

## Diapo 1 — Comment fonctionne IodoSafe (≈ 50 s, puis la vidéo)

En urgence AVC, le manipulateur doit préparer une injection de produit iodé en quelques minutes, avec des informations parfois incomplètes : pas encore de créatinine, des antécédents à vérifier. IodoSafe l'accompagne pas à pas.

*(Montrer les cartes de gauche à droite.)*

Il se connecte avec son PIN, crée l'examen avec son numéro — jamais le nom du patient —, puis saisit le patient sur un seul écran. Pendant qu'il tape, l'application propose en direct le volume, le débit et les alertes. Il vérifie, valide la préparation, enregistre l'injection réelle, et le radiologue donne son avis avant la clôture. En urgence, rien ne bloque l'examen : l'outil informe, il ne retarde pas la prise en charge.

*(Transition.)* Plutôt que de le décrire, voyons-le en 1 minute 30, sur un patient fictif.

*(Lancer la vidéo.)*

## Diapo 2 — Architecture : vue d'ensemble (≈ 1 min)

Techniquement, IodoSafe est une application web installable, une PWA. Elle s'ouvre comme un site, mais elle fonctionne sans internet et sans serveur : tout se passe sur la tablette ou l'ordinateur.

*(Suivre les flèches.)*

Elle est construite en trois couches bien séparées. Les écrans affichent et recueillent la saisie, mais ne contiennent aucune règle médicale. La logique fait tous les calculs et applique les règles d'alerte. Et les données sont stockées sur l'appareil lui-même.

*(Montrer la phrase du bas.)*

Autre choix fort : aucune valeur clinique n'est écrite dans le code. Les seuils, les doses, les débits viennent d'un fichier de configuration, et chaque valeur indique si elle vient du document source, si c'est une valeur de démonstration, ou si elle reste à valider par le service.

## Diapo 3 — Frontend : les écrans (≈ 1 min)

Côté interface, nous avons utilisé React avec TypeScript. Les écrans ont d'abord été dessinés en maquettes, puis validés, avant d'être codés.

*(Montrer la capture.)*

Ici, l'écran de saisie : le formulaire à gauche, et à droite la carte bleue qui recalcule le volume proposé à chaque frappe, avec les alertes juste en dessous.

Nous avons pensé l'interface pour le soin : de grandes zones tactiles, faciles à toucher, aucune réponse cochée d'avance sur les antécédents pour ne rien oublier, et des alertes qui associent toujours une couleur, une icône et un mot, pour qu'elles restent lisibles par tous. La même application s'adapte à une tablette et à un ordinateur, et elle marche en mode avion.

## Diapo 4 — Backend : la logique sur l'appareil (≈ 1 min)

Il n'y a pas de serveur : ce que nous appelons le backend, c'est cette logique qui tourne directement dans le navigateur.

*(Parcourir les cartes.)*

Elle calcule le débit de filtration glomérulaire — avec CKD-EPI chez l'adulte et Schwartz chez l'enfant —, la dose d'iode, le volume et le débit. Elle applique les règles d'alerte, chacune avec la règle utilisée et sa source dans le document de référence. Elle gère le circuit de validation : en urgence rien ne bloque, en programmé l'accord du radiologue est requis avant l'injection.

Tout est tracé : qui a fait quoi, et quand. Le PIN n'est jamais stocké en clair. Le référent fait évoluer la configuration par versions, et chaque examen garde la version avec laquelle il a été réalisé. Enfin, on peut exporter la fiche en PDF, l'historique en CSV, et sauvegarder toutes les données.

## Diapo 5 — Qualité et sécurité (≈ 45 s)

Pour un outil d'aide à la décision, la fiabilité passe avant tout.

*(Montrer les chiffres.)*

400 tests automatiques vérifient les calculs, les alertes et la traçabilité à chaque modification. Un test parcourt tout le code pour garantir qu'aucune valeur clinique n'y est écrite en dur. Les calculs sont aussi comparés à un programme de référence indépendant. Et quand une donnée manque, l'application ne devine jamais : elle n'affiche pas de valeur et le signale.

Pour conclure : IodoSafe propose, le radiologue décide, et tout est tracé. C'est un prototype pédagogique, sa configuration doit encore être validée par le service et il n'est pas marqué CE — mais chaque valeur à valider est déjà repérée et listée.

