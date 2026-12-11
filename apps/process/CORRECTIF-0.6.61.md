# Novacab Process 0.6.61 — exports indépendants par procédure

## Modifications
- Ajout d’un choix de périmètre d’export : rapport général ou rapport dédié EBICS, Box, facturation électronique, LCB-FT, lettres de mission, maintien de mission, missions opérationnelles, reprises et fins de mission.
- Le PDF spécialisé ne présente que la procédure sélectionnée, avec ses indicateurs et son tableau détaillé adapté.
- EBICS dispose d’un détail par banque ; les autres procédures de couverture sont détaillées par dossier ; les activités sont détaillées par enregistrement.
- L’export CSV suit le même périmètre que le PDF.
- Le rapport général existant est conservé sans changement de périmètre.
- Mise en page d’impression dédiée : A4, colonnes contrôlées, retours à la ligne et SIREN protégés.

## Données et sécurité
- Aucun changement de schéma ou de données Supabase.
- Les lectures restent soumises à la session connectée et aux politiques RLS.
- Aucun changement des affectations Novacab.

## Contrôles
- Tests automatisés : 236/236 réussis.
- Syntaxe JSX/JS vérifiée avec TypeScript (`transpileModule`).
- Archive ZIP vérifiée.
- Build Vite non exécuté : le binaire `vite` est absent de l’environnement de préparation.
