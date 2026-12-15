# Novacab 0.6.131 — Indicateurs de facturation électronique et budgets par activité

- Déplacement des statistiques des plateformes électroniques depuis Budget vers **Outils administratifs → Facturation électronique → Indicateurs**.
- Conservation du suivi opérationnel FE dans son onglet dédié.
- Ajout des filtres CDM, collaborateur, statut et activité ; l’exercice est affiché comme photographie actuelle, car les choix de plateformes ne sont pas historisés.
- Comptage des clients uniques par plateforme, y compris les clients multi-plateformes ; les clients sans ligne de suivi sont comptés dans « Sans plateforme renseignée ».
- Un choix client sans nom de plateforme est distingué d’une absence de choix.
- Conservation dans Budget des statistiques de budget annuel HT total, moyen et médian par activité.
- Aucun changement de schéma Supabase ni migration requis.
