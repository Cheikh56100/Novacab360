# NOVACAB 360 — Version 0.8.19

## Mutualisation des règles AGE / AGO

- Les règles de forme juridique, d'éligibilité annuelle, de date de clôture, de délai légal indicatif à six mois et de statut sont désormais centralisées dans `@novacab/annual-filings`.
- Process et Compta consomment le même moteur de règles ; les adaptateurs locaux ne contiennent plus de logique métier dupliquée.
- Correction d'une divergence de date : Process utilisait la date calendaire locale tandis que Compta utilisait la date UTC. Le calcul du retard utilise maintenant la date locale dans les deux applications.
- L'import des preuves Infogreffe reste une capacité de Process ; la mutualisation porte sur les règles métier partagées et ne modifie aucun statut opérationnel.
- Aucun schéma, aucune donnée et aucune migration Supabase n'ont été modifiés.

## Vérifications

- Tests Core : 82 réussis, 0 échec.
- Tests Process : 772 réussis, 1 ignoré, 0 échec.
- Tests Compta : 321 réussis, 0 échec.
- Total : 1 175 réussis, 1 ignoré, 0 échec.
- Audit des chemins communs : 165 chemins présents dans les deux applications ; après correction, 107 identiques et 58 divergents (106 / 59 avant correction) ; les divergences ont été classées dans `docs/AUDIT-TECHNIQUE-0.8.19.md`.
- Builds Windows de la version précédente 0.8.18 confirmés par l'utilisateur. Les builds 0.8.19 restent à exécuter après installation des dépendances sur son poste ; Vite n'est pas installé dans l'environnement de travail courant.
