> **0.6.102 — Simulateur de revalorisation des honoraires.** Estimation des gains annuels et mensuels selon une hausse de 5 %, 10 % ou 15 % appliquée aux clients sélectionnés. Simulation sans écriture en base. Voir `EVOLUTION-0.6.102-SIMULATEUR-REVALORISATION-HONORAIRES.md`.

# Novacab Process

> **0.6.89 — Refonte du suivi des dépôts de bilans.** Tableau de pilotage par dossier avec expert, CDM, collaborateur unique, exercices récents et retards historiques, honoraires bilan + AG et paie, charge par collaborateur. Migration dédiée : `supabase/migrations/20261117200800_pilotage_suivi_depots_bilans_refonte.sql`. Voir `EVOLUTION-0.6.89-REFONTE-SUIVI-DEPOTS-BILANS.md`.

> **0.6.86 — Administration : rapports PDF.** Pour chaque cadre, export d'un rapport général du cabinet, d'un rapport par chef de mission ou d'un rapport par CDM pour tous. Voir `EVOLUTION-0.6.86-ADMINISTRATION-RAPPORTS-PDF.md` (aucune migration).

> **0.6.85 — Administration, seul point d'entrée.** Les passerelles « Lettres de mission » et « Gestion EBICS » sont retirées : tout se gère dans Administration. Facturation électronique : option « PA choisie par le client ». Voir `EVOLUTION-0.6.85-ADMINISTRATION-SEUL-POINT-D-ENTREE.md` (migration `20261229` à appliquer).

> **0.6.84 — Passerelle Administration.** Quatre cadres (EBICS, lettres de mission, facturation électronique, lettres exceptionnelles) remplacent les tableaux Excel. Voir `EVOLUTION-0.6.84-PASSERELLE-ADMINISTRATION.md` (migration `20261228` à appliquer).

> **0.6.83 — Lettres de mission : suivi uniquement.** Devis et lettres sont établis dans le logiciel du cabinet ; l'application crée le client et suit, par type de lettre, l'envoi et les signatures client / expert. Voir `EVOLUTION-0.6.83-SUIVI-LETTRES-DE-MISSION.md` (migration `20261227` à appliquer). Les sections « v0.3 à v0.5 » ci-dessous décrivent l'ancien module de chiffrage, **retiré**.

# Novacab Process — v0.4

Application web autonome, séparée du dépôt et de l'interface Novacab. Elle utilise le même projet Supabase Auth afin que les collaborateurs puissent se connecter avec leurs identifiants Novacab.

## Démarrage local

```bash
cp .env.example .env
# renseigner les mêmes VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY que Novacab
npm install
npm run dev
```

## Cette version

- Authentification avec les comptes du projet Supabase partagé.
- Lecture du profil de l'utilisateur courant dans `public.team`.
- Lecture en lecture seule du référentiel `public.clients`.
- Projection minimale des données : identifiant, portefeuille, nom/raison sociale, SIREN et SIRET. Le JSONB complet `clients.data` n'est pas téléchargé.
- Respect des politiques RLS du projet Novacab ; aucune clé `service_role` n'est utilisée côté navigateur.
- Liste filtrable des clients et fiche de référence en lecture seule.
- Prise en charge d'un lien contextuel `?client_id=<identifiant>` ; le dossier ne s'affiche que si la session connectée est autorisée par RLS.
- Aucune écriture dans les tables Novacab et aucune migration à appliquer pour cette tranche.

## Limites connues

- La lecture réelle dépend de la configuration Supabase de l'environnement et des politiques RLS réellement actives dans le projet.
- Le dépôt contient plusieurs migrations historiques de politiques clients qui décrivent des stratégies différentes. Le code source seul ne permet pas de connaître l'état actuellement déployé dans Supabase : il faut contrôler les policies effectives dans le Dashboard SQL avant d'activer des écritures.
- Les missions, étapes, documents, tâches Pilotage et automatisations ne sont pas encore persistés.
- La connexion utilise les mêmes identifiants, mais les sessions de deux origines web restent séparées. Le SSO transparent entre les domaines sera une tranche distincte.

