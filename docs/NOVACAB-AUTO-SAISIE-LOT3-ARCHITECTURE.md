# NOVACAB AUTO-SAISIE AI — Lot 3

## Architecture livrée

Le lot 3 conserve le moteur déterministe des lots 1–2. Il ajoute un dépôt Supabase préparé, une API d'administration, un panneau de supervision dans Administration & Direction, une fonction d'enrichissement sémantique à fournisseur interchangeable, ainsi que des tests et les présentes consignes.

### Données partagées

- `process_autosaisie_profiles` conserve une version immuable du profil client et de son plan comptable.
- `process_autosaisie_feedback_events` garde chaque correction acceptée ou refusée, l'auteur, le dossier, le compte précédent/confirmé, le contexte et la justification.
- `process_autosaisie_rules` conserve les règles client, secteur et cabinet. Une correction client confirmée devient utilisable à l'échelle de ce dossier. Une portée secteur ou cabinet reste `pending_approval` jusqu'à une revue par une autre personne habilitée. La version d'une règle est conservée; son état de cycle de vie peut évoluer et chaque transition est copiée dans le journal d'événements.
- `process_autosaisie_rule_events` garde les demandes, décisions et instantanés de version.
- `process_autosaisie_decisions` sert de journal d'audit idempotent des propositions, blocages, retours humains et enrichissements IA.

Les fonctions `SECURITY DEFINER` sont le seul chemin de mutation exposé aux utilisateurs connectés. Les tables n'accordent aucun DML direct à `authenticated` ou `anon`. Les lectures passent par RLS et les fonctions d'accès dossier déjà utilisées dans NOVACAB. Les clés service-role restent côté Edge Function.

### Enrichissement IA

`autoSaisieModel.js` définit l'interface fournisseur, l'entrée minimisée et la validation de sortie. L'adaptateur OpenAI-compatible peut être remplacé sans toucher au moteur de décision. Le modèle reçoit des libellés, commentaires et une activité vérifiée; il ne reçoit pas les codes de comptes, le plan comptable, le NAF seul, l'IBAN ou les pièces elles-mêmes. Sa sortie est limitée à une catégorie, un fournisseur candidat, des anomalies, une explication et une confiance consultative. Tout compte proposé par le fournisseur est éliminé.

La fonction `auto-saisie-intelligence` exige à la fois `AUTO_SAISIE_AI_ENABLED=true` et `AUTO_SAISIE_AI_EXTERNAL_PROCESSING_APPROVED=true`. Sans les deux, elle renvoie 503 avant tout appel externe. Une trace d'audit doit réussir avant que le résultat soit retourné. Aucun fournisseur ni secret n'est configuré dans le dépôt.

## Fonctionnalités opérationnelles / préparées

| Fonction | État |
|---|---|
| Moteur déterministe et simulation des lots 1–2 | Conservé; voir `extensions/auto-saisie` |
| Schéma, RLS et RPC de partage | Migration préparée, non appliquée |
| Panneau de supervision admin | Intégré; disponible après déploiement contrôlé de la migration |
| Enregistrement des corrections / audit | RPC prête; nécessite migration déployée |
| Promotion sectorielle/cabinet à quatre yeux | RPC prête; nécessite migration déployée |
| Fournisseur IA remplaçable | Adaptateur prêt, aucun appel en l'absence des deux drapeaux et secrets |
| Modification/validation comptable MyUnisoft | Hors périmètre, aucune écriture automatisée |

Le helper `submitAutoSaisieFeedback` expose le contrat client sécurisé, mais il n'est pas encore raccordé à un événement de confirmation MyUnisoft ou à un parcours de validation NOVACAB. Ainsi, aucun apprentissage partagé n'est actif dans le flux utilisateur aujourd'hui; il faut lier cet appel à une confirmation humaine authentifiée et non à une simple proposition. De même, la création de profils versionnés est disponible en RPC, mais leur alimentation initiale par les dossiers/plans comptables n'est pas automatisée.

## Déploiement préparé

1. Revoir la migration `apps/process/supabase/migrations/20270210_process_autosaisie_ai_learning.sql` avec le DBA et confirmer que les fonctions d'accès (`process_is_admin`, `pilotage_is_full_dossier_manager`, `pilotage_can_access_client_id`) ont les signatures et sémantiques attendues dans le projet cible.
2. Appliquer d'abord sur un projet Supabase de développement isolé et vérifier les politiques avec au minimum un administrateur, deux collaborateurs d'un même portefeuille et un collaborateur d'un autre portefeuille.
3. Vérifier les versions concurrentes, idempotences et autorisations avec des utilisateurs de test, puis faire une sauvegarde et une revue sécurité avant toute décision de production.
4. Production exige une autorisation explicite. Aucun déploiement ni migration n'a été exécuté dans le cadre de ce lot.

### Retour arrière

Le chemin sûr est de désactiver l'onglet et les fonctions, puis de faire un correctif en avant. Ne pas supprimer les tables contenant des événements. Une migration inverse destructive ne doit être préparée/exécutée qu'après export, conservation des journaux réglementaires et autorisation explicite. Les variables IA peuvent être désactivées immédiatement en repassant l'un des deux drapeaux à `false`.
