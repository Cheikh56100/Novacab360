# Évolution 0.6.81 — Passerelle métier EBICS

- Ajout d'une entrée autonome **Gestion EBICS** dans la navigation métier.
- Séparation de l'écran Procédures clients : les procédures génériques n'affichent plus les enregistrements bancaires EBICS.
- Deux indicateurs cliquables ouvrent deux listes distinctes : **Dossiers EBICS actifs** et **Dossiers EBICS non actifs**.
- Un client est couvert uniquement s'il possède au moins une banque avec `ebics_is_active` différent de false, `ebics_bank_status = validated` et une procédure non suspendue.
- La liste non active conserve le suivi du motif d'absence ; la liste active montre les banques validées correspondantes.
- L'ajout d'une banque EBICS est accessible depuis la passerelle et limite le choix aux modèles EBICS.
- Aucune donnée métier n'est supprimée ou migrée par cette évolution ; elle réutilise les tables et la migration de couverture 0.6.80.