Voir `docs/INTEGRATION-AUDIT.md` et `docs/DEPLOYMENT.md`.

## v0.3 — Lettres de mission

- `src/ldm/pricing.js` : grille tarifaire (FIXED / UNIT / RANGE), filtrage par forme juridique, coefficient correcteur justifié.
- `src/ldm/templateEngine.js` : modèles `{{variable}}`, `{{#if}}…{{else}}…{{/if}}`, `{{#each lines}}` ; variables manquantes bloquantes.
- `src/ldm/workflow.js` : brouillon → validation associé (quatre yeux) → verrouillée ; nouvelle version par copie.
- `supabase/migrations/20261105_pilotage_ldm.sql` : tables, RLS par portefeuille, verrouillage, fonction `ldm_transition`, audit append-only.
  **À appliquer manuellement après contrôle des policies** (premières écritures de Pilotage).
- Sans catalogue en base, un barème et des modèles de **démonstration** sont utilisés (bandeau affiché).
- Hors périmètre : signature Yousign/DocuSign, relances, archivage SharePoint (Microsoft Graph).

## v0.4 — Paramètres : barème, modèles, règles

- Écran **Paramètres** : édition des prestations (forfait / volume / tranches, formes juridiques réservées ou exclues, simulateur), éditeur de modèles avec palette de variables, analyse statique (syntaxe, variables inconnues) et aperçu par forme juridique, règles de validation (rôles, tolérance du coefficient, TVA, quatre yeux), journal des modifications.
- Les modèles sont **immuables** : toute modification publie une nouvelle version ; les lettres déjà créées conservent leur texte et leurs prix figés.
- Une prestation n'est jamais supprimée, seulement désactivée (les lettres existantes y font référence).
- Migration supplémentaire : `supabase/migrations/20261106_pilotage_ldm_admin.sql` (à appliquer après la 20261105).
- Bouton d'import du barème et des modèles de démonstration pour un cabinet encore vide.

## v0.5.2 — Devis PDF au format du modèle cabinet

- Le devis imprimable reprend la structure du PDF AXE-EXPERTS fourni : page de présentation, fiche entreprise, domaines d’expertise, détail des prestations par catégorie, récapitulatif des honoraires et page d’acceptation.
- Le titre du document est « DEVIS » ; le contenu reste alimenté par le prospect, les prestations sélectionnées, le barème et les prix négociés.
- Pied de page cabinet répété à l’impression et mise en page A4 avec sauts de page. L’impression du navigateur permet l’enregistrement en PDF.

## v0.5 — Prospects et offres commerciales

La page **Lettres de mission** comporte désormais une entrée **Prospects & offres** : création d'un prospect, questionnaire de découverte, sélection des prestations du barème, aperçu du prix de grille et possibilité de saisir un prix négocié. Les totaux HT, récurrents mensuels/annuels, prestations ponctuelles, TVA et TTC sont recalculés à la volée.

Avant la première utilisation, appliquer dans Supabase SQL Editor la migration `supabase/migrations/20261107_pilotage_prospects.sql`, après les migrations LDM v0.3 et admin v0.4. Elle crée uniquement `ldm_prospects` avec isolation RLS par portefeuille. Elle ne crée et ne modifie aucun enregistrement de `public.clients`.

Le prospect reste distinct d'un client. Le statut **Lettre signée** est une confirmation manuelle ; après signature, créer/valider le dossier dans le référentiel Clients Novacab, puis créer la lettre définitive depuis ce dossier afin de conserver le contrôle et le workflow de validation existants. Le devis peut être imprimé en PDF depuis le navigateur. L'envoi électronique et la signature électronique automatisés ne sont pas inclus dans cette tranche.


## Refonte des documents et identité visuelle

Pour activer la personnalisation de l'identité des documents, appliquer après les migrations Pilotage existantes :

- `supabase/migrations/20261107_pilotage_ldm_branding.sql`

