# Novacab — Phase 8 : intégration des interfaces Process / Compta

Date : 29 novembre 2026  
Versions candidates : Process 0.6.304 et Compta 0.6.126

## 1. Travaux réalisés

### Cycle de vie — délégations de transfert
- Ajout d’un écran de gestion des délégations nominatives dans l’onglet Transitions.
- Création avec collaborateur délégataire, dates de début et de fin et motif détaillé (5 caractères minimum).
- Consultation de l’historique et révocation d’une délégation.
- L’écran n’est présenté qu’aux profils administrateur / CDM directs. Le contrôle serveur reste la décision finale.

### Budget — prestations versionnées
- Ajout d’un panneau de gestion des prestations sur le détail de chaque dossier.
- Prestations séparées : comptabilité, BOX, paie, bilan, AG/AGO.
- Chaque modification ou désactivation exige une date d’effet ; l’ancienne version est conservée.
- Pour la paie, la quantité saisie est le nombre mensuel de bulletins et le prix est unitaire HT.
- Bilan et AG/AGO sont gérés indépendamment.
- Le panneau affiche un montant proratisé sur l’exercice 2026 selon les jours de validité de chaque version.

**Limite importante :** le tableau budgétaire historique et ses indicateurs ne sont pas encore basculés sur ces nouvelles prestations. Le panneau versionné permet leur gestion et la consultation de l’historique, mais ne remplace pas encore le modèle financier actuellement utilisé dans le cockpit. La reprise de l’ancien montant groupé Bilan/AG doit rester manuelle tant qu’une ventilation source fiable n’existe pas.

### Lettres de mission — SharePoint
- Ajout d’un panneau dans la fiche client pour lancer manuellement un scan SharePoint et consulter les fichiers détectés.
- Affichage du nom, des dates, du statut de détection et du lien SharePoint.
- Le retour du scanner est raccordé aux champs `files_seen` et `files_matched` réellement fournis par l’Edge Function.

**Limite importante :** la détection établit uniquement la présence du fichier. Elle ne prouve pas la signature du client et de l’expert. Le scanner exige toujours la configuration Microsoft Graph et ses secrets. La planification automatique n’est pas intégrée. L’API ou le webhook Devizen n’est toujours pas disponible dans les sources examinées.

## 2. Harmonisation

Les mêmes interfaces ont été intégrées dans les deux applications, sans remplacer les modules métier propres à Process ou Compta.

- Novacab Process : `0.6.304`
- Novacab Compta : `0.6.126`

Les fichiers de version du package et du lockfile ont été synchronisés. Les tests statiques de version ont été mis à jour.

## 3. Vérifications exécutées

| Vérification | Process 0.6.304 | Compta 0.6.126 |
|---|---:|---:|
| Tests Node complets | 703 | 269 |
| Réussis | 702 | 269 |
| Échecs | 0 | 0 |
| Ignorés | 1 | 0 |
| Vérification syntaxique JSX/JS par TypeScript | OK | OK |

Deux assertions statiques Process obsolètes ont été réalignées sur le code réel : la page Budget reçoit `displayWorkspace`, et le CDM n’est pas déduit de l’ancien champ `directeurMissionName`.

La vérification TypeScript réalisée avec `--noResolve` confirme le parsing des fichiers modifiés ; elle ne constitue pas un contrôle complet des types ou des imports.

## 4. Vérifications non réalisées / limites

- Le build Vite n’a pas été exécuté : les dépendances ne sont pas installées dans cet environnement (`vite` absent). Aucune installation npm n’a été lancée.
- Aucun test d’intégration sur une base Supabase de recette n’a été réalisé.
- Aucune migration SQL n’a été exécutée.
- Aucune Edge Function n’a été déployée.
- Aucun appel réel Microsoft Graph, Yousign ou Devizen n’a été effectué.
- Le scanner SharePoint reste manuel ; l’automatisation périodique est à intégrer.
- Le cockpit Budget reste basé sur le modèle historique ; l’intégration complète du calcul des prestations versionnées et la migration de l’historique Bilan/AG restent à faire.

## 5. Statut de livraison

Les archives jointes sont des **versions candidates de recette**. Elles ne sont pas des versions de production validées. Le ZIP final unique d’application ne doit être produit qu’après intégration complète du cockpit Budget, configuration Microsoft Graph, tests sur snapshot Supabase, rapprochement du schéma distant et validation explicite.

**Aucune donnée de production, migration SQL ou Edge Function n’a été modifiée ou déployée pendant cette phase.**
