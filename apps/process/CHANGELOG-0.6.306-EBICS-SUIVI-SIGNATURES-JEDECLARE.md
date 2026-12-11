# Novacab Process 0.6.306 — Suivi des signatures EBICS

- Deux cases indépendantes : mandat signé par le client et mandat signé par l’expert-comptable.
- Cases disponibles directement dans le registre des banques EBICS et dans le détail d’une banque.
- Les compteurs distinguent les mandats restant à signer côté client et côté expert-comptable.
- Chaque changement est persisté dans `pilotage_procedure_steps` avec `completed_at` et inscrit dans `pilotage_procedure_events` avec l’utilisateur connecté et la date.
- La validation de l’installation exige les deux étapes de signature ainsi que les autres étapes obligatoires.
- Les signatures sont réalisées hors Novacab, sur JeDeclare. Novacab ne réalise aucune signature électronique.
- La migration remet à « À faire » les deux signatures des lignes importées depuis le tableau historique : un ancien statut « installé » ne constitue pas une preuve de signature.

Migration partagée : `supabase/migrations/20270203_pilotage_ebics_separate_signatures.sql`. Vérifier d’abord si elle a déjà été appliquée sur Supabase. Elle doit être exécutée au maximum une fois dans le projet partagé. Aucune migration n’a été exécutée dans le cadre de ce correctif.