Dans **Paramètres > Identité visuelle**, chaque cabinet peut définir son logo, sa couleur principale, le nom, les coordonnées et les mentions du pied de page. Ces réglages sont partagés par les devis et les lettres de mission. Les lettres conservent un snapshot de l'identité visuelle lors de leur création/enregistrement.

Dans **Paramètres > Modèles de lettres**, le bouton **Publier les modèles enrichis** publie les modèles juridiques de démonstration comme nouvelles versions immuables. Les lettres déjà émises ne sont pas modifiées. Les modèles restent à faire valider par le cabinet au regard des normes professionnelles et de la situation du client ; ils ne constituent pas un avis juridique.


## v0.5.4 — Refonte complète de la lettre de mission

- Nouveau modèle éditorial Novacab, conçu sur une structure multipage inspirée du document de référence fourni, sans reprendre l'identité AXE Experts.
- Lettre structurée en cinq pages : identification et présentation de l'entreprise, détail des prestations, organisation et obligations, honoraires et clauses générales, conditions particulières et signatures.
- Aperçu A4 paginé, en-tête et pied de page répétés, pagination, tableaux lisibles et impression avec sauts de page dédiés.
- Ajout de champs facultatifs pour l'activité, le chiffre d'affaires, les volumes de factures, les opérations de caisse et les dates d'exercice / de mission.
- Correction de l'initialisation de la configuration de marque dans l'éditeur de lettre.
- Pour activer ce modèle dans une base existante : ouvrir **Paramètres > Modèles de lettres** et cliquer sur **Publier le nouveau modèle Novacab**. La publication crée une nouvelle version et ne modifie pas les lettres déjà émises.
- Les clauses proposées restent des bases génériques à faire valider par le cabinet avant usage contractuel.


## v0.5.5 — Mise en page et export PDF de la lettre de mission

- Suppression des sauts de page fixes : le contenu se répartit automatiquement sur les pages A4 afin d'éviter les pages presque vides.
- Refonte du flux éditorial : identification, présentation de l'entreprise, prestations, organisation, obligations, honoraires, clauses générales et signatures.
- Les prestations et leurs montants sont injectés dynamiquement depuis le chiffrage ; en l'absence de sélection, un message explicite remplace le tableau vide.
- Tableaux à largeur maîtrisée, cellules autorisées à revenir à la ligne, lignes conservées ensemble autant que possible à l'impression.
- En-tête et pied de page du cabinet répétés à l'impression, avec marges A4 réservées pour éviter tout chevauchement avec le texte.
- Les variables manquantes ne sont plus affichées sous forme de jetons techniques ; l'export est bloqué tant que les champs nécessaires ne sont pas renseignés.
- Le nom proposé à l'export PDF devient « Lettre de mission - [Nom du prospect / client] ».
- Publication du nouveau modèle depuis **Paramètres > Modèles de lettres > Publier le nouveau modèle Novacab**. Les anciennes lettres et leurs versions ne sont pas écrasées.
- Contrôles automatisés : 22 tests passent. La compilation Vite reste à effectuer dans l'environnement d'installation, les dépendances n'étant pas présentes dans l'environnement de modification.


## v0.5.6 — Direction artistique et identité de cabinet

- Nouvelle direction artistique de la lettre : typographie plus contemporaine, titres de section hiérarchisés, accent couleur du cabinet, rythme et espacements renforcés.
- Tableaux différenciés selon leur usage : présentation de l'entreprise, détail des prestations, récapitulatif des honoraires et signatures. En-têtes contrastés, lignes alternées, alignement des montants et colonnes dimensionnées.
- Pied de page répété à l'impression avec coordonnées et mentions légales personnalisées du cabinet ; le logo, la couleur, le nom et les coordonnées restent configurables dans **Paramètres > Identité visuelle**.
- L'identité visuelle est propre au portefeuille/cabinet et reprise dans le snapshot de la lettre. Aucun logo ni aucune coordonnée AXE Experts ne sont imposés dans le modèle.
- Aucun changement de schéma SQL : les réglages de marque utilisent la configuration déjà introduite en v0.5.5.
- Contrôles automatisés : 22 tests passent. Compilation Vite et contrôle visuel PDF à effectuer dans l'environnement d'installation.

