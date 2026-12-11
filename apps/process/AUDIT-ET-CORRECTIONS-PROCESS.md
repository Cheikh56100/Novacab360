
## Harmonisation de l'apparence — reprise sur les ZIP d'origine (25/11/2026)

- Le mode sombre devient le thème initial sur une nouvelle installation ; une préférence explicite `light` ou `dark` déjà enregistrée reste respectée.
- Le test de thème a été mis à jour pour couvrir ce comportement.
- Les autres choix de thème restent disponibles dans les paramètres.

## 25/11/2026 — Fiabilisation des dates du pilotage

- Correction d'un risque de décalage d'un jour dans les filtres de période du module « Pilotage & Performance » : les dates de début/fin, les périodes rapides et le calcul des retards sont désormais formatés à partir du calendrier local, sans conversion UTC.
- Ajout d'un utilitaire dédié aux dates sans heure (`YYYY-MM-DD`) et de tests couvrant le formatage local, le parsing à midi local et le rejet des dates invalides.
- Extension de la correction aux missions : date de début par défaut, dates d'achèvement, détection des échéances en retard et affichage des dates sans heure UTC.
- Extension à l'inventaire collaborateur : date de remise initiale calculée sur le calendrier local.
- Ajout de tests de comparaison des échéances calendaires.
- Résultat vérifié après correction : **497 tests réussis, 0 échec, 1 test ignoré** (jeu de données Excel de test absent), sur 498 tests.

## 25/11/2026 — Extension de la fiabilisation des échéances

- Les dates calendaires utilisées pour le retard des procédures, le tableau de pilotage, les rapports, le suivi AGE/AGO et les diligences LCB-FT utilisent désormais le calendrier local (`toLocalDateOnly`) plutôt que la date UTC.
- La date de demande d'une mission partagée est également créée sur le jour local ; la date d'achèvement d'une mission utilise le même référentiel.
- Ajout de tests de non-régression simulant un fuseau horaire américain à proximité de minuit UTC, afin de vérifier qu'une échéance du jour local n'est pas signalée en retard prématurément.
- Résultat vérifié après ces modifications : **499 tests réussis, 0 échec, 1 test ignoré**, sur 500 tests.
- La compilation de production reste non vérifiée : la commande `npm run build` échoue car le binaire `vite` n'est pas présent dans l'environnement (`vite: not found`).

## 25/11/2026 — Cohérence des dates dans les modules métier

- Extension de la date locale aux dates de saisie et de suivi de la facturation, des encaissements, du budget, du suivi des bilans, des clôtures de dossiers et des départs collaborateurs.
- Extension aux dates LCB-FT (dossiers, diligences, opérations atypiques et archivage de synthèse signée), aux événements bancaires de la fiche client, ainsi qu'aux échéances de pilotage des collaborateurs.
- Les bascules de suivi des lettres de mission et de facturation électronique utilisent désormais la date calendaire locale pour leurs horodatages métier sans heure.
- Tests relancés après l'ensemble des changements : **499 réussis, 0 échec, 1 ignoré**, sur 500 tests.

## 25/11/2026 — Cohérence du retard des missions

- Correction du calcul des missions en retard : une mission annulée ou archivée n'est plus signalée comme en retard, au même titre qu'une mission terminée.
- Le compteur « En retard », le filtre correspondant et le badge affiché sur chaque mission utilisent désormais une règle métier commune.
- Ajout de tests unitaires couvrant les statuts planifié, en cours, terminé, annulé et archivé, ainsi que la cohérence entre compteur et filtre.
- Vérification complète : `npm test` — **501 réussis, 0 échec, 1 ignoré**, sur 502 tests.

## 25/11/2026 — Validité des documents clients

- Correction du contrôle des dates d'expiration dans la fiche client : un document dont la date d'expiration est aujourd'hui reste valable jusqu'à la fin de cette journée ; il ne passe en « Expiré » qu'à partir du lendemain.
- L'affichage des champs date seule respecte le calendrier local et n'effectue plus de conversion UTC susceptible de décaler le jour.
- Ajout de tests ciblés sur l'expiration le jour même, la veille et le lendemain.

## 25/11/2026 — Défense complémentaire sur l'inventaire collaborateur

