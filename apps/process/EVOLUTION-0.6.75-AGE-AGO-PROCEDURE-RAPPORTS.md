# Novacab Process 0.6.75 — AGE / AGO comme procédure annuelle

## Évolution de la vue
- Refonte de la page AGE / AGO autour d'une procédure annuelle par dossier et par exercice.
- Ajout d'une date limite indicative calculée à six mois de la clôture, d'un indicateur de retard et d'une checklist opérationnelle (comptes préparés, documents transmis, décision formalisée, PV archivé).
- Conservation du suivi AGE extraordinaire et des données historiques.
- Création idempotente des procédures annuelles éligibles dans `pilotage_ago_records` sans écraser les suivis déjà saisis dans Process.
- Reprise de l'historique Novacab sans écraser les lignes déjà présentes dans Process.

## Règles métier reprises de Novacab
- EI, EIRL et micro-entreprises : pas de suivi AGO / décision annuelle dans ce module.
- SCI et autres sociétés civiles : suivi de la reddition annuelle / assemblée selon les statuts ; dépôt des comptes au greffe non requis par principe.
- Autres formes : suivi AGO / décision annuelle et dépôt des comptes au greffe, sous réserve des règles et dispenses applicables.
- Éligibilité d'un exercice : clôture au 31 décembre, dossier existant à la clôture, pas de sortie du portefeuille avant la fin de l'exercice, et exclusion des premiers exercices longs personnalisés.

## Rapports
- AGE / AGO ajouté aux indicateurs de procédures du rapport complet.
- AGE / AGO ajouté au rapport par collaborateur et à l'export spécialisé PDF / CSV.
- Les suivis non concernés sont exclus des volumes.
- Une procédure est comptée terminée si la décision annuelle est tenue et, lorsque le dépôt au greffe est requis, si le dépôt est également enregistré.

## Données et déploiement
- Aucun historique source n'est supprimé.
- Aucun changement de schéma SQL n'est requis par cette évolution ; elle utilise `pilotage_ago_records` créé par la migration `20261117_pilotage_ago_records.sql`.
- La migration doit déjà être appliquée dans Supabase.