## v0.5.7 — Référence cabinet et contrôle du logo

- La lettre conserve une présentation formelle inspirée du document de référence (identification du client, objet, sections numérotées, prestations, honoraires, clauses et acceptation), avec un nombre de pages qui s'adapte au contenu réellement sélectionné plutôt qu'un nombre de pages artificiellement imposé.
- Le logo est celui du cabinet configuré dans **Paramètres > Identité visuelle** ; aucun logo AXE Experts n'est injecté dans le modèle générique.
- Si l'affichage du logo est activé mais qu'aucun logo n'a été enregistré, l'export PDF est bloqué avec une indication claire. Le cabinet peut importer son logo ou choisir explicitement de ne pas l'afficher.
- Les clauses du PDF de référence n'ont pas été copiées mot pour mot : les clauses actuelles restent un modèle générique à valider par le cabinet. Les montants et annexes historiques du document signé ne sont pas repris.


## v0.6.0 — Générateur professionnel multi-cabinets

- Identité documentaire enrichie et indépendante par portefeuille : nom, adresse, téléphone, email, site internet, SIREN, inscription à l’Ordre, couleur, typographie, texte d’en-tête, logo et mode de pied de page.
- Aperçu de l’identité visuelle dans les paramètres et identité figée dans le snapshot de chaque lettre.
- Logo facultatif : en l’absence de fichier image, le nom du cabinet s’affiche et l’export PDF reste possible. Le logo est dimensionné dans un cadre proportionnel pour éviter toute déformation.
- Ajout d’un contrôle avant export distinguant les blocages (informations contractuelles requises, prestations, chiffrage, risque LCB-FT et variables) des alertes de complétude (SIREN, représentant, adresses et email).
- L’identité enrichie est stockée dans le JSONB `brand_config` existant : aucune nouvelle migration SQL n’est requise. Les anciennes configurations restent compatibles.
- Le workflow brouillon / validation / refus / nouvelle version est conservé. La v0.6.1 ajoute la traçabilité de l’envoi et de la réception de la signature, sans prétendre envoyer l’e-mail ni réaliser la signature électronique.
- Les clauses et modèles demeurent des trames à faire valider par le cabinet ; le PDF DIAMOND SUSHI de 2021 est une référence de structure, pas une source de clauses réputées à jour.


### Complément v0.6.1 — suivi de signature

Ajout d'un suivi manuel et auditable de l'envoi au client et de la réception de sa signature. L'envoi d'e-mail et la signature électronique ne sont pas exécutés par l'application : le cabinet utilise son canal habituel, puis enregistre l'opération. Appliquer `supabase/migrations/20261108_pilotage_ldm_delivery.sql` après les migrations LDM et branding précédentes. La fonction `ldm_delivery_transition` vérifie les statuts et écrit les événements dans le journal append-only. Le cabinet envoie le document depuis son canal habituel, puis enregistre l’envoi et la signature dans Novacab.

### Yousign v3 (V0.6.2)

Une passerelle Supabase Edge Functions facultative permet de créer et activer une demande de signature Yousign à partir d'un PDF final, puis de synchroniser son statut. Voir `docs/DEPLOYMENT.md` pour les secrets, migrations, déploiement et limites (PDF fourni manuellement, synchronisation manuelle, pas encore d'archivage automatique du PDF signé).

### V0.6.3 — archivage et notification après signature

Après confirmation Yousign du statut `done`, la fonction `yousign-sync` télécharge la version complétée du document et le dossier de preuve, puis les dépose dans le bucket privé `ldm-signed-archives`. Les chemins et la date d'archivage sont inscrits dans la mission. Une notification interne est créée lors du passage au statut signé. Le stockage n'est pas public ; les documents doivent être consultés par un accès authentifié côté application. L'API Yousign peut restreindre le téléchargement des audit trails selon le contrat et l'activation du compte : valider ce droit en sandbox avant la production.

> V0.6.4 : les fonctions `yousign-create` et `yousign-sync` déclarent désormais leurs en-têtes CORS directement dans `index.ts`, afin de pouvoir être déployées individuellement depuis le Dashboard Supabase sans dépendance au dossier `_shared`.

