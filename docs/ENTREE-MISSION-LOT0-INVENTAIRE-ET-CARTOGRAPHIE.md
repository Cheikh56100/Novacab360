# NOVACAB Entrée en mission — Lot 0 : inventaire et cartographie

Date de revue : 19 décembre 2026  
Base de travail : monorepo NOVACAB 360 v0.8.159 ; application Entrée en mission v0.2.2 avant cette mise à jour.  
Référence fonctionnelle : « Cahier des charges – Refonte du module Entrée en mission (parcours Devizen) », version finale, décembre 2026.

## 1. Règle de conservation

Aucune table, ligne, pièce, historique, fonction métier ou politique existante ne doit être supprimée pour réaliser cette refonte. Les évolutions de schéma seront additives. Les anciennes interfaces pourront être retirées de la navigation après bascule, mais les données et leur accès historique devront rester disponibles.

## 2. Inventaire de l'application actuelle

| Domaine | Existant constaté dans le dépôt | Réutilisation / limite |
|---|---|---|
| Authentification | Session Supabase, recherche du membre `team`, contrôle du statut actif | À conserver ; renforcer les contrôles côté serveur pour chaque action sensible |
| Accès logiciel | `novacab_cabinet_software_access`, `novacab_team_software_access`, exception `super_admin` | À conserver ; tester le cloisonnement multi-cabinets |
| Prospects | `ldm_prospects`, liste, recherche, création, conversion via RPC | Base de la fiche entité ; manque l'historique structuré de données brutes/corrigées et dirigeants/signataires |
| SIREN | API publique `recherche-entreprises.api.gouv.fr`, préremplissage nom/ville/forme/activité | À conserver et compléter : SIRET, NAF, date de création, adresse complète, effectif et journal des corrections |
| Documents prospects | `ldm_prospect_documents`, bucket privé `ldm-prospect-documents`, dépôt pending/uploaded et URL signée | À conserver ; compléter les types de pièces et rattachements entité/mission/devis/LM/SEPA/LAB |
| LCB-FT prospect | `lcbft_cases`, connaissance, bénéficiaires effectifs, vigilance, risques, diligences, opérations sensibles, instantanés, suivi confidentiel | Réutiliser ; compléter contrôles de listes horodatés, décision, dérogation LM et réexamen périodique |
| Questionnaire | Réutilisation de `QuestionnairePanel` de NOVACAB Process | Conserver le composant métier et ses RPC, vérifier le périmètre prospect/client |
| Lettres de mission | `EngagementLettersPanel` réutilisé depuis NOVACAB Process | Existant distinct du parcours Devizen ; audit de compatibilité requis. Pas encore de conversion devis accepté → LM complète |
| SEPA | Aucun espace SEPA dédié identifié dans l'application Entrée en mission | À construire : mandats, RUM, ICS, IBAN/BIC, statuts, échéancier et alertes |
| Devis | Aucun moteur de devis Devizen autonome identifié dans l'application | À construire : modèles, blocs, champs, tarifs, calculs, versions, PDF et statuts |
| Signature Yousign | Décision documentée dans `docs/ENTREE-MISSION-YOUSIGN-DECISION-ET-INTEGRATION.md` | Non implémentée : Edge Functions, stockage, webhook, RLS, archivage et tests sandbox à réaliser |
| Maintien de mission LAB | Pas d'espace de réexamen identifié dans l'application | À construire : périodicité, préremplissage, comparaison, décision et audit |
| Audit transversal | Composants/paquets d'audit présents dans le monorepo ; audit dédié au nouveau cycle non identifié | À cartographier et brancher sans altérer l'audit existant |

## 3. Cartographie cible des objets

- **Entité** : identité légale pivot, SIREN/SIRET, adresses, NAF, forme juridique, date de création, effectif, capital, TVA intracommunautaire, contacts, dirigeants et signataires.
- **Mission** : relation contractuelle, statut et période ; elle relie l'entité aux devis, LM, SEPA et dossiers LAB.
- **Devis** : modèle versionné, blocs/champs ordonnés, valeurs, tarifs gelés à l'envoi, calculs et PDF généré depuis les données.
- **Lettre de mission** : version et clauses issues du devis accepté, signataires, demande Yousign, preuve et document signé.
- **SEPA** : mandat et échéancier reliés à l'entité et à la mission.
- **LAB** : dossier d'identification, bénéficiaires effectifs, scoring, vigilance, diligences, contrôles et décisions.
- **Maintien LAB** : réexamen versionné, copie de travail du précédent, différences, décision motivée et prochaine échéance.
- **Pièces et audit** : références d'entité/mission/objet métier, sans recopier les données pivot.

## 4. Écarts prioritaires et ordre de réalisation

1. Lot 0 : finaliser l'inventaire réel des tables/RPC/policies, tests RLS inter-cabinets, sauvegarde et copie de recette avant migration.
2. Lot 1 : étendre la fiche entité et la recherche SIREN ; historiser la réponse brute, les valeurs retenues, les corrections, l'auteur et la date.
3. Lot 2 : construire le moteur de devis Devizen, d'abord le modèle « DEVIS COMPTA BIC - nouveau format ».
4. Lot 3 : générer les PDF, convertir devis accepté en LM, intégrer Yousign v3 en sandbox, webhooks, archivage signé et audit trail.
5. Lot 4 : construire SEPA (hors export pain.008 en V1).
6. Lot 5 : compléter Processus LAB, contrôles de listes et dérogation de signature LM.
7. Lot 6 : construire Maintien de mission LAB.
8. Lot 7 : tableau de bord, notifications, reprise des documents/historiques et recette bout en bout.

## 5. Conditions de sécurité et de bascule

- Ne jamais faire confiance à un `portefeuille_id`, rôle ou identifiant d'entité fourni par le navigateur sans contrôle serveur.
- Toute nouvelle table métier doit avoir `portefeuille_id` non nul, RLS activée, policies de lecture/écriture testées et index adaptés.
- Les clés Yousign restent dans les secrets Supabase Edge Functions, jamais dans Vite ni dans le navigateur.
- Les webhooks Yousign doivent être authentifiés selon le mécanisme officiel applicable, dédupliqués et idempotents.
- Le blocage LAB avant signature est la règle ; la dérogation exige motif, valideur autorisé et date limite, avec suivi jusqu'à levée.
- Pas de bascule de production avant recette sur copie et vérification des documents/historiques conservés.

## 6. État de validation de cette revue

Cette revue confirme la présence des briques prospect, SIREN, documents et LCB-FT prospect, ainsi que la réutilisation des lettres de mission de NOVACAB Process. Elle ne prétend pas valider le schéma complet de production, les policies RLS de toutes les tables ni le comportement de l'API Yousign : ces vérifications exigent une recette dédiée sur le projet et une sandbox. Aucun changement de données Supabase n'est effectué par ce document.
