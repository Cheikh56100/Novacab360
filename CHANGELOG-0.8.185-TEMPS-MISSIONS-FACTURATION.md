# NOVACAB 360 — 0.8.185

## NOVACAB Temps
- En-tête : le second logo « NOVACAB 360 · SUITE MÉTIER » (au centre) est supprimé ; seul l'en-tête commun à gauche reste.
- Saisie de temps (activité client) : le champ « Mission » propose désormais les missions de NOVACAB Facturation (Expertise comptable, Social & Paie RH, Abonnements & Services, Juridique, Fiscalité, Audit, Conseil, Finance, Gestion, Organisation). Il est obligatoire ; l'option « Temps général sur le dossier » disparaît.
- Sous la mission, le champ « Tâche réalisée » se saisit à la main (il remplace « Description » pour les activités client).
- La mission choisie est enregistrée dans `mission_label_snapshot` ; `mission_id` reste vide. Aucune migration Supabase n'est nécessaire.
- Le chronomètre exige aussi un client et une mission avant l'enregistrement.
- Le chargement de `novacab_missions` (missions Process/Compta, qui renvoyait une liste vide) est retiré de Temps.

## Code partagé
- `packages/billing/src/missionFamilies.js` : liste unique des missions, utilisée par Facturation (réexportée par `dashboardMetrics.js`) et par Temps.

## Validation
- `node --test` : Temps 23/23, Facturation + billing 49/49, UI 45/47 (2 échecs Temps préexistants). Build Vite et rendu visuel non vérifiés.
