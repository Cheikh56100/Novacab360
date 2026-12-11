## 0.8.41 — Suivi fiscal et séparation CFE / créances

- Renommage de l’interface « Suivi Avis » en « Suivi fiscal » dans le menu Process, l’en-tête, les messages et l’export Excel. Le format d’import et les identifiants techniques restent inchangés pour préserver la compatibilité avec l’extension existante.
- Dans la fiche dossier, séparation des avis CFE et de leurs PDF dans une carte dédiée « CFE », distincte de la carte « Créances et AMR ».
- Ajout d’un filtre indépendant par impôt dans « Créances et AMR » : toutes les créances/AMR, impôts détectés dans les données, ou impôt non précisé. Les AMR sans rattachement fiscal explicite ne sont pas classés arbitrairement.
- Les autres avis fiscaux restent visibles dans une carte distincte.

## 0.8.35 — Cloisonnement des dossiers AGE / AGO par collaborateur

- Applique dans AGE / AGO le même filtrage des dossiers que dans les autres écrans NOVACAB, dans Compta comme dans Process.
- Les collaborateurs ne voient que les dossiers qui leur sont affectés selon les règles communes de NOVACAB ; les profils d'administration et de direction conservent leur périmètre global autorisé.
- Les procédures enregistrées ne sont affichées que si le dossier correspondant appartient au périmètre de l'utilisateur connecté ; les lignes orphelines ou hors périmètre sont écartées de l'interface.
- La sécurité côté base reste assurée par la politique RLS existante `pilotage_can_access_client_id` sur `pilotage_ago_records` ; aucune nouvelle migration Supabase n'est requise pour ce correctif.
- Aucun changement des données AGO ni du workflow de validation en quatre yeux.

## 0.8.34 — Suivi Avis : pilotage transversal et densification

- Ajoute une vue de pilotage des actions NOVACAB dans l'onglet Dossiers, sans créer de quatrième onglet : mes actions ouvertes, actions en retard, non affectées et filtres par statut/collaborateur.
- Ajoute les KPI d'actions en cours, en retard et non affectées à la vue d'ensemble ; les KPI Dossiers importés et Avis recensés appliquent désormais des filtres distincts.
- Enrichit le répertoire avec responsable, statut de traitement, filtres responsable/créance/AMR, tri et pagination de 20 lignes.
- Ajoute la synchronisation Realtime des créations/modifications d'actions et une alerte dans le module lorsqu'une action est affectée ou mise à jour pour le collaborateur connecté.
- Rend la fiche détaillée et le calendrier repliables pour réduire la longueur de la page.
- Remplace les couleurs hexadécimales de la feuille Suivi Avis par les tokens du Design System NOVACAB.
- Supprime le script temporaire `patch_phase3.py` de la racine.
- Complète le changelog avec les versions 0.8.28 à 0.8.31.
- Ajoute une migration complémentaire préparée pour créer une notification personnelle lors d'une affectation/réaffectation et publier uniquement la file d'actions dans Realtime. Cette migration complémentaire n'est pas appliquée à Supabase.

## 0.8.28 — Portail et identité NOVACAB

- Améliore l'accueil du portail NOVACAB 360 et harmonise l'identité visuelle de Process et Compta.
- Préserve la navigation bleu nuit/bleu ardoise de NOVACAB Process et les états actifs bleus.
- Aucun changement de modèle métier ni migration Supabase.

## 0.8.29 — Suivi Avis phase 1 : vue d'ensemble

- Refonte de la vue d'ensemble Suivi Avis et mise en place de trois onglets : Vue d'ensemble, Dossiers et Imports.
- Ajoute des indicateurs de pilotage et des filtres activables depuis les KPI.
- Aucun changement Supabase.

## 0.8.30 — Suivi Avis phase 2 : fiche dossier

- Enrichit la fiche dossier à partir des instantanés déjà importés : identité, avis fiscaux, créances, AMR, actions source et locaux fonciers.
- Conserve le rapprochement par SIREN et n'effectue pas de rattachement automatique en cas d'ambiguïté.
- Aucun changement Supabase.

