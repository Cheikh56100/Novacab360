# Rapport de vérification — 0.8.122

## Changements
Le bouton « Ouvrir » transmet désormais le document sélectionné à `start(..., true)`. L’éditeur est masqué dans ce mode et la facture mise en page occupe la vue. La barre d’actions propose le retour à la liste et l’impression / enregistrement en PDF. Les liens profonds `?invoice=` utilisent le même mode.

Pour préserver l’historique, les valeurs du `client_snapshot` sont prioritaires sur les coordonnées actuelles de la fiche client dans l’aperçu d’un document déjà enregistré.

## Contrôles
- 25 tests Node : réussis.
- Transpilation TypeScript/JSX de `BillingPage.jsx` : syntaxe valide.
- Le build Vite n’a pas été exécuté dans cet environnement.
- Aucune migration Supabase n’est requise pour ce changement.