- Centralisation de la règle d'habilitation de gestion de l'inventaire dans `src/inventory/permissions.js`, en cohérence avec les rôles d'encadrement déjà retenus dans la navigation Process et la politique RLS de la migration `20261118_pilotage_collaborator_inventory.sql`.
- Transmission explicite de cette habilitation au composant d'inventaire ; les actions de création, modification et suppression sont masquées et leurs gestionnaires refusent également l'action si le profil n'est pas habilité.
- Ajout d'un message explicite en consultation seule et de tests couvrant les rôles principaux, les rôles secondaires et le masquage des actions.
- Cette protection d'interface complète les contrôles RLS existants ; elle ne les remplace pas. La migration n'a pas été exécutée sur une base distante dans cet environnement.
- Vérification complète après modification : `node --test tests/*.test.js` — **506 réussis, 0 échec, 1 ignoré**, sur 507 tests.

## 25/11/2026 — Fidélité de l'historique des départs collaborateurs

- Correction de la consultation d'un départ déjà clôturé : l'écran utilise désormais l'instantané `inventory_snapshot` enregistré au moment de la validation, au lieu de relire et afficher l'inventaire courant susceptible d'avoir évolué depuis.
- Les dossiers en cours continuent d'afficher l'inventaire courant ; si l'instantané historique est absent ou invalide, le composant conserve un repli sur les données disponibles.
- Ajout de tests ciblés sur les départs clôturés, les départs en cours, les instantanés invalides et les réponses vides.
- Vérification complète : `npm test` — **510 réussis, 0 échec, 1 ignoré**, sur 511 tests.

## 25/11/2026 — Sécurisation et consultation des départs historiques

- L'écran « Départ collaborateur » applique désormais la même habilitation d'encadrement que l'inventaire ; l'accès est refusé côté interface aux profils non autorisés, même si l'utilisateur tente d'ouvrir directement le composant.
- Les collaborateurs inactifs ne sont plus exclus de la liste de sélection : leurs dossiers de départ clôturés restent consultables. Les collaborateurs actifs sont proposés en premier et les profils inactifs sont explicitement signalés.
- L'habilitation est transmise depuis le hub de gestion des collaborateurs et le composant conserve un contrôle de repli à partir du membre connecté.
- Ajout de tests couvrant la protection d'accès et la présence des collaborateurs inactifs pour la consultation historique.
- Vérification complète : `npm test` — **512 réussis, 0 échec, 1 ignoré**, sur 513 tests.
- La sécurité des données reste également assurée par les politiques RLS existantes ; aucune migration distante ni test Supabase connecté n'a été exécuté dans cet environnement.

## 25/11/2026 — Confirmation de suppression définitive du dossier client

- Correction d'un décalage possible entre le nom affiché dans Process et le nom canonique utilisé par la RPC Supabase : le bridge expose désormais `confirmationName`, calculé selon le même ordre que la base (`nom`, puis `raison_sociale`, puis identifiant du dossier).
- La double confirmation nominative utilise ce nom canonique. Les dossiers sans dénomination peuvent donc être confirmés avec leur référence, au lieu d'afficher un libellé de présentation qui ne correspond pas à la valeur attendue côté serveur.
- Ajout de tests de mapping pour les dossiers nommés, ceux identifiés par leur raison sociale et ceux sans dénomination, ainsi qu'un test de raccordement à la RPC.
- Vérification complète : `npm test` — **516 réussis, 0 échec, 1 ignoré**, sur 517 tests.
- Cette vérification couvre le mapping et le raccordement du code ; elle ne remplace pas un test réel de suppression sur une base Supabase.

## 25/11/2026 — Visibilité de l'état archivé dans la fiche client

- La fiche client affiche désormais un avertissement explicite lorsqu'elle est ouverte depuis le répertoire des dossiers archivés.
- Le message précise que l'historique reste consultable dans Process et que la restauration administrative doit être effectuée depuis l'application Novacab source : le bridge Process est en lecture seule sur `clients` et ne modifie pas `archiveDossier`.
- Ajout d'un test de non-régression sur l'affichage de l'avertissement et sur la limite fonctionnelle du bridge.
- Vérification complète : `node --test tests/*.test.js` — **517 réussis, 0 échec, 1 ignoré**, sur 518 tests.