## 0.8.31 — Suivi Avis phase 3 : historique et comparaison

- Ajoute l'historique des imports et la comparaison de deux instantanés.
- Distingue les nouveaux avis, avis modifiés, avis absents du nouvel import et dossiers absents du nouvel import.
- Les données historiques restent conservées ; aucune migration Supabase.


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
- Migration appliquée directement au projet Supabase `ybewryneaksqhtlagvxk` le 11/12/2026. La recette multi-profils reste obligatoire avant mise en production.

### Vérifications phase 5
- Tests ciblés phase 5, persistance et package métier : 22 réussis.
- `node --check` package métier : réussi.
- Transpilation JSX TypeScript : 0 diagnostic.
- Build Vite complet et exécution PostgreSQL de la migration non réalisés dans cet environnement.

## 0.8.36 — Refonte visuelle Suivi Avis
- Création d'un bandeau d'en-tête dédié à la fiscalité locale, aligné sur l'identité bleu ardoise NOVACAB.
- Refonte des indicateurs : cartes plus structurées, accents colorés issus du design system, hiérarchie typographique renforcée et formes moins génériques.
- Refonte de la fiche fiscale : identité du dossier, statut de rapprochement, indicateurs rapides et panneaux thématiques pour avis, créances/AMR, actions et locaux fonciers.
- Les données métier, les filtres, les règles de rapprochement et les droits d'accès restent inchangés.

## 0.8.37 — Filtre CFE et PDF CFE dans NOVACAB
- Ajout d'une vue CFE uniquement : dossiers avec avis CFE et/ou créances dont l'impôt source est explicitement CFE. Les autres taxes restent consultables en revenant à « Toutes les taxes ».
- L'extension Suivi Avis passe en 1.0.1 : l'export manuel joint les PDF CFE disponibles localement (limite 15 Mo par PDF) ; les PDF d'autres impôts ne sont pas inclus.
- NOVACAB importe les PDF CFE dans un bucket Supabase Storage privé et propose leur consultation depuis la fiche fiscale.
- Ajout d'une migration dédiée avec RLS par dossier pour les métadonnées et les objets Storage. Migration à appliquer avant l'activation des consultations PDF en préproduction.


## 0.8.38 — Fiabilisation de l'import des PDF CFE
- L'extension joint les PDF CFE réellement présents dans IndexedDB, même si le marqueur `hasPdf` de l'avis est absent.
- L'export inclut les anciens avis CFE ayant un PDF local, même hors de la campagne courante.
- Le résumé d'export distingue les PDF joints, les avis sans fichier local et les fichiers trop volumineux.
- NOVACAB retente l'intégration documentaire lors d'un nouvel import d'un JSON déjà connu, afin de réparer un transfert de PDF incomplet sans dupliquer les instantanés fiscaux.
- Aucun changement de schéma ni nouvelle migration Supabase.
- Contrôles : syntaxe JavaScript vérifiée ; test ciblé export CFE avec avis ancien et avis TVA exclu réussi ; validation JSON des manifestes/package.

## 0.8.39 — Suppression sécurisée des imports Suivi Avis
- Suppression des imports réservée aux administrateurs via une RPC serveur avec contrôle du portefeuille.
- Suppression transactionnelle des PDF associés dans le bucket privé, des métadonnées et des enregistrements fiscaux liés à l'instantané.
- Bouton « Supprimer » ajouté à chaque import dans l'historique, avec confirmation explicite.
- Les autres imports et les dossiers clients restent inchangés.
- Migration appliquée au projet Supabase connecté ; contrôles de présence et d'exécution à effectuer après déploiement.

## 0.8.40 — Allègement de la fiche fiscale Suivi Avis
- Suppression du cadre « SUIVI OPÉRATIONNEL » dans la fiche fiscale du dossier (création d’actions, affectations et commentaires depuis ce cadre).
- Conservation des avis, créances, AMR, actions importées et locaux fonciers.
- Libellé de la section repliable simplifié en « Informations fiscales et avis ».