## LCB-FT (v0.6.6)
- Phase 1 : dossier client, synthèse, observations — `docs/LCBFT-PHASE-1.md`.
- Phase 2 : questionnaire personnalisable, enregistrable à tout moment, validable (quatre yeux), révisable et historisé — `docs/LCBFT-PHASE-2.md`.
- Migrations à appliquer dans l'ordre : `20261111_pilotage_lcbft_core.sql`, `20261112_pilotage_lcbft_core_fix_audit.sql`, `20261112_pilotage_lcbft_questionnaire.sql`.
- Tests SQL rejouables sur un Postgres local : `supabase/tests/run-local.sh`.

## v0.6.10 — Connaissance client LCB-FT

- Ajout du panneau **Connaissance client** au dossier LCB-FT : identification, activité, relation d'affaires et bénéficiaires effectifs.
- Préremplissage depuis la fiche client enrichie, sans modifier les données CRM.
- Consultation des justificatifs existants, traçabilité des vérifications et date de prochaine revue.
- Historisation par instantanés append-only, avec rattachement du dernier instantané aux évaluations de risques.
- Migration à appliquer : `supabase/migrations/20261122_pilotage_lcbft_client_knowledge.sql`.
- Détails, limites et contrôles préproduction : `docs/LCBFT-CONNAISSANCE-CLIENT.md`.

## Version 0.6.12 — Parcours LCB-FT rationalisé
- Retrait de la rubrique autonome « Vigilance LCB-FT », qui faisait doublon avec l’évaluation des risques.
- La décision relative au niveau de vigilance reste intégrée à l’évaluation des risques ; les mesures concrètes seront portées par la future rubrique « Diligences ».
- Les données historiques et la migration `20261123_pilotage_lcbft_vigilance.sql` ne sont pas supprimées afin de préserver les installations qui les auraient déjà appliquées. Le panneau autonome n’est plus proposé dans l’interface.
- Parcours de référence : Questionnaire LCB-FT, Évaluation des risques, Connaissance client, Diligences, Opérations sensibles et Historique du dossier.


### LCB-FT — Diligences (v0.6.13)

Le parcours LCB-FT comprend désormais le suivi des diligences : contrôles, responsables, échéances, statuts, justificatifs liés et historique append-only. Voir `docs/LCBFT-DILIGENCES.md` et appliquer les migrations `20261124_pilotage_lcbft_diligences.sql` puis `20261206_pilotage_lcbft_diligence_documents.sql`. La vigilance reste intégrée à la décision professionnelle de l’évaluation des risques ; elle n’est pas un module autonome.


### LCB-FT — Opérations sensibles (v0.6.14)

Ajout du registre des événements atypiques : description factuelle, typologie, source de détection, analyse, conclusion professionnelle, statut, responsable, échéance, justificatif et historique append-only. Aucun score ou traitement automatique n'est réalisé. Ne jamais y saisir d'information relative à une éventuelle déclaration de soupçon. Voir `docs/LCBFT-OPERATIONS-SENSIBLES.md` et appliquer `supabase/migrations/20261125_pilotage_lcbft_sensitive_operations.sql`.


### LCB-FT — Refonte ergonomique des vues Diligences et Opérations sensibles (v0.6.15)

- Présentation harmonisée avec un en-tête de module, un contexte client et des actions principales clairement visibles.
- Vue par défaut recentrée sur les indicateurs et les éléments déjà enregistrés ; les formulaires de création et de modification s'ouvrent à la demande.
- Cartes de suivi plus lisibles : statut, priorité, échéance, responsable, analyse et justificatifs mieux hiérarchisés.
- Historique conservé et consultable séparément ; aucune modification du modèle de données ni des migrations SQL.
- Mise en page adaptée aux écrans étroits.

## Version 0.6.16 — Historique central du dossier LCB-FT

