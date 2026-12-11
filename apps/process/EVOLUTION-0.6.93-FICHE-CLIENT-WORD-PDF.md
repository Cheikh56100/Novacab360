# Évolution 0.6.93 — Fiche client AXE-EXPERTS

- Ajout d'un onglet « Fiche client » sur la fiche société.
- Reprise de la structure du modèle BANGLA.COM : 9 rubriques de connaissance client.
- Préremplissage de l'identification avec les informations présentes dans la fiche client Novacab.
- Les rubriques non renseignées restent éditables et apparaissent comme « À compléter » dans les exports.
- Génération locale d'un document Word `.docx` modifiable et d'un PDF A4 de consultation.
- Les deux fichiers générés sont archivés dans l'espace documentaire privé `pilotage-client-documents`, liés au client existant.
- Ajout de la colonne JSONB `client_knowledge` à `pilotage_client_profiles` pour conserver les réponses sans dupliquer la table `clients`.

## Migration requise
Appliquer `supabase/migrations/20261117230000_pilotage_client_knowledge_document.sql` avant utilisation.

## Limites de validation
Les tests Node passent. Le build Vite n'a pas pu être exécuté dans cet environnement car les dépendances ne sont pas installées et l'installation a expiré. Le rendu final DOCX/PDF doit être vérifié sur l'environnement de déploiement.
