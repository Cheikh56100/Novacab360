# Novacab Process 0.6.58 — Affectations multi-rôles

## Correction
Les rapports ne considèrent plus uniquement le collaborateur principal. Ils prennent en compte les cinq affectations opérationnelles enregistrées par Novacab : expert, directeur de mission, chef de mission, collaborateur et collaborateur assistant.

Chaque personne reçoit les dossiers qui lui sont affectés dans son ou ses rôles. Un dossier affecté à plusieurs personnes peut apparaître dans les périmètres individuels de chacune, mais il n'est compté qu'une seule fois dans le total du cabinet. Les cartes individuelles détaillent désormais le nombre de dossiers par rôle.

Le bridge Supabase reste en lecture seule sur les tables partagées Novacab. Aucune migration Supabase supplémentaire n'est requise pour cette correction.