- Ajout d'une vue chronologique centralisée regroupant les journaux du dossier, du questionnaire, des évaluations des risques, de la connaissance client, des diligences et des opérations sensibles.
- Recherche plein texte, filtres par rubrique, indicateurs d'activité et consultation des détails disponibles.
- Vue strictement en lecture seule : elle réutilise les journaux et instantanés déjà existants et ajoute une historisation append-only des modifications de la fiche de connaissance client.
- Les faits détaillés et notes d'analyse du registre des opérations sensibles ne sont pas recopiés dans la chronologie transversale.
- Migration Supabase à appliquer : `supabase/migrations/20261126_pilotage_lcbft_knowledge_history.sql`.


## Version 0.6.17 — Tableau de bord LCB-FT

- Ajout d'une vue portefeuille en tête du parcours LCB-FT : dossiers suivis, diligences ouvertes et en retard, opérations sensibles en cours, révisions à effectuer et questionnaires en attente de validation.
- Liste priorisée des points à traiter avec accès direct au dossier et à la rubrique concernée.
- Indicateurs agrégés depuis les tables LCB-FT existantes, dans le périmètre d'accès Supabase de l'utilisateur connecté.
- Aucun changement de schéma ni migration SQL supplémentaire. Les données détaillées restent dans leurs modules respectifs.
- La fiche PDF de synthèse LCB-FT destinée au visa et à la signature de l'expert est prévue comme étape suivante.

## Fiche de synthèse LCB-FT – visa de l’expert (v0.6.22)

Depuis la synthèse d’un dossier client LCB-FT, l’action **Préparer le PDF pour visa expert** ouvre un document imprimable/enregistrable au format PDF. Il reprend le dernier questionnaire, la dernière évaluation des risques, la connaissance client, les bénéficiaires effectifs, les vérifications, les pièces référencées, les diligences et les événements atypiques. Une page finale permet à l’expert de noter ses réserves, son nom, sa qualité, la date et sa signature manuscrite.

L’export est une photographie des données disponibles au moment de sa génération. Il ne valide pas automatiquement le dossier, ne signe pas électroniquement le document et n’intègre pas les fichiers justificatifs eux-mêmes. Les références des documents sont listées pour consultation séparée. Le PDF est produit via la boîte d’impression du navigateur : choisir **Enregistrer au format PDF**.


## Refonte de la présentation PDF expert (v0.6.22)

La fiche de synthèse LCB-FT adopte une mise en page A4 plus structurée : hiérarchie typographique renforcée, couverture clarifiée, tableaux allégés pour les diligences et opérations sensibles, en-têtes de tableaux répétés à l’impression et blocs de signature mieux espacés. Les données exportées, les règles de validation et le processus de signature manuscrite restent inchangés.

## Nettoyage éditorial du PDF expert (v0.6.22)

Suppression des avertissements éditoriaux internes de la rubrique « Opérations sensibles et événements atypiques » et du disclaimer juridique générique en couverture. Le document conserve les données du dossier et les informations pratiques utiles à la revue et au visa de l’expert.


## Ajustements finaux du visa PDF expert (v0.6.22)

- Zone de validation réduite à un seul bloc « Expert / signataire », avec uniquement le nom et la qualité ainsi que la date.
- Suppression du visa complémentaire, du champ de signature et de la mention explicative relative à la signature.
- Remplacement des caractères de cases à cocher par des cases vides dessinées en CSS pour une meilleure restitution à l’impression.
- Réduction de l’espace réservé à la conclusion afin d’équilibrer la page de revue.

## Version 0.6.23 — Reprises de dossiers

- Création de deux parcours séparés : reprise externe (provenance, contact confrère, date de réception, éléments reçus/manquants et contrôles) et transfert interne (collaborateur sortant/entrant, motif, avancement, actions en attente et échéance).
- Liste de suivi commune avec statuts « À contrôler », « En cours » et « Terminée ».
- Enregistrement isolé par portefeuille dans `pilotage_dossier_reprises`, protégé par les politiques RLS Supabase.
- Une reprise ne modifie pas les données métier du dossier client : elle constitue un suivi distinct.
- Migration à appliquer : `supabase/migrations/20261127_pilotage_dossier_reprises.sql`.


