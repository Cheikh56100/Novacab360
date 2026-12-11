# Novacab Process 0.6.320 — sécurisation de la synchronisation

- Écritures de dossier en patch JSONB plutôt qu’en remplacement intégral de `clients.data`.
- Contrôle optimiste `sync_version` : une version périmée provoque un conflit explicite (SQLSTATE `40001`).
- Fusion récursive des objets du profil partagé ; `null` supprime explicitement une clé.
- Les tableaux du profil (`leaders`, `shareholders`, `beneficial_owners`, `financials`, `contacts`) sont remplacés intégralement lorsqu’ils sont fournis.
- Contrôles serveur du portefeuille et du périmètre dossier ; les champs de statut, archivage, corbeille et affectations sont réservés aux profils gestionnaires définis par `pilotage_is_full_dossier_manager`.
- La suppression définitive reste distincte et doit continuer à passer par son workflow quatre yeux.

La migration SQL doit être appliquée avant le déploiement de cette version.
