# Évolution 0.6.78 — AGE / AGO : filtres et validation à quatre yeux

## Décisions métier
- Une procédure AGE / AGO est comptée comme finalisée uniquement lorsque le PV / la décision est archivé(e), que le collaborateur a transmis la procédure à l'administration et qu'un profil global (administrateur, expert ou directeur de mission) a validé la clôture.
- Le dépôt au greffe reste un suivi distinct : il ne bloque pas la finalisation interne du PV, mais continue d'apparaître comme formalité restante lorsqu'il est requis.
- Les SCI restent visibles « Non concernée » et exclues des volumes de procédures à réaliser.

## Évolutions d'interface
- Les tuiles Finalisées, À finaliser, En validation et Non concernées sont interactives et filtrent la liste.
- La liste propose aussi les filtres En retard et recherche dossier.
- Le collaborateur peut transmettre une procédure après avoir indiqué l'archivage du PV.
- Les profils globaux peuvent valider la clôture après transmission.
- L'état de transmission et la validation sont visibles sur la fiche dossier.
- Les rapports globaux et par collaborateur appliquent la même définition de finalisation.

## Sécurité et déploiement
- La migration `supabase/migrations/20261118_pilotage_ago_double_validation.sql` ajoute un garde-fou côté base : seul un profil global peut écrire la validation administrative ; une transmission collaborateur exige un PV archivé et une AGO tenue.
- Appliquer cette migration après `20261117_pilotage_ago_records.sql` et les migrations d'accès de dossier qui fournissent `process_is_admin(text)`.
- Les anciens suivis déjà marqués « tenue » ne deviennent pas automatiquement finalisés : ils devront être vérifiés, PV archivé, transmis puis validés pour satisfaire la nouvelle règle.
