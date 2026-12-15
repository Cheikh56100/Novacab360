# Version 0.6.181 — Fiabilisation de la centralisation des données clients

## Objectif
Renforcer la règle selon laquelle Novacab reste la source de référence des dossiers clients, et garantir le chargement complet des budgets liés au portefeuille.

## Corrections
- La raison sociale, le SIREN, le SIRET et la forme juridique provenant de Novacab sont désormais prioritaires sur les anciennes valeurs enregistrées dans le profil complémentaire de Process.
- Les informations complémentaires déjà enrichies dans Process restent conservées lorsque Novacab ne fournit pas la valeur correspondante.
- Le chargement des budgets est paginé par lots de 1 000 lignes : les portefeuilles dépassant 5 000 lignes ne sont plus tronqués par une limite fixe.
- Suppression d'une propriété `corbeilleDossier` déclarée deux fois dans le mapping des clients Novacab (aucun changement de comportement).

## Périmètre préservé
- Aucune migration SQL, modification de table ou écriture dans Supabase.
- Aucun changement dans les affectations CDM/collaborateur.
- Aucun changement dans la saisie ou les calculs des budgets.
- Aucun module ni parcours utilisateur supprimé.
