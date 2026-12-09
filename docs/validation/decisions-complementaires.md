# Décisions complémentaires

Décisions données par l'utilisateur après lecture de `IodoSafe-Réponses-aux-13-points-à-trancher.pdf`. Elles précisent ce document en cas d'ambiguïté.

1. **Grossesse possible :** l'avis du radiologue est demandé même en urgence et reste obligatoire avant la clôture. Si la grossesse est inconnue, afficher une alerte invitant à compléter ou confirmer l'information.
2. **Débit adulte en perfusion :** proposer 5 mL/s par défaut, avec le statut « à valider ». Le calcul fondé sur une durée cible est reporté.
3. **Pédiatrie :** calculer le DFGe avec Schwartz, mais ne proposer automatiquement ni volume ni débit tant que le protocole pédiatrique n'est pas validé ; demander un protocole au radiologue.
4. **Risque rénal :** proposer le bas de la fourchette comme indication, sans le présenter comme un plafond validé ; afficher « dose minimale utile » et demander un avis médical. Le plafond configurable reste vide tant que le service ne l'a pas fixé.
5. **Injection malgré un refus préalable :** même en urgence, exiger la confirmation et son motif avant l'enregistrement de l'injection, et tracer l'identité et l'heure.
6. **Autres examens :** permettre la création d'examens de démonstration pour les six autres protocoles, avec une mention visible « protocole à valider ».
7. **Paramètres cliniques :** permettre au radiologue de modifier les valeurs des règles déjà prévues, avec leur source, leur statut et l'historique des versions. Ne pas créer de nouvelles règles automatiques ni ajouter de consignes libres dans cette première version.
