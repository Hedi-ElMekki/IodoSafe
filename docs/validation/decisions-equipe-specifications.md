# IodoSafe — Points à trancher en équipe

**Objet :** préparer les décisions avant l’adaptation du prototype à la spécification finale « IodoSafe_finale_thistimeforreaal.docx ».


**Statut :** document de discussion. Les décisions cliniques et les valeurs de protocole doivent être confirmées par les personnes compétentes du service. Le prototype utilise uniquement des données fictives. Les rappels ci-dessous décrivent la configuration actuelle : les valeurs marquées « démo » ou « à valider » ne constituent pas des protocoles cliniques validés.

## 1. Périmètre et priorité de la présentation

**Question :** Les sept types d’examens doivent-ils tous être opérationnels pour la présentation, ou faut-il présenter en priorité un parcours complet puis montrer les autres comme fonctionnalités à venir ?

**Contexte :** l’application actuelle est centrée sur la perfusion cérébrale ; la nouvelle spécification couvre sept examens.


## 2. Patients pédiatriques

**Questions :**
- Quelle formule de fonction rénale faut-il utiliser pour les patients de moins de 18 ans ? **Actuellement :** Schwartz révisée avec la taille ; la limite adulte de 18 ans est à valider et une information est affichée hors de la plage de validation configurée (1 à moins de 16 ans). Faut-il conserver ce fonctionnement ?
- Les volumes et débits des sept examens concernent-ils les enfants ? **Actuellement :** la dose pédiatrique de démonstration est de 370 mgI/kg, plafonnée à 14,8 gI ; le débit de perfusion proposé est de 5 mL/s. Sinon, quels protocoles pédiatriques appliquer et à partir de quelles sources ?
- En l’absence de protocole pédiatrique validé pour un examen, quel message et quel parcours faut-il prévoir ?

**Contexte :** la spécification indique CKD-EPI 2021 et des volumes par examen sans détailler leur application aux enfants ; le prototype possède déjà un parcours pédiatrique distinct.


## 3. Clairance mesurée et DFGe

**Questions :** **Actuellement :** la clairance mesurée n’est pas saisie ; le DFGe adulte utilise CKD-EPI 2009 par défaut, choix à valider (CKD-EPI 2021 est aussi disponible dans la configuration). La saisie de la clairance mesurée est-elle nécessaire pour la présentation ? Si elle est saisie, remplace-t-elle le DFGe pour toutes les règles, pour certaines seulement, ou reste-t-elle informative ? Comment gérer ses unités et la comparaison aux seuils ?

**Contexte :** la clairance mesurée est exprimée en mL/min dans le document, tandis que le DFGe et les seuils sont exprimés en mL/min/1,73 m². Le document ne définit pas leur utilisation commune.


## 4. Grossesse et avis radiologique en urgence

**Question :** En urgence, faut-il conserver l’obligation actuelle d’obtenir un avis radiologique avant la clôture lorsqu’une grossesse est possible, ou appliquer un autre circuit ? Que faire si la grossesse est « inconnue » ?

**Contexte :** la nouvelle spécification transforme les alertes bloquantes en alertes d’attention en urgence ; le prototype impose actuellement un avis avant clôture en cas de grossesse possible.


## 5. Refus médical, écarts et validation

**Questions :**
- **Actuellement :** la tolérance d’écart configurée est de 0 %, à valider ; l’écart à la proposition est tracé et soumis à avis. Quelles modifications du volume exigent un avis du radiologue : tout écart à la proposition, seulement une sortie de fourchette, ou une autre règle ?
- Pour un examen à volume fixe, quelle règle appliquer si le volume est modifié ?
- **Actuellement :** aucune réduction chiffrée de dose liée au risque rénal n’est configurée ; une consigne est affichée. En cas de risque rénal, quel plafond s’applique et comment le radiologue autorise-t-il un dépassement ?
- Après un refus avant injection, faut-il conserver la confirmation tracée « injecté malgré l’avis défavorable » ? Quelle procédure appliquer en urgence ?

**Contexte :** le prototype trace déjà les écarts et les avis ; la nouvelle spécification introduit une validation hors fourchette et un plafond lié au risque rénal.


## 6. Données obligatoires et urgence

**Questions :** **Actuellement :** les calculs dépendent des données nécessaires à chacun et des alertes signalent les informations manquantes ; en urgence, l’avis peut généralement être donné après coup, avec l’exception de la grossesse pour la clôture. Quels champs manquants empêchent chaque calcul, la préparation, l’injection ou la clôture ? En urgence, lesquels peuvent rester vides avec une alerte ? Une réponse « inconnu » satisfait-elle l’obligation de saisie pour chaque champ concerné ?

