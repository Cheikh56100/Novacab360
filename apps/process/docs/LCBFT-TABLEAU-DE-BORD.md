# Tableau de bord LCB-FT — v0.6.17

La page d'accueil LCB-FT affiche une synthèse opérationnelle des dossiers accessibles dans le portefeuille connecté.

## Indicateurs
- Dossiers suivis et dossiers validés.
- Diligences ouvertes et en retard.
- Opérations sensibles non clôturées et suivis échus.
- Dossiers à revoir ou dont la date de prochaine revue est atteinte.
- Questionnaires en attente de validation.

## Liste des points à traiter
Les huit éléments prioritaires au maximum sont triés avec les retards en premier puis par échéance. Chaque ligne ouvre directement le dossier et la rubrique correspondante. Les listes détaillées restent dans les modules Diligences, Opérations sensibles, Questionnaire et dossier.

## Sécurité et données
Le tableau de bord ne crée aucune table et ne modifie aucune donnée. Il lit les tables existantes à travers les règles RLS Supabase et n'effectue aucun calcul de risque automatique. Si une migration nécessaire n'est pas disponible, un message indique que les indicateurs sont partiels.

Aucune migration SQL supplémentaire n'est requise pour cette version.
