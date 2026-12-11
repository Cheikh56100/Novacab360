# Diligences LCB-FT

Le module Diligences est le suivi opérationnel des contrôles décidés par le cabinet à partir du questionnaire, de la connaissance client et de l'évaluation des risques. Il ne réalise aucune cotation et ne remplace pas l'appréciation professionnelle.

## Fonctionnalités

- Création et modification d'une diligence par dossier client.
- Catégories : identification, bénéficiaires effectifs, activité, origine des fonds, pièces justificatives, suivi de la relation et autre.
- Statut : à réaliser, en cours, réalisée ou non applicable.
- Priorité, responsable libre, échéance et alerte visuelle de retard.
- Suivi du cycle de vie des pièces : non requise, attendue, reçue, contrôlée et validée, ou à régulariser.
- Une pièce reçue ou validée doit être reliée à un document du dossier ; la validation enregistre automatiquement le contrôleur et l’horodatage.
- Description du contrôle, résultat/référence et lien vers une pièce déjà déposée dans le dossier documentaire du client.
- Historique automatique append-only des créations et modifications, avec instantané complet, auteur et horodatage.
- Cloisonnement par portefeuille et contrôle de cohérence entre dossier, client et document lié via RLS.

## Migration

Appliquer `supabase/migrations/20261124_pilotage_lcbft_diligences.sql`, puis `supabase/migrations/20261206_pilotage_lcbft_diligence_documents.sql` après les migrations LCB-FT existantes. La seconde migration ajoute le suivi du statut des pièces et la trace du contrôle. Les tables utilisées sont `lcbft_diligences` et `lcbft_diligence_history`.

## Limites de cette version

Le champ responsable est une saisie nominative libre ; l’affectation à un compte utilisateur et les notifications automatiques seront traitées dans une évolution ultérieure. Le module ne crée pas de documents : il référence les pièces déjà présentes dans le dossier documentaire. Les diligences non applicables restent historisées et ne sont pas comptées comme en retard.
