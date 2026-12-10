# CONTRAST QUEST — confrontation au prototype IodoSafe

**Source :** `CONTRAST QUEST.pptx`, présentation transmise par le professeur, 44 diapositives. Les numéros ci-dessous renvoient aux diapositives. Les cas sont employés uniquement comme données pédagogiques.

## Limites de la comparaison

- **Mise à jour :** l'application permet de saisir la clairance et la créatinine. Après confirmation que la clairance provient de Cockcroft-Gault avec les mêmes données, elle peut afficher une estimation inverse. Celle-ci ne remplace pas une créatinine dosée et n'est pas utilisée pour le DFGe. Une alerte indicative non bloquante peut être configurée ; son seuil est vide tant que le service ne le fixe pas. Les diapositives ne permettent pas d'obtenir une créatinine dosée fiable à partir de la clairance fournie.
- Les diapositives donnent une **clairance de la créatinine en mL/min**, tandis que le prototype utilise le **DFGe en mL/min/1,73 m²**, calculé à partir de la créatinine, de l'âge et du sexe. La clairance fournie ne doit pas être saisie comme créatinine ou DFGe. La décision de l'équipe prévoit de ne pas utiliser la clairance mesurée dans cette version.
- Les cas ne fournissent généralement pas toutes les données demandées par l'application : créatinine sanguine, poids, date du dosage, voie, produit ou antécédents. Des champs manquants produisent donc légitimement des alertes. Aucun résultat global « possible », « précaution » ou « contre-indiquée » ne peut être comparé fidèlement à partir de ces seules données.
- Plusieurs demandes concernent des scanners thoraciques, abdomino-pelviens ou thoraco-abdomino-pelviens, absents des sept protocoles du prototype. Il ne faut pas leur substituer un autre examen comme s'il s'agissait du cas réel.
- Les diapositives de réponse affichent les trois choix ; les commentaires suivants expliquent les règles. Les correspondances proposées ci-dessous sont des lectures des commentaires, à confirmer par le professeur ou le radiologue.

## Cas et portée des vérifications

| Cas | Diapos | Données et enseignement | Vérification dans le prototype / limite |
|---|---|---|---|
| 1 | 7–11 | Urgence abdominale, clairance 100 ; aucun antécédent. Les commentaires distinguent notamment le terrain rénal et l'âge. | Scanner abdomino-pelvien absent ; clairance non utilisable comme DFGe ; données de calcul manquantes. Cas complet non exécutable. |
| 2 | 12–14 | Contrôle thoraco-abdomino-pelvien, clairance 25 ; hydratation parentérale à envisager. | Examen absent et clairance non convertible directement en DFGe. La règle d'hydratation est présente pour un DFGe sous le seuil ; les chiffres du cas ne permettent pas de la déclencher fidèlement. |
| 3 | 15–17 | Myélome, infection, clairance 54 ; le commentaire indique que le myélome seul ne suffit pas à qualifier le patient à risque rénal. | Examen absent ; le myélome n'est pas un champ dédié et la clairance ne peut pas remplacer le DFGe. Cas complet non exécutable. |
| 4 | 18–21 | Urgence abdominale, HTA, diabète, metformine, clairance 29 ; commentaire sur l'arrêt de la metformine dans certains cas. | HTA, diabète et metformine sont saisissables ; l'arrêt est conditionné au DFGe, à l'IRA ou à la voie artérielle de premier passage. Le DFGe manque et l'examen abdominal n'est pas proposé. |
| 5 | 22–24 | Hémodialyse chronique ; le commentaire indique que la dialyse n'est pas à elle seule une contre-indication. | Test partiel automatisé : en urgence, la dialyse seule ne crée pas de blocage ; l'application signale aussi l'absence d'évaluation rénale. Le scanner cervical demandé ne désigne pas nécessairement le protocole de rachis cervical proposé. |
| 6 | 25–26 | Patient âgé, diabète sous insuline, HTA, clairance 20, scanner thoracique. | Le cas ne fournit pas la créatinine nécessaire au DFGe ; le scanner thoracique manque. Les détails de l'insuline ne constituent pas une règle automatique dédiée. Cas complet non exécutable. |
| 7 | 27–29 | Allergie aux fruits de mer ; les commentaires ne la considèrent pas comme une contre-indication au contraste iodé. | Test partiel : une autre allergie n'est pas transformée en réaction antérieure au contraste iodé. Le prototype ne distingue pas le type précis d'allergie et affiche une information générique pour les autres allergies ; l'examen TAP manque. |
| 8 et suite | 30–35 | Réaction confirmée à Omnipaque, même produit seul disponible ; la prémédication ne supprime pas le risque décrit. | Test partiel : une réaction antérieure au contraste iodé déclenche une alerte bloquante en programmé avec avis radiologique. L'application ne distingue pas une allergie confirmée à une molécule précise, la disponibilité d'un autre produit ou une prémédication ; elle ne reproduit donc pas la conclusion spécifique du cas. |
| 9 | 36–39 | Grossesse à 33 semaines et urgence thoracique ; les commentaires mentionnent la nécessité de prévenir l'équipe pédiatrique dans certaines circonstances. | Test partiel : grossesse possible en urgence → alerte et avis du radiologue requis avant clôture. Le terme, le scanner thoracique et une alerte spécifique de suivi néonatal ne sont pas modélisés. |
| 10 | 40–42 | Patient en réanimation, contraste injecté la veille, clairance 80 ; commentaires sur les délais de 4 h / 48 h. | Test partiel : avec date sans heure, créatinine et état de dialyse inconnus, le prototype demande de vérifier le délai. La clairance donnée ne permet pas de conclure au DFGe requis pour appliquer la règle. |

## Tests ajoutés

`tests/domain/contrast-quest.test.ts` vérifie les comportements partiels des cas 5, 7, 8, 9 et 10. Les informations absentes restent vides ; ces vérifications ne remplacent ni les cas complets ni la validation des résultats attendus par le professeur ou le radiologue.

La même suite vérifie que la saisie des neuf valeurs chiffrées de clairance des diapositives, sans confirmation de la méthode, ne modifie ni le DFGe ni les alertes. Le cas 5 n'indique pas de clairance chiffrée. L'estimation inverse n'est calculable qu'après confirmation de la méthode et des données ; aucune de ces estimations ne constitue un dosage.

Pour constituer de véritables jeux de tests de bout en bout, il faut faire compléter les données manquantes et décider avec l'équipe si les examens hors périmètre doivent être ajoutés. Les exemples de DFGe à créer pour tester les seuils doivent être clairement identifiés comme des **cas synthétiques distincts**, pas comme les clairances mesurées des diapositives.
