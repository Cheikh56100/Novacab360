# Novacab Process 0.6.116

## Réaffectation complète du suivi EBICS selon Novacab

- Ajout d'une action réservée aux profils administrateurs pour réaffecter toutes les procédures EBICS existantes au collaborateur principal indiqué sur la fiche client Novacab (`collaborateur_id`, avec repli sur le libellé `collab` lorsqu'il est unique).
- La correspondance utilise `pilotage_list_portfolio_collaborators_v2()` pour rapprocher l'identifiant `team.id` de l'identifiant utilisateur Auth Process, puis vérifie que le compte figure aussi dans l'annuaire actif du portefeuille.
- Les responsables des étapes associées aux procédures EBICS sont réaffectés au même collaborateur.
- Une confirmation explicite précède toute écriture. Un bilan indique les banques modifiées, les étapes modifiées, les lignes déjà correctes, les exceptions sans correspondance et les erreurs.
- Les lignes sans correspondance certaine ou sans compte Process actif sont conservées sans modification et signalées.
- Les banques, statuts, dates, échéances, notes et données source EBICS sont conservés. Chaque réaffectation de procédure est ajoutée à l'historique d'événements.
- Les opérations d'écriture restent faites avec la session utilisateur Supabase normale et soumises à RLS. Aucune clé `service_role`, aucune écriture dans les tables Novacab et aucune modification de Novacab ne sont utilisées.

## Vérifications

- Tests automatisés : 368 réussis, 0 échec, 1 ignoré.
- Analyse syntaxique JSX de `ProceduresPage.jsx` : OK.
- Build Vite : non exécuté, les dépendances ne sont pas disponibles dans l'environnement de préparation.

## Utilisation

Dans **Gestion EBICS > Suivi EBICS par banque**, un administrateur clique sur **Réaffecter toutes les banques selon Novacab**, vérifie le récapitulatif de confirmation puis valide. Les exceptions sont affichées après l'opération et ne sont jamais attribuées arbitrairement.
