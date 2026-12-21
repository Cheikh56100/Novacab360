# NOVACAB 360 — 0.8.83 — Révision comptable, clôture et reprises

- Révision comptable : améliore la lisibilité des filtres, la saisie des commentaires, les cases de contrôle, les états de focus et la disposition mobile.
- Fin de mission (Compta) : agrandit les champs, clarifie le focus clavier et rend les actions plus accessibles sur petit écran.
- Reprise de dossiers (Compta) : harmonise les contrôles de saisie, les libellés, les états de focus et la disposition mobile.
- Départ collaborateur (Process) : améliore les champs de restitution, les dates, les observations et la barre d'actions mobile.
- Modifications limitées aux styles CSS et à des tests de couverture ; aucune logique métier, règle de validation, requête Supabase, permission ou donnée n'est modifiée.
- Vérifications ciblées : tests de logique de révision et tests UI exécutés ; builds Vite et recette visuelle navigateur non exécutés dans cet environnement.
- Branche de travail isolée, sans fusion dans la version principale.

# NOVACAB 360 — 0.8.82 — Formulaires fiscaux, documentaires et AGE/AGO

- Fiscalité : agrandit les champs de montants, dates, acomptes et cases de suivi de la matrice active IS / IR / CFE / CVAE ; améliore aussi la checklist fiscale historique et son affichage mobile.
- Gestion documentaire : améliore la sélection de dossier, les champs de suivi, les notes, les KPI et les commandes de téléversement.
- AGE/AGO : rend les libellés et champs plus lisibles, améliore les cases de checklist et adapte les actions aux téléphones.
- Suivi Avis : harmonise la saisie des actions, l’affectation, le statut, l’échéance et les commentaires dans le tiroir de détail.
- Aucun composant métier, calcul, statut, accès, appel Supabase ou schéma de base n’est modifié. OFX Bridge reste hors périmètre faute de code source applicatif dans l’archive.
- Vérifications : 1 313 tests réussis, 1 ignoré, 0 échec sur les suites exécutées séparément. Builds Vite et recette navigateur à effectuer avec les dépendances installées.
- Branche isolée, sans fusion dans la version principale.

# NOVACAB 360 — 0.8.81 — Formulaires commerciaux et administratifs

- Facturation : améliore la hiérarchie des champs, les zones de saisie, les cartes de prestations, les totaux et la barre d’actions ; la grille s’adapte aux écrans mobiles étroits. Aucun calcul, statut, contrôle d’émission ou appel Supabase n’est modifié.
- Compta — Budgets clients : augmente le confort de saisie, clarifie les totaux calculés et rend les actions plus accessibles sur mobile. Les formules et données persistées sont inchangées.
- Compta — Administration : agrandit les champs, rend les libellés plus lisibles, améliore le focus clavier et réorganise les colonnes sur mobile. Les règles d’accès et de sauvegarde sont inchangées.
- Aucun changement de schéma Supabase, de permissions, de données ni de logique métier. Version de travail isolée.
- Tests : 756 tests Process réussis (1 ignoré), 532 tests Compta réussis, 9 tests UI formulaires réussis. Les builds Vite et la recette visuelle en navigateur restent à effectuer faute de dépendances installées dans cet environnement.

# NOVACAB 360 — 0.8.80 — Reprise des formulaires métier

- Étend le socle commun aux formulaires historiques : champs englobants, champs avec icônes, champs larges, états focus et affichage mobile.
- Reprend le formulaire de création d’action de Suivi Avis avec des libellés visibles pour l’intitulé, la description, le statut et l’échéance ; les valeurs et fonctions de sauvegarde restent inchangées.
- Renforce les règles de disposition des formulaires de saisie du temps et des absences, sans modifier les validations ni les règles métier.
- Aucun changement de schéma Supabase, de permissions ou de données. OFX Bridge n’est pas modifié dans ce lot : son interface est servie comme application statique séparée.
- Vérifications : 756 tests Process réussis (1 ignoré), 532 Compta réussis, 7 Suivi Avis réussis, 1 Suivi AGO réussi, 11 Temps réussis, 6 tests UI réussis et 3 tests UI supplémentaires ajoutés. Le portail et Facturation conservent 2 échecs sur leurs assertions Snow (attente de `snow-refonte.css`) ; aucun test de ces applications n’a été modifié.
- Les builds Vite et la recette navigateur restent à exécuter dans un environnement avec les dépendances installées.

## 0.8.70 — Refonte Snow et NOVACAB Temps

- Portail clair et navigation compacte ; styles communs Snow chargés dans les applications.
- NOVACAB Temps relié au portail avec son contrôle d’habilitation.
- NOVACAB Facturation apparaît au catalogue comme application à intégrer, non activée.

# NOVACAB 360 — 0.8.69

