# Connaissance client LCB-FT — v1.0

## Périmètre livré

- Panneau dédié dans le dossier LCB-FT, accessible depuis la carte « Connaissance client ».
- Préremplissage depuis `pilotage_client_profiles` et `public.clients`, sans écriture dans la fiche CRM.
- Saisie de l'identification juridique, de l'activité, de la relation d'affaires et des bénéficiaires effectifs (détention, contrôle, pays de résidence, PPE).
- Consultation des justificatifs déjà déposés dans `pilotage_client_documents` et ouverture via URL signée du bucket privé.
- Journal append-only des vérifications : champ, source, document éventuel, commentaire, auteur et date.
- Calcul indicatif de complétude, date de prochaine revue et alerte de revue dépassée / instantané de plus de 12 mois.
- Instantanés historisés non modifiables, rattachés à un dossier LCB-FT. Les évaluations de risques peuvent référencer le dernier instantané disponible.

## Migration

Appliquer `supabase/migrations/20261122_pilotage_lcbft_client_knowledge.sql` après les migrations LCB-FT existantes, notamment les migrations `20261115` et `20261121`, ainsi que la migration de fiche client `20261120`.

La migration crée trois tables dédiées, active RLS, limite les accès au portefeuille du dossier et ne modifie pas les fiches CRM. Les instantanés n'accordent que les droits `SELECT` et `INSERT` au rôle `authenticated`.

## Contrôles avant production

1. Vérifier les politiques RLS et la fonction `public.pilotage_my_portefeuille()` dans le projet Supabase cible.
2. Vérifier que le bucket privé `pilotage-client-documents` et ses politiques sont ceux de la migration fiche client.
3. Tester avec deux comptes de portefeuilles distincts : aucune lecture croisée ne doit être possible.
4. Tester une relation avec plusieurs bénéficiaires, une détention indirecte, une PPE à vérifier et des justificatifs expirés.
5. Créer un instantané, modifier la connaissance, puis vérifier que l'ancien instantané reste inchangé et que l'évaluation des risques suivante référence le nouvel instantané.

## Limites explicites

- La liste des pièces est indicative et doit être adaptée à la forme juridique, au client et à la mission ; elle ne constitue pas une règle universelle.
- Le pourcentage total affiché ne reconstitue pas à lui seul une chaîne de détention indirecte.
- Le statut PPE est déclaré/saisi par le professionnel ; aucun filtrage automatique de personnes n'est effectué.
- Les alertes et le pourcentage de complétude sont des aides au contrôle, pas une décision juridique ni une validation automatique de conformité.
- Le contrôle visuel dans un vrai navigateur et les essais sur le projet Supabase cible restent à effectuer.