## Version 0.6.24 — Chronologie des reprises

- Journal chronologique dédié aux reprises externes et transferts internes.
- Événement de création et historique des changements de statut.
- Consultation repliable par reprise, avec date et nature de l’événement.
- Table dédiée `pilotage_dossier_reprise_events`, isolée par portefeuille et sans droits de modification/suppression pour les utilisateurs.
- Migration : `20261128_pilotage_dossier_reprise_events.sql`.


### v0.6.26 – Document de clôture de mission

Ajout d’un export imprimable/PDF par dossier de fin de mission, intégrant le motif, les dates, les éléments de clôture opérationnelle, la chronologie des événements et un espace de validation du responsable. L’export n’inclut aucun contenu confidentiel relatif à une éventuelle déclaration de soupçon.


### v0.6.27 – Modification et suppression des demandes de fin de mission
- Ajout de l’édition des demandes existantes avec journalisation de chaque modification.
- Ajout de la suppression logique avec confirmation ; la demande est masquée de la liste mais son historique est conservé.
- Migration à appliquer : `supabase/migrations/20261130_pilotage_fin_mission_edit_delete.sql`.


### v0.6.28 – Amélioration du PDF de clôture de mission

- Refonte de la présentation imprimable avec hiérarchie visuelle renforcée, identification du client et statut mis en évidence.
- Répartition en deux pages A4 : formalisation en page 1 ; clôture opérationnelle, chronologie et validation en page 2.
- Amélioration des espacements, alignements, tableaux d’historique, zones de validation et règles de pagination.
- Aucun champ du volet conformité ou contenu confidentiel LCB-FT n’est ajouté à l’export.


### v0.6.29 – Première version du suivi opérationnel des missions

Le module **Suivi des missions** est raccordé au référentiel clients Novacab et au portefeuille de l’utilisateur. Il permet de créer et modifier une mission, de préciser son type, son responsable, sa priorité, ses dates et son périmètre, puis d’ajouter des tâches avec responsable et échéance. Le tableau de bord présente les volumes actifs, terminés et en retard, avec recherche et filtres par statut. Les tâches peuvent être cochées comme réalisées, les statuts sont modifiables depuis la liste et les missions peuvent être archivées sans effacer leur historique. Les événements sont conservés dans un journal append-only.

Appliquer la migration `supabase/migrations/20261201_pilotage_missions.sql` avant d’utiliser le module. Les responsables sont saisis en texte libre dans cette première version ; l’affectation à un annuaire de collaborateurs et les notifications automatiques seront traitées dans une étape ultérieure.


## v0.6.30 — Retrait du module « Suivi des missions »

- Retrait de l'entrée de navigation, de la route d'affichage, de la page et de ses tests dédiés.
- Les modules **Reprises de dossiers** et **Fin de mission** sont conservés.
- La migration `supabase/migrations/20261202_remove_pilotage_missions.sql` supprime les tables dédiées `pilotage_missions` et `pilotage_mission_events` ainsi que leur trigger/fonction, après vérification qu'aucun autre module ne les utilise.
- La migration historique de création `20261201_pilotage_missions.sql` est conservée pour ne pas réécrire l'historique des déploiements ; la migration de retrait doit être appliquée après elle.


## Version 0.6.44 — Phase 7 : rapports programmés

- Programmations mensuelles, trimestrielles et annuelles par cabinet/portefeuille, client ou collaborateur.
- Mise en pause, réactivation, suppression et repérage des échéances arrivées à terme.
- Historique des instantanés KPI avec période et auteur de génération.
- Nouvelle migration additive `20261214_pilotage_scheduled_reports.sql` avec RLS par portefeuille.
- Les échéances sont traitées par un utilisateur connecté dans l’application. L’exécution en tâche de fond, la génération autonome de fichiers et leur envoi e-mail nécessitent un ordonnanceur et un service serveur non inclus dans cette phase.


## Version 0.6.74 — Reprise AGE / AGO et EBICS

