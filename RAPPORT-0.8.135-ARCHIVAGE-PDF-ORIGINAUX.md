# NOVACAB Facturation 0.8.135 — Archivage des PDF originaux

## Base Supabase
- Migration `novacab_facturation_invoice_pdf_archive_20261219` appliquée au projet Pilotage Cabinet comptable.
- Colonnes ajoutées à `pilotage_invoices` : `pdf_storage_path`, `pdf_archived_at`, `pdf_sha256`.
- Vérification SQL : les trois colonnes sont présentes.
- Réutilisation du bucket privé `pilotage-client-documents` et de ses politiques RLS existantes (chemin portefeuille / client).

## Application
- Un PDF définitif peut être archivé depuis l'aperçu d'une facture après l'avoir enregistré depuis l'impression navigateur.
- L'archivage est immuable côté interface : un PDF déjà associé n'est pas remplacé.
- L'empreinte SHA-256 est conservée lorsque WebCrypto est disponible.
- Les actions « Voir PDF » ouvrent désormais le fichier original archivé lorsqu'il existe.
- « PDF sélection » télécharge les fichiers PDF originaux archivés avec leur nom client-mission-date. Les documents sans archive sont signalés et ouvrent l'aperçu pour archivage.
- Le grand livre exporté contient des liens cliquables vers les PDF originaux archivés, plutôt que des factures reconstruites.
- Les exports Excel utilisent également le nom client-mission-date.

## Limites à connaître
- Les factures historiques ne sont pas automatiquement archivées : elles doivent être ouvertes, imprimées en PDF puis archivées une fois.
- La création du PDF depuis l'aperçu reste une action d'impression du navigateur suivie d'un dépôt du fichier. Le navigateur ne permet pas à l'application de récupérer automatiquement le PDF de la boîte d'impression.
- Le grand livre PDF contient des liens cliquables vers les originaux, pas une fusion binaire des fichiers PDF en annexes.
- L'export « PDF sélection » lance les téléchargements des originaux sélectionnés séparément; il ne les fusionne pas en un PDF unique.
- L'installation de `html2pdf.js` a expiré, donc aucune dépendance PDF additionnelle n'a été ajoutée.

## Vérifications
- `npm run test:facturation` : 42 tests réussis, 0 échec.
- Transpilation TypeScript/JSX : 0 erreur.
- Archive contrôlée.
- Build Vite non exécuté (Vite et dépendances absents).