## 25/11/2026 — Résolution des affectations historiques par identifiant utilisateur

- Le rapport de pilotage des dossiers résout désormais les affectations enregistrées soit avec l'identifiant du membre d'équipe (`team_member_id`), soit avec l'UUID du compte Supabase (`user_id`).
- Cette compatibilité évite qu'un expert, chef de mission, collaborateur ou assistant déjà présent dans le portefeuille apparaisse à tort comme « Responsable non identifié » dans les rapports historiques.
- Les correspondances par nom restent disponibles en solution de repli lorsque l'identifiant n'est pas renseigné ou ne correspond pas.
- Ajout d'un test couvrant les quatre rôles et les deux formats d'identifiants.
- Vérification complète : `npm test` — **518 réussis, 0 échec, 1 ignoré**, sur 519 tests.

## 25/11/2026 — Validation des demandes de passation interne

- Le parcours de transfert interne exige désormais le collaborateur actuellement responsable, le collaborateur repreneur et le motif de transmission.
- Les transferts vers le même collaborateur sont refusés, y compris lorsque les noms diffèrent uniquement par les accents, la casse ou les espaces.
- L'interface précise que l'enregistrement trace une demande de passation et sa chronologie, mais ne modifie pas automatiquement les affectations de la fiche client. La mise à jour des affectations reste une opération distincte à effectuer après validation du cabinet.
- Le libellé du bouton distingue maintenant la demande de passation de la reprise externe ; le champ de suivi est nommé « État de la demande ».
- Ajout de tests unitaires de validation et de non-régression de l'interface.
- Vérification complète : `npm test` — **523 réussis, 0 échec, 1 ignoré**, sur 524 tests.
- La compilation n'a pas pu être exécutée : le dossier `node_modules/vite` existe mais le binaire `node_modules/.bin/vite` est absent. Aucun test de navigateur ou de base Supabase connectée n'a été exécuté.

## 25/11/2026 — Journalisation atomique des reprises de dossiers

- Constat : la création d'une reprise et la modification de son statut étaient suivies d'une insertion séparée dans `pilotage_dossier_reprise_events`. En cas d'échec de la seconde requête, la reprise pouvait exister ou changer de statut sans événement correspondant.
- Correction : ajout de la migration `20270107_pilotage_dossier_reprise_atomic_timeline.sql`. Un déclencheur PostgreSQL écrit l'événement de création ou de changement de statut dans la même transaction que l'opération métier. Les reprises historiques dépourvues d'événement de création sont initialisées sans doublon.
- Interface : suppression des écritures de journalisation en double côté navigateur ; la chronologie est désormais alimentée par la base. Les erreurs de lecture de la chronologie sont remontées explicitement.
- Vérification : `npm test` dans Process — 525 tests, 524 réussis, 0 échec, 1 ignoré (fixture Excel absente).
- Limite : migration non appliquée sur une base Supabase réelle ; compilation Vite et parcours navigateur non vérifiés dans cet environnement.

## 25/11/2026 — Contrôle des affectations réelles, permissions de transfert et pilotage

- Ajout d'un contrôle de qualité des affectations du portefeuille : identifiants d'équipe inconnus, anciennes affectations uniquement par nom et noms ambigus sont distingués dans le tableau de pilotage.
- Le parcours de transfert interne utilise désormais les identifiants réels des membres `team`, et non des champs texte libres. La liste est limitée aux membres actifs du portefeuille ; les membres inactifs ou d'un autre portefeuille sont refusés.
- Les demandes de transfert interne et leurs changements de statut sont réservés aux experts, administrateurs, directeurs et chefs de mission. Le contrôle est appliqué dans l'interface et par une politique RLS restrictive Supabase.
- Une migration vérifie aussi en base que les deux identifiants existent, sont actifs, appartiennent au portefeuille et sont différents.
- Les plans d'action de Pilotage & Performance sont désormais créables par les profils de pilotage habilités ; les collaborateurs peuvent modifier uniquement les actions qu'ils ont créées ou qui leur sont affectées. Les modifications sont également protégées par RLS.
- Les demandes de passation restent des demandes tracées : elles ne changent pas directement les affectations du dossier. Cette distinction évite qu'une demande non validée déplace silencieusement un portefeuille client.
- Fichiers principaux : `src/assignments/access.js`, `src/takeover/TakeoverPage.jsx`, `src/strategic/permissions.js`, `src/strategic/PilotagePerformancePage.jsx`, migration `20270108_process_assignment_transfer_permissions.sql`.
- Vérification : `npm test` — 534 réussis, 0 échec, 1 ignoré (fixture Excel absente), sur 535 tests.
- Compilation non réalisée : `vite: not found`. Migration non exécutée sur Supabase réel ; le contrôle de données est testé sur des jeux unitaires et la migration SQL est vérifiée statiquement.

