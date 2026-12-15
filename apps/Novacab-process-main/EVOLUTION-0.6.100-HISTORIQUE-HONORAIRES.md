# Évolution 0.6.100 — Historique des honoraires

## Objectif
Conserver les évolutions tarifaires de chaque client afin de comparer les honoraires contractuels par exercice sans reconstituer artificiellement les tarifs passés.

## Évolutions
- Historisation automatique des instantanés `honoraires` à chaque création ou modification du profil client.
- Conservation de la date d'effet renseignée dans la fiche ; à défaut, date du jour.
- Initialisation d'un point de départ pour les dossiers déjà renseignés lors de l'application de la migration.
- Affichage de l'historique dans la rubrique Finances de chaque fiche client.
- Comparaison annuelle dans Cockpit financier : honoraires annuels HT, écart et évolution en pourcentage, nombre de dossiers historisés.
- Tableau des dernières modifications tarifaires.

## Migration Supabase
Appliquer `supabase/migrations/20261231_pilotage_client_fee_history.sql`. La table d'historique est en lecture seule pour les utilisateurs authentifiés ; l'alimentation est effectuée par un trigger de base de données.

## Limites de comparaison
La migration crée un premier état de référence à partir des tarifs actuellement connus et de leur date d'effet (ou de la date de mise à jour du profil). Elle ne peut pas reconstituer les tarifs historiques antérieurs qui n'ont jamais été enregistrés.
