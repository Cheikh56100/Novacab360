
## 0.8.26 — Harmonisation visuelle transversale

- Étend le socle NOVACAB Process aux cinq familles d’écrans : navigation, tableaux/répertoires, fiches/formulaires, tableaux de bord, fenêtres/notifications.
- Renforce les états actifs, les contrastes, les champs, les tableaux, les modales et les popovers.
- Ajoute des règles responsives et d’impression communes.
- Aucun changement métier, de permissions, de base de données ou de Supabase.
- Tests : CORE 82, Process 772 (+ 1 ignoré), Compta 324, Portail 5, UI 4 ; total 1 187 réussis, 0 échec, 1 ignoré.
- Build Vite non exécuté dans l’environnement de préparation (installation npm expirée) ; à valider localement.

## 0.8.27 — Restauration des couleurs de navigation

- Corrige la surcharge CSS qui imposait un menu latéral blanc et un état actif gris.
- Restaure les styles navy/cyan natifs de NOVACAB Process et conserve les `brand-overrides.css` de Compta.
- Conserve les améliorations des quatre autres familles d'écrans et les ajustements non liés à la couleur de la navigation.
- Ajoute un test de non-régression des identités de navigation des deux applications.
- Tests UI : 5 réussis, 0 échec. Contrôle syntaxique du build unifié : réussi.
- Build Vite complet et validation navigateur : à effectuer sur l'environnement local/préproduction.

## 0.8.32 — Suivi Avis : répertoire avancé et export Excel

- Ajoute un export XLSX des seuls dossiers visibles après application de la recherche et des filtres actifs.
- Le classeur contient six feuilles : synthèse du périmètre exporté, dossiers, avis fiscaux, créances et AMR, actions, locaux fonciers.
- Reprend les champs réellement présents dans les instantanés ; les champs absents restent vides et les montants importés ne sont pas présentés comme preuve d'une dette exigible.
- Réutilise le générateur XLSX existant de NOVACAB Process ; aucune dépendance supplémentaire.
- Aucun changement Supabase, aucune migration, aucune nouvelle table ni modification des droits.
- Tests ciblés export XLSX et package tax-notices : 12 réussis.
- Vérification syntaxique du module d'export : réussie. Build Vite et transpilation JSX non exécutés dans cet environnement (dépendances applicatives non installées).

## v0.8.33 — Suivi Avis phase 5 (préparation)

- Ajout du suivi opérationnel persistant par dossier client/SIREN, indépendant des instantanés d'import.
- Ajout des statuts À traiter, En cours, En attente et Terminée, d'une priorité, d'une échéance et d'alertes visuelles sur priorité élevée/retard.
- Affectation aux collaborateurs actifs du portefeuille ; l'affectation est réservée côté serveur aux profils disposant du périmètre complet.
- Ajout de commentaires horodatés, en ajout uniquement.
- Ajout d'une migration dédiée avec RLS sur les deux nouvelles tables ; lecture limitée au périmètre dossier et écritures exclusivement par RPC SECURITY DEFINER.
- Aucune migration exécutée et aucune modification de la base Supabase. Recette multi-profils obligatoire avant application.

### Vérifications phase 5
- Tests ciblés phase 5, persistance et package métier : 22 réussis.
- `node --check` package métier : réussi.
- Transpilation JSX TypeScript : 0 diagnostic.
- Build Vite complet et exécution PostgreSQL de la migration non réalisés dans cet environnement.
