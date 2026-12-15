# Novacab Compta 0.6.56 — priorité aux paramètres TVA de la fiche client

## Cause identifiée dans le code
Au chargement des clients, les paramètres TVA de `clients.data` étaient choisis avant ceux de `pilotage_client_profiles.legal`. Une ancienne valeur non vide telle que « À renseigner » pouvait donc masquer une valeur correcte enregistrée dans la fiche client partagée. Le tableau TVA recevait alors un régime vide et affichait « À paramétrer ».

## Correction
- Priorité aux valeurs de `pilotage_client_profiles.legal` pour le régime, la périodicité et le jour exigible.
- Repli vers les anciennes clés de `clients.data` uniquement si la valeur partagée est absente ou non renseignée.
- Ignorer les valeurs vides, « À renseigner », « Non renseigné » et « Aucun » lors de la sélection d'une valeur.
- Normalisation des accents et espaces corrigée dans les contrôles de libellés.
- Les autres paramètres et les échéances mensuelles/trimestrielles restent inchangés.

## Vérifications
- 170 tests automatisés réussis.
- Archive ZIP vérifiée.
- Compilation Vite complète non exécutée dans cet environnement (dépendances absentes).
- Aucune migration SQL nécessaire.