## 25/11/2026 — Alignement des habilitations Administration & Direction et garde-fou de clôture

- Constat : la fonction `isManager` du cockpit ne suivait pas exactement les rôles admis par la politique RLS `process_is_admin` (le front reconnaissait notamment `directeur_mission`, tandis que le SQL reconnaissait `direction`, `directeur` et `associé`). Cela pouvait afficher une interface de gestion à un profil refusé par la base, ou masquer le cockpit à un profil pourtant autorisé.
- Correction : centralisation de la règle d'interface dans `src/administration/permissions.js`, avec normalisation des accents, espaces, tirets et rôles secondaires. La liste côté interface correspond désormais aux rôles de la fonction SQL `process_is_admin` ; RLS reste l'autorité de sécurité.
- Constat : `AdministrationPage` désactivait déjà les statuts de clôture pour les demandes historiques issues de `administration_requests`, mais `updateAdminRequest` pouvait encore être appelé directement avec un statut de clôture et écrivait celui-ci sans double validation.
- Correction : ajout de `src/administration/requestValidation.js` et contrôle dans `updateAdminRequest` avant toute requête Supabase. Les demandes historiques peuvent toujours être suivies et mises à jour en cours de traitement, mais leur clôture est bloquée tant qu'un circuit serveur de double validation n'est pas disponible.
- Tests ajoutés : rôles autorisés/refusés, rôle secondaire, normalisation, garde-fou API, absence d'écriture Supabase lors d'une clôture bloquée et maintien du circuit de double validation natif Process.
- Vérification complète Process : `npm test` — **542 réussis, 0 échec, 1 ignoré**, sur 543 tests.
- Vérification Compta : `npm test` — **173 réussis, 0 échec**.
- Compilation toujours non disponible : le répertoire `node_modules/vite` est invalide/incomplet et le binaire `node_modules/.bin/vite` est absent. Aucun test navigateur ni Supabase distant n'a été exécuté.
- Migration complémentaire : `20270109_process_admin_role_normalization.sql` normalise côté SQL les espaces et tirets dans les rôles Administration & Direction, tout en conservant le contrôle du membre actif, du compte Auth et du portefeuille.
- Tentative de restauration des dépendances : `npm ci --offline` impossible car plusieurs archives npm ne sont pas présentes dans le cache ; `npm ci` a ensuite expiré faute de téléchargement complet. `npm run build` confirme `vite: not found`.

## 25/11/2026 — Notifications des évolutions administratives

- Constat : le déclencheur de notification prévenait le demandeur uniquement lors d'un changement de statut ou de compte rendu. Les changements d'affectation, d'échéance ou de checklist pouvaient donc être enregistrés sans notification dédiée au demandeur.
- Correction : remplacement de la fonction `process_notify_admin_request()` par une version qui détecte les changements de statut, responsable, échéance, plan d'action et compte rendu, puis notifie le demandeur dans la même transaction que la mise à jour.
- Le message indique les catégories modifiées et le statut ; le compte rendu est tronqué à 220 caractères et le message final à 1 000 caractères afin de ne pas exposer inutilement l'intégralité du contenu.
- La notification des responsables lors de la création d'une demande est conservée. La fonction reste `SECURITY DEFINER`, avec `search_path` fixé et exécution directe révoquée aux rôles clients.
- Migration ajoutée : `20270110_process_admin_request_update_notifications.sql`.
- Tests ajoutés : changements surveillés, caractère transactionnel du trigger, limites de contenu.
- Vérification complète Process : `npm test` — **546 réussis, 0 échec, 1 ignoré**, sur 547 tests.
- Limite : migration non appliquée sur Supabase distant ; notification réelle et permissions RLS restent à valider sur une préproduction.
