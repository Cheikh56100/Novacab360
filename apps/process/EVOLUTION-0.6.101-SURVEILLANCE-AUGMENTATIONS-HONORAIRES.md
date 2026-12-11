# Évolution 0.6.101 — Surveillance des augmentations d'honoraires

## Cockpit financier > Honoraires comptables
- Ajout d'un tableau de surveillance des dossiers dont les honoraires n'ont pas augmenté depuis 2, 3 ou 5 ans.
- Trois indicateurs consolidés affichent le nombre de dossiers concernés pour chaque seuil.
- Filtrage par ancienneté, avec affichage du tarif annuel HT actuel, de la date de dernière hausse et d'un niveau de priorité.
- La dernière hausse est déterminée en comparant les montants annuels HT successifs de l'historique comptable + paie annualisée.
- Si aucune hausse n'est historisée, le premier état disponible sert de date de référence.

## Données et limites
- Aucune nouvelle table ni migration Supabase : la fonctionnalité exploite `pilotage_client_fee_history` créée en 0.6.100.
- Les dossiers suspendus et sans honoraires annuels HT sont exclus.
- L'historique ne peut pas reconstituer les hausses antérieures à son activation ; les dates du premier état disponible constituent donc la référence initiale.