- Création du logiciel NOVACAB Temps (saisie individuelle, suivi hebdomadaire des 35 h, absences et validation personnelle).
- Ajout des tables Supabase et des politiques RLS limitant les saisies au collaborateur propriétaire.
- Ajout de l’accès NOVACAB Temps au portail et du build unifié sous `/temps/`.
- Aucune attribution de licence cabinet ou individuelle n’est effectuée automatiquement.

# NOVACAB 360 — 0.8.68

- Fiabilisation des accès logiciels et correction du point d’entrée Suivi Avis.

## 0.8.67 — Verrouillage des dérogations individuelles et des cabinets suspendus
- Ajoute un contrôle PostgreSQL sur toute activation d’habilitation individuelle : membre actif, cabinet actif, licence cabinet active et logiciel disponible avec route interne.
- Le contrôle central d’accès logiciel refuse désormais aussi les cabinets suspendus.
- Audit préalable : aucune dérogation individuelle active ne violait les nouvelles conditions ; aucune donnée d’habilitation n’a été modifiée.
- Migration appliquée et synchronisée localement : `20261216225200_novacab_team_software_entitlement_and_active_cabinet_guard_20261216`.

## 0.8.66 — Durcissement des contrôles de licences
- OFX Bridge vérifie maintenant la route interne déclarée au catalogue avant le chargement de son application statique.
- Le contrôle RLS central des habilitations refuse également un logiciel sans route interne valide.
- Migration Supabase appliquée et vérifiée : `20261216224207_novacab_software_access_requires_internal_launch_path_20261216`.
- Tests automatisés complets relancés ; recette navigateur et build Vite à effectuer sur l’environnement de déploiement.

## 0.8.65 — Abonnements et licences
- Accès à Compta et Process conditionnés aux licences du cabinet et aux restrictions individuelles, avec vérification également dans les applications directement accessibles par URL.
- Vue abonnements complète, avec signalement des cabinets sans abonnement configuré.
- Contrôles catalogue et licences renforcés côté interface et PostgreSQL.

# NOVACAB 360 — 0.8.48

## Qualification annuelle des dossiers — saisie globale unique
- Un seul champ de saisie par exercice : nombre total de lignes comptables annuelles.
- Exemple affiché : 385. Aucun détail par achats, ventes, banque, paie ou journal.
- Règle rappelée dans l’interface : régularisations incluses ; écritures d’ouverture et de clôture exclues.
- Conservation du format de données `nombreLignesComptables` pour rester compatible avec les dossiers déjà saisis en 0.8.47.
- La complexité reste une qualification distincte du volume. Les seuils de taille ne sont pas encore définis et aucun classement automatique n’est activé.

# NOVACAB 360 — 0.8.47

- Ajout du relevé annuel du nombre de lignes comptables par exercice dans la fiche client Compta.
- Exclusion des écritures d’ouverture et de clôture du volume ; inclusion des régularisations.
- Ajout de la qualification de complexité (simple, intermédiaire, complexe) avec justification obligatoire pour un dossier complexe.
- Aucun seuil de taille n’est appliqué tant que les seuils du cabinet ne sont pas validés.
- Stockage dans le champ JSONB `clients.data.exercicesComptables` existant ; aucune migration Supabase.


## 0.8.45 — Correctif initialisation NOVACAB Compta

- Déplacement du `useEffect` qui écoute `popstate` après les déclarations de `platformOwner` et `platformOwnerReady`.
- Corrige l'accès à ces états avant initialisation au premier rendu de Compta (`Cannot access ... before initialization`).
- Aucun changement de données, de configuration ou de migration Supabase.

## 0.8.44 — restauration des modules Compta et build unifié

- Restaure les modules Compta référencés par l'entrée `main.jsx` mais absents du répertoire applicatif racine.
- Restaure leurs dépendances locales manquantes depuis les sources Compta conservées dans l'archive.
- Corrige le chemin de l'audit des fichiers partagés pour les vrais noms des dossiers Process et Compta.
- Conserve le point d'entrée HTML Compta `main.jsx` et la prévisualisation unifiée sur le port 4173.
- Aucun changement de schéma ni de données Supabase.

## 0.8.43 — correctif build unifié et prévisualisation locale

- Corrige le point d'entrée HTML de Compta : `main.jsx` est à la racine de l'application, pas dans `src/`.
- Ajoute une configuration Vite aux applications Process et Compta pour appliquer `VITE_BASE_PATH` (`/process/` et `/compta/`) lors du build unifié.
- Ajoute `npm run preview` à la racine pour prévisualiser le `dist/` unifié sur le port 4173.
- Aucun changement de schéma ni de données Supabase.

## 0.8.42 — correction du build Netlify unifié

- Aligne les chemins npm workspaces sur les dossiers réellement présents dans `apps/`.
- Corrige le script de build unifié pour construire Process et Compta depuis leurs répertoires réels.
- Corrige l'audit des fichiers partagés.
- Passe l'environnement Netlify à Node.js 22, requis par les versions Supabase résolues pendant l'installation.
- Aucun changement de schéma ni de données Supabase.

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

