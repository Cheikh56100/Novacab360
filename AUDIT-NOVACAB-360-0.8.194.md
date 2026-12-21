# Audit ciblé — NOVACAB 360 0.8.194

## Modification

Dans NOVACAB Compta > Suivi annuel > Fiscalité > TVA, une cellule au statut « Validé » ouvre désormais un menu permettant d'annuler la validation. Une confirmation est demandée. Après confirmation, la déclaration revient à l'état `a_preparer`, son `workflow_status` et sa date de transmission sont remis à `null`, et la ligne de déclaration est conservée.

La conservation de la ligne permet au trigger d'audit existant de journaliser le changement d'état. Aucune suppression physique et aucune migration SQL ne sont nécessaires.

## Vérifications

- Tests du calendrier TVA : 6 réussis, 0 échec.
- Tests NOVACAB Compta : 534 réussis, 0 échec.
- Le build Vite n'est pas déclaré validé dans cet audit ; l'accès au binaire Vite était déjà indisponible dans cet environnement.
