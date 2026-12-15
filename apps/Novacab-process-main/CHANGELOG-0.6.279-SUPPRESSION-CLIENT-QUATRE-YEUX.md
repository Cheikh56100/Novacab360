# Novacab Process 0.6.279 — Suppression définitive à quatre yeux

- Remplacement de la suppression immédiate par une demande motivée et une validation nominative par un second utilisateur.
- Contrôles côté serveur : authentification, appartenance au portefeuille, rôle d'approbateur, demande encore en attente et interdiction de l'auto-validation.
- Verrouillage transactionnel de la demande pendant sa validation afin d'empêcher les doubles traitements concurrents.
- Journalisation du demandeur, du valideur, de la demande et du dossier dans la piste d'audit de suppression.
- Conservation des contrôles historiques de dépendances, d'archivage et de nettoyage du dossier lors de l'exécution finale.
- L'ancienne RPC publique de suppression immédiate est neutralisée. L'exécution directe est réservée à la fonction interne appelée après approbation.
- Ajout d'une liste des demandes en attente dans la fiche client, visible aux approbateurs habilités.

Migration à exécuter une seule fois sur la base Supabase partagée :
`supabase/migrations/20270126_process_client_permanent_delete_four_eyes.sql`.

La migration n'a pas été exécutée sur le projet Supabase dans cet environnement. Une validation en préproduction reste obligatoire avant production.
