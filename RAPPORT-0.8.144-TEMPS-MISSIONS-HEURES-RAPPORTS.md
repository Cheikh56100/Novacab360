# NOVACAB 360 — 0.8.144

## Évolutions NOVACAB Temps

- Le choix « Mission / tâche » est désormais alimenté par `public.novacab_missions`, référentiel partagé avec NOVACAB Facturation, filtré par portefeuille et client et limité aux missions non archivées.
- Les saisies enregistrent le lien dans `novacab_time_entries.mission_id`, avec une clé étrangère vers `novacab_missions`. Le rattachement historique `mission_task_id` reste présent pour compatibilité.
- Les durées de saisie et d'absence sont exprimées en heures dans l'interface, par incréments de 15 minutes. La base conserve les minutes entières pour préserver les données et calculs existants.
- Les validations restent personnelles et autonomes.
- Un onglet Rapports est disponible pour les rôles `admin`, `expert`, `super_admin`, `chef_mission`, `directeur_mission` et `cdm`. Il propose des périodes semaine, mois et année, un tableau par collaborateur (total, facturable, non facturable, semaines validées) et un tableau par client.
- Deux politiques RLS SELECT dédiées autorisent ces responsables actifs à consulter les saisies et validations de leur seul portefeuille. Les droits d'écriture personnels ne sont pas élargis.

## Base Supabase

Migration `20261219030000_novacab_temps_missions_reports_hours.sql` appliquée au projet `ybewryneaksqhtlagvxk`. Vérifications effectuées : colonne `mission_id` présente, clé étrangère vers `novacab_missions` présente, politiques de lecture des rapports présentes.

## Vérifications

- Tests NOVACAB Temps : 20 réussis, 0 échec.
- Vérification syntaxique JSX/JS via TypeScript : réussie.
- Build Vite : non exécuté, car `vite` n'est pas installé dans l'environnement de travail (`vite: not found`).
