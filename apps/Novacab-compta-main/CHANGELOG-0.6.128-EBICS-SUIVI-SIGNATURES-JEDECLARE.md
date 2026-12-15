# Novacab Compta 0.6.128 — Suivi des signatures EBICS

- Deux cases indépendantes : mandat signé par le client et mandat signé par l’expert-comptable.
- Cases disponibles directement dans le registre des banques EBICS et dans le détail d’une banque.
- Les compteurs distinguent les mandats restant à signer côté client et côté expert-comptable.
- Chaque changement est persisté dans `pilotage_procedure_steps` avec `completed_at` et inscrit dans `pilotage_procedure_events` avec l’utilisateur connecté et la date.
- La validation de l’installation exige les deux étapes de signature ainsi que les autres étapes obligatoires.
- Les signatures sont réalisées hors Novacab, sur JeDeclare. Novacab ne réalise aucune signature électronique.
- Les installations historiques importées ne doivent pas être considérées comme signées sur la seule base de leur statut historique.

La migration `20270203_pilotage_ebics_separate_signatures.sql` est fournie pour séparer les anciennes étapes combinées. Elle ne doit être exécutée qu’une seule fois dans le projet Supabase partagé, depuis le dépôt Process canonique, après vérification de son état. Aucune migration n’a été exécutée dans le cadre de ce correctif.
