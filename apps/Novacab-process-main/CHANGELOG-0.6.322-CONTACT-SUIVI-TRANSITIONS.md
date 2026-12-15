# Novacab Process 0.6.322 — Contact & Suivi et Transitions

- Dans la fiche Contact & Suivi, la situation globale et la fiabilité sont placées en tête, avant les contacts et les informations relationnelles.
- Correction de la résolution des affectations dans l'écran Transitions : les identifiants normalisés et les anciennes clés sont pris en compte.
- Ajout de la migration SQL `20270209_fix_dossier_transition_apply_assignment.sql` : verrouillage du dossier, distinction entre dossier absent et affectation modifiée, maintien des alias historiques.
- La sécurité de portefeuille, la passation, la validation distincte et l'historique sont conservés.
