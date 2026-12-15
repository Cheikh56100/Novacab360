# Export PDF du questionnaire LCB-FT

## Fonctionnement

Le bouton « Exporter PDF » est disponible sur chaque version consultable du questionnaire :
- brouillon : le document porte explicitement la mention « brouillon non validé » ;
- en attente de validation : le document indique qu'aucune validation finale n'est attestée ;
- validé : le document reprend la date et le nom du valideur ;
- version historique/remplacée : le statut historique est indiqué.

Le bouton ouvre une page d'impression dédiée. Dans la boîte de dialogue du navigateur, choisir « Enregistrer au format PDF » (ou équivalent). Aucun changement n'est écrit dans Supabase par cette action.

Le document contient le client, le dossier, le statut, les numéros de version du questionnaire et du modèle, l'auteur, les dates de création/soumission/validation, les questions, les réponses, les commentaires et les motifs disponibles.

Si un brouillon contient des modifications locales non encore enregistrées, elles sont incluses dans l'export et un avertissement le précise. Il est préférable d'attendre la confirmation de sauvegarde avant de produire un document destiné à être archivé.

## Limites de cette première livraison

- Il s'agit d'un export par impression du navigateur, pas d'une génération PDF serveur certifiée.
- La mise en page doit être vérifiée sur les navigateurs utilisés par le cabinet.
- L'export ne constitue pas à lui seul une preuve de signature électronique ou d'intégrité probante.


## Archivage du PDF signé par l’expert

Depuis le résumé du dossier LCB-FT, le bloc « Archiver le PDF signé par l’expert » permet d’importer le PDF signé. Le nom du signataire et la date de signature sont obligatoires ; une note facultative peut être ajoutée. Seuls les PDF de 15 Mo maximum sont acceptés.

Le fichier est enregistré dans le bucket privé `pilotage-client-documents`, puis référencé dans `pilotage_client_documents` avec le type « Fiche de synthèse LCB-FT signée ». Le commentaire conserve la référence du dossier LCB-FT, le nom du signataire, la date de signature et la note éventuelle. La liste des PDF signés permet leur consultation via une URL temporaire de cinq minutes.

Cette fonctionnalité réutilise le stockage documentaire et les règles RLS existantes ; aucune migration SQL n’est requise. L’archivage atteste de l’import du fichier par l’utilisateur, pas de l’authenticité cryptographique de la signature ni de l’identité réelle du signataire.
