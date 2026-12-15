# 0.6.163 — Correction de la forme juridique et de son actualisation

- La forme juridique issue de l'API Recherche d'entreprises est désormais normalisée : le code catégorie juridique Sirene (ex. 5710) est converti en libellé lisible (SAS) au lieu d'être affiché comme une forme juridique.
- Le libellé fourni explicitement par la source est prioritaire sur le code.
- La forme juridique déjà présente dans Novacab (`formeJuridique`) sert de source de référence lors du chargement de la fiche client, après les données de profil déjà lisibles.
- Les anciennes valeurs numériques enregistrées dans le profil ne sont plus affichées comme libellés. Si aucun libellé fiable n'est disponible, le champ reste à compléter plutôt que d'afficher un code erroné.
- Aucun autre champ ni aucune donnée historique n'est supprimé.
