# NOVACAB 360 — Suivi AGO / Suivi Avis — Lot 2

## Suivi Avis : détail opérationnel

- Correction de l'état `importMeta`, utilisé pour restituer la provenance et les compteurs du dernier import.
- Restauration du dernier import du portefeuille depuis les tables centrales `novacab_tax_notice_imports` et `novacab_tax_notice_records`.
- Ouverture d'un panneau de détail par dossier : avis, référence, montant et état de paiement.
- Création d'actions de suivi via `pilotage_upsert_tax_notice_work_item`.
- Mise à jour des statuts `À traiter`, `En cours`, `En attente`, `Terminée`.
- Ajout et consultation des commentaires via `pilotage_add_tax_notice_work_comment`.
- Ajout de pièces PDF CFE (15 Mo maximum), métadonnées rattachées à l'import et au dossier, stockage dans le bucket privé `novacab-tax-notice-pdfs`, ouverture via URL signée de courte durée.
- Les actions sont disponibles uniquement pour les dossiers rapprochés avec un client NOVACAB ; aucune action n'est créée sur un rapprochement ambigu ou absent.

## Sécurité Supabase

- Les politiques RLS de lecture des imports, enregistrements, actions, commentaires et documents vérifient désormais `private.novacab_has_software_access('suivi-avis')` en plus du contrôle existant portefeuille/dossier.
- Les politiques du bucket privé PDF vérifient également l'habilitation Suivi Avis et l'accès au dossier associé aux métadonnées.
- Les RPC d'import, d'affectation/commentaire et de suppression d'import sont des enveloppes `SECURITY DEFINER` avec contrôle de l'habilitation logicielle ; les fonctions internes historiques ne sont plus exécutables par `anon`, `public` ou `authenticated`.
- Le suivi AGO conserve le contrôle de l'habilitation `suivi-ago` sur les opérations de lecture et d'écriture de `pilotage_ago_records`.

## Vérifications réalisées

- 5 tests dédiés Suivi Avis passent (import, détails, actions, commentaires, pièces PDF, responsivité et présence des protections RLS/Storage).
- Les deux points d'entrée JSX ont été analysés par le compilateur TypeScript sans diagnostic de syntaxe.
- Les tests Process et Compta ont été exécutés ; les tests core, portail, UI et Auto-Saisie avaient également été exécutés avec succès pendant ce lot.
- Le build Vite unifié n'a pas pu être produit : aucune dépendance n'était présente dans l'archive et `npm install` a expiré dans cet environnement. Aucun déploiement n'est revendiqué.

## Limites restantes

- L'affectation à un collaborateur n'est pas encore proposée dans le panneau Suivi Avis ; l'interface permet de créer et faire évoluer les actions sans ouvrir l'annuaire complet des collaborateurs.
- La recette de bout en bout avec session réelle Edge, import fiscal réel et dépôt/ouverture d'un PDF doit encore être réalisée.
- L'interface AGO réutilise toujours le composant métier AgeAgoPage partagé avec Process ; son point d'entrée est indépendant, mais l'extraction physique du composant dans un package dédié reste à faire.

## Bilan de recette automatique de la version 0.8.54

Dernière exécution de `npm run test:all` :
- Core : 88/88
- Process : 755 réussis, 1 ignoré (756)
- Compta : 531/531
- Portail : 16/16
- UI : 2/2
- Auto-Saisie : 44/44
- Suivi Avis : 5/5
- Suivi AGO : 1/1

Total : 1 442 tests réussis, 1 ignoré, 0 échec. La vérification de syntaxe JSX des deux applications Suivi a également été réalisée sans diagnostic.
