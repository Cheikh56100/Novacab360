# NOVACAB 360 — 0.8.174

## Retrait de l'entrée en mission active
- Retrait de l'entrée « Création de clients » de la navigation NOVACAB Compta.
- Suppression de son import et de son rendu de page dans le routeur principal : l'interface d'entrée en mission n'est plus accessible depuis l'application.
- Conservation du contrôle documentaire par check-list et cases à cocher.
- Les devis et lettres de mission destinés aux nouveaux clients restent du ressort de Devizen ; Kanta reste le référentiel LAB/LCB-FT.

## Données et limites de suppression
- Les anciennes données de l'entrée en mission ont été copiées dans le schéma protégé `retired_novacab_entree_mission` lors de la migration précédente.
- Les tables publiques ne sont pas encore supprimées : l'audit Supabase a identifié des fonctions LCB/FT qui lisent `ldm_prospects`, et `ldm_settings` est encore utilisé par les contrôles d'approbation LCB/FT ainsi que par l'ancien workflow des lettres sur `missions`.
- Les Edge Functions `ldm-quote-pdf`, `ldm-engagement-pdf` et `ldm-yousign-create` sont encore déployées. L'interface de gestion Supabase disponible dans cet environnement ne fournit pas d'action de suppression de fonction.
- Aucune suppression en cascade n'a été exécutée afin de ne pas casser Kanta/LCB-FT, les historiques de lettres, ni les autres applications.

## Validation
- Archive ZIP contrôlée avec `unzip -t`.
- Build non validé : l'installation locale des dépendances a précédemment échoué/expiré et Vite n'était pas disponible.