**Contexte :** l’arbre demande de suspendre les calculs si des champs obligatoires manquent, mais prévoit aussi une créatinine facultative en urgence et des alertes pour certaines données manquantes.


## 7. Débits et sécurité de la voie d’injection

**Questions :**
- Quel débit proposer pour le scanner cérébral, dont le débit n’est pas précisé ? **Actuellement :** seul le protocole de perfusion est configuré.
- **Actuellement :** les limites des cathéters 18 G et 20 G sont vides, à valider ; l’application demande de vérifier la notice. Quelles limites de débit appliquer aux cathéters 18 G, 20 G et autres, et selon quelle notice ou quel protocole ?
- **Actuellement :** aucun débit réduit pour veines fragiles n’est configuré ; une consigne est affichée. Quelle réduction appliquer pour des veines fragiles, une ponction au poignet ou à la main, ou un enfant ? Si aucune valeur n’est disponible, quelle consigne afficher ?
- Pour la perfusion (nouvelle plage 5–10 mL/s), quelle valeur proposer par défaut et sur quelle base ? **Actuellement :** plage de démonstration 4–6 mL/s et proposition de 5 mL/s.


## 8. Seuil artériel de deuxième passage

**Question :** **Actuellement :** le même seuil configuré de 30 mL/min/1,73 m² est utilisé pour la voie veineuse et le second passage artériel ; le premier passage utilise 45. Le seuil rénal de 30 mL/min/1,73 m² proposé pour la voie artérielle de deuxième passage est-il confirmé ? Quel statut et quelle source lui attribuer ?

**Contexte :** la spécification le présente comme une valeur par défaut à valider, non précisée dans le rapport.


## 9. Hydratation

**Questions :** **Actuellement :** l’application calcule une plage de 7 à 15 mL/kg lorsque le DFGe est sous le seuil rénal ; elle demande d’adapter l’hydratation en cas d’insuffisance cardiaque ou de DFGe inférieur à 15, sans fixer de volume adapté. La plage totale indiquée de 7 à 15 mL/kg est-elle confirmée pour le périmètre du projet ? Quelle répartition avant, pendant et après l’injection faut-il afficher ? En cas d’insuffisance cardiaque ou de DFGe très bas, quelle consigne afficher tant qu’aucune adaptation n’est fixée ?

**Contexte :** la spécification ne donne pas de répartition et demande une adaptation à fixer avec le médecin pour certains patients.


## 10. Bêtabloquants et définition du patient à risque

**Questions :**
- **Actuellement :** le traitement bêtabloquant et la règle R15 ne sont pas renseignés dans le parcours ; l’asthme est déjà recueilli. La règle R15 et son texte d’action sont-ils validés, y compris le renforcement en présence d’asthme ?
- **Actuellement :** les alertes sont affichées individuellement, sans cet indicateur global fondé sur R01 à R15. Confirme-t-on la définition proposée du patient à risque : au moins une des règles R01, R02, R05, R08, R09, R10 ou R15 ?
- Quel libellé afficher tant que ces éléments ne sont pas validés ?

**Contexte :** les deux propositions sont explicitement marquées « à valider » dans la spécification.


## 11. Produits et concentration

**Questions :** **Actuellement :** deux produits génériques à 350 et 370 mgI/mL sont proposés ; leur liste est à valider. Quelle liste de produits et quelles concentrations doivent être proposées ? Faut-il autoriser la saisie libre du nom et de la concentration ? Confirme-t-on le seuil de 350 mgI/mL pour chacun des sept examens, y compris l’angio mort encéphalique où il est indiqué comme supposé ?


## 12. Cas de test et vocabulaire des résultats

**Questions :** **Actuellement :** l’application utilise des niveaux d’alerte, notamment information, attention et blocage, avec un circuit adapté à l’urgence. Comment faire correspondre les résultats « possible », « précaution » et « contre-indiquée » des exemples aux états « OK », « attention » et « bloquant » de l’arbre ? Qui complète les cas avec le type d’examen, la voie, les champs obligatoires et la distinction entre clairance et DFGe ?

**Contexte :** plusieurs exemples ne contiennent pas toutes les données nécessaires à une exécution reproductible, et leurs libellés diffèrent de ceux de l’arbre.


## 13. Anciennes données et documentation

**Questions :** Faut-il conserver et rendre consultables les examens et sauvegardes créés avec l’ancienne version ? Quels supports doivent être mis à jour avant la présentation : README, diaporama, vidéo, fiche imprimée et démonstration ?