Le module **AGE / AGO** lit l’historique existant dans Novacab et permet de le reprendre dans la table Process `pilotage_ago_records`, puis de modifier les exercices depuis Process. Les banques EBICS sont reprises depuis `administration.tools.ebicsBanks` avec les comptes et procédures historiques associés. Les données Novacab ne sont pas modifiées par cette reprise.

Avant utilisation, appliquer les migrations `20261117_pilotage_ago_records.sql` et `20261226_pilotage_ebics_legacy_data.sql`, après leurs dépendances respectives (accès dossiers, moteur de procédures et migration EBICS par banque). Lancer ensuite **Importer l’historique Novacab** dans AGE / AGO et **Reprendre les EBICS de Novacab** dans Procédures clients.

Les imports réels nécessitent une session Supabase autorisée et doivent être contrôlés dans l’environnement du cabinet.

## Version 0.6.75 — AGE / AGO comme procédure annuelle

La vue AGE / AGO est organisée par dossier et exercice, avec règles de forme juridique reprises de Novacab, échéance indicative, checklist opérationnelle, génération idempotente des suivis annuels et intégration aux rapports du cabinet, par collaborateur et aux exports spécialisés. La migration `20261117_pilotage_ago_records.sql` doit être appliquée au préalable.


## Version 0.6.76 — SCI non concernées dans AGE / AGO

- Les dossiers SCI restent visibles dans le tableau AGE / AGO avec le statut fixe « Non concernée ».
- Les SCI sont exclues des procédures à réaliser, des retards, des taux de réalisation et des échéances AGE / AGO.
- Les rapports globaux, par collaborateur et les exports distinguent les dossiers non concernés sans les compter comme des procédures ouvertes.
- Les données historiques ne sont pas supprimées ; l’affichage applique la règle SCI sans réécrire l’historique stocké.
- Les autres formes juridiques conservent leurs règles existantes.


### v0.6.78 — AGE / AGO : validation à quatre yeux

La clôture est acquise après archivage du PV, transmission par le collaborateur et validation par un profil global. Les filtres de synthèse ouvrent directement les dossiers correspondants. Appliquer `supabase/migrations/20261118_pilotage_ago_double_validation.sql` après les migrations AGE / AGO et de gestion des accès. Les anciennes procédures déjà tenues doivent être revues et validées pour être considérées finalisées selon cette règle.

## 0.6.79 — Correctif historique AGE / AGO

Les AGO déjà tenues avant l'introduction du workflow de double validation restent reconnues comme finalisées. La validation en quatre yeux s'applique aux nouvelles clôtures, sans invalider rétroactivement les dossiers historiques.


## Version 0.6.80 — Couverture EBICS par dossier

- Le tableau EBICS mesure désormais les dossiers clients actifs équipés / non équipés (`X/Y`), avec taux de couverture.
- Un dossier est équipé si au moins une banque est active et validée.
- Les dossiers sans EBICS peuvent recevoir un motif d’absence et une précision, enregistrés durablement et cloisonnés par portefeuille.
- Migration requise : `supabase/migrations/20261119_pilotage_ebics_coverage_reasons.sql`.

## Version 0.6.81 — Passerelle métier EBICS

- Ajout de la passerelle autonome « Gestion EBICS » dans le menu métier.
- Les procédures générales sont séparées des suivis bancaires EBICS.
- Les deux cartes « Dossiers EBICS actifs » et « Dossiers EBICS non actifs » ouvrent chacune leur liste de dossiers.
- Un dossier est actif uniquement si au moins une banque est active et validée ; les banques peuvent être ouvertes individuellement depuis la synthèse pour modifier leur statut et leur date d'activation.
- La gestion des motifs d'absence reste intégrée à la liste des dossiers EBICS non actifs.

## Version 0.6.103 — Plan annuel de revalorisation des honoraires

Cette version ajoute dans Administration & Direction > Cockpit financier > Honoraires comptables un circuit de préparation, validation, programmation et application des revalorisations annuelles. Appliquer la migration `supabase/migrations/20270101_process_fee_revaluation_plan.sql` avant utilisation. Les propositions ne modifient pas les tarifs tant que la direction n'a pas déclenché l'action « Appliquer » à la date d'effet.
