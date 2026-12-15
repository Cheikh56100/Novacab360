# Novacab Compta 0.6.9 — SharePoint, acomptes, coffre et identité

- Reprise des variantes historiques des champs SharePoint (`lienSharepoint`, `lien_sharepoint`, `sharepointUrl`, `sharepoint_url`) dans les listes et fiches dossiers.
- Affichage, dans l'onglet Fiscalité existant, des paramètres IS/CFE et des paiements d'acomptes déjà enregistrés dans les données JSON des dossiers. Aucun menu ajouté.
- Ajout d'une action d'import des accès historiques `data.acces` vers le coffre existant. Les secrets sont chiffrés côté serveur avec la clé maître déjà configurée ; aucune valeur secrète n'est envoyée dans les logs. L'action est déclenchée explicitement depuis le coffre de chaque dossier.
- Logo transparent historique `novacab-mark-transparent.png` repris dans l'écran de connexion et la barre latérale.

## Limites à vérifier
- Les accès sociaux stockés dans `acces_organismes_sociaux` sont chiffrés séparément dans l'ancien système et nécessitent une reprise dédiée via les RPC historiques ; ils ne sont pas inclus dans l'import `data.acces`.
- Vérifier que `NOVACAB_VAULT_MASTER_KEY` est configurée dans les secrets de la fonction Edge `client-access-vault`.
- Aucun lien SharePoint ni identifiant n'a été modifié dans Supabase pendant la création de cette archive.
