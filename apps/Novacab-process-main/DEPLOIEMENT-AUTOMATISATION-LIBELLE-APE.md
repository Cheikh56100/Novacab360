# Déploiement — Automatisation du libellé « Activité principale »

## Versions
- Novacab Process 0.6.312
- Novacab Compta 0.6.134

## Fonctionnement
- Lors de la recherche d'une entreprise par SIREN/SIRET à la création, le logiciel récupère le code APE puis demande son libellé au référentiel RDF/SPARQL de l'Insee (NAF rév.2).
- Lors de l'ouverture d'une fiche client existante, si le code APE est présent et si « Activité principale » est vide, le logiciel recherche le libellé officiel et l'enregistre dans le profil client partagé.
- Lors de l'enrichissement manuel d'une fiche, la même recherche complète le libellé manquant.
- Un libellé déjà renseigné par un utilisateur n'est jamais écrasé.
- Un code absent, invalide ou non trouvé n'entraîne aucune description inventée. Si le service Insee est indisponible ou inaccessible depuis le navigateur, la fiche reste inchangée et pourra être complétée lors d'une nouvelle ouverture.

## Déploiement
1. Déployer Process 0.6.312 et Compta 0.6.134.
2. Aucune migration Supabase n'est requise : les données sont enregistrées dans `pilotage_client_profiles.activity`.
3. Les anciennes fiches se complètent progressivement lorsqu'elles sont ouvertes dans l'un des deux logiciels. Le profil étant partagé, le libellé apparaît ensuite dans l'autre application.
4. Pour accélérer la reprise, ouvrir les fiches des clients dont l'activité est vide et dont le code APE est renseigné.

## Vérifications réalisées
- Tests Process : 713 réussis, 1 ignoré, 0 échec.
- Tests Compta : 506 réussis, 0 échec.
- Vérification syntaxique JSX des quatre écrans de création et de fiche client : réussie.
- Le build Vite complet n'a pas été exécuté, car `node_modules` n'est pas inclus dans les archives.
- Le test du parseur SPARQL est simulé ; la disponibilité réelle du service et son accès réseau depuis votre navigateur dépendront de votre environnement de déploiement.

## Références officielles
- Référentiel NAF rév.2 de l'Insee : https://www.insee.fr/fr/information/2120875
- Espace RDF/SPARQL de l'Insee : https://rdf.insee.fr/codes/index.html
- NAF 2025 et bascule prévue au 1er janvier 2027 : https://www.insee.fr/fr/information/8617910