## 0.8.46 — Correctif affichage connexion Compta
- Restauration des règles CSS `.login-page` de l'écran de connexion Compta dans la feuille active.
- Ajout du logo dans `apps/Novacab-compta-main/public/`.
- Références au logo basées sur `import.meta.env.BASE_URL` pour fonctionner sous `/compta/`.
- Aucun changement Supabase.

## 0.8.59 — Cycle de vie des cabinets
- Gestion du statut actif/suspendu dans le centre Super Admin.
- Application de la suspension du cabinet dans les fonctions centrales de sécurité Supabase.
- Accès à la liste complète des cabinets réservé au Super Admin.
- Migrations SQL incluses dans `supabase/migrations/`.


## 0.8.60 — Invitations sécurisées

Formulaires d’invitation reliés aux Edge Functions serveur, contrôle Super Admin côté serveur, contrôle du cabinet actif, création de la fiche collaborateur en attente et journalisation. Voir `CHANGELOG-0.8.60.md`.


## 0.8.61 — Habilitations individuelles et activation unifiée
Voir `CHANGELOG-0.8.61.md`.


## 0.8.62 — Sécurisation des abonnements et gestion des licences
- Restreint les opérations INSERT, UPDATE et DELETE de `cabinet_subscriptions` au Super Admin ; le cabinet conserve la lecture de son propre abonnement.
- Regroupe dans le centre Super Admin le statut administratif d’abonnement et les autorisations logicielles accordées à chaque cabinet.
- Affiche le nom du cabinet, le statut du cabinet et les échéances disponibles ; signale une fin de période passée sans modifier automatiquement l’abonnement.
- Permet d’activer ou retirer une licence uniquement pour un logiciel actif et disponible dans le catalogue.
- Aucun paiement, appel Stripe, tarif ou donnée de facturation n’est créé ou modifié.


## 0.8.63 — Fiabilisation des habilitations collaborateurs
- Corrige l’affichage des droits individuels : un collaborateur hérite explicitement de l’accès du cabinet lorsqu’aucune dérogation individuelle n’existe.
- Distingue dans l’interface les droits hérités, les refus individuels et les logiciels non attribués ou indisponibles.
- Remplace la politique RLS générale sur `team` par une lecture limitée au cabinet et des écritures réservées aux administrateurs habilités.
- Le Super Admin conserve la gestion globale via le helper serveur `private.novacab_is_cabinet_admin`.
- Aucun compte collaborateur, rôle ou droit métier n’a été modifié dans les données.


## 0.8.64 — Protection contre l’élévation de privilèges
- Empêche un administrateur de cabinet de promouvoir un membre en Super Admin, y compris via le tableau `roles`.
- Empêche le rattachement direct d’un compte Auth existant et le transfert d’un membre vers un autre cabinet depuis les écritures client.
- Conserve le parcours serveur de confiance (`service_role`) pour les invitations et le Super Admin conserve la gestion plateforme.
- Ajoute des tests statiques ciblés sur les migrations de sécurité.


## 0.8.64 — Protection contre l’élévation de privilèges
Voir `CHANGELOG-0.8.64.md` et `docs/NOVACAB-SECURITY-REVIEW-0.8.64.md`.

## NOVACAB Temps — raccordements métier
- Rattachement des saisies aux clients NOVACAB existants du portefeuille et aux tâches/missions existantes du dossier.
- Catégorie « Hors clients NOVACAB » pour les activités internes, automatiquement non facturables.
- Contrôles d'intégrité côté base et références client/tâche protégées contre les suppressions accidentelles.


## 0.8.71 — NOVACAB Facturation indépendante

Voir `CHANGELOG-0.8.71.md` : route `/facturation/`, réutilisation des écrans devis/factures et encaissements existants, catalogue renommé sans attribution automatique de licences, harmonisation Snow des applications.


## 0.8.102 — Identité des connexions et activation Facturation / Temps
Voir `CHANGELOG-0.8.102.md`.

## 0.8.161 — Entrée en mission / Lot 1
- Ajout de la preuve d'enrichissement SIREN (payload source, valeurs proposées et valeurs acceptées) avec traçabilité utilisateur et cabinet.
- Migration Supabase additive `20261219170000_novacab_ldm_prospect_registry_lookup_evidence.sql` appliquée et table vérifiée.
- Tests Entrée en mission : 12/12 réussis.

## 0.8.175 — Retrait de Kanta de NOVACAB
- Retrait des écrans et composants de suivi LAB/LCB-FT de NOVACAB Process.
- Suppression des références Kanta dans les check-lists documentaires Process et Compta.
- Suppression du questionnaire annuel de maintien de mission lié à Kanta.
- Nettoyage des mentions LCB-FT/Kanta dans les écrans de suivi et de clôture.
- Les données historiques retirées de Supabase sont conservées dans le schéma privé `retired_novacab_kanta`.
