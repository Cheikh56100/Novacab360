# Évolution 0.6.84 — Passerelle « Administration » (remplacement des tableaux Excel)

## Objectif
Un seul espace, **Administration** (Passerelles métiers), avec quatre cadres qui remplacent les fichiers Excel de suivi.

| Cadre | Remplace | Contenu |
|---|---|---|
| **EBICS** | SUIVIS EBICS AXE.xlsm | Dossiers équipés / non équipés, banques et statuts par dossier, motif d'absence, synthèse par CDM, accès à Gestion EBICS |
| **Lettres de mission** | SUIVIS LM AXE EXPERTS-KOF | Un dossier actif par ligne : envoyée · signée client · signée expert (cases datées), Reste, Attente cabinet, % envoyées / signées, synthèse par CDM |
| **Facturation électronique** | TABLEAU DE SUIVIS LM FE | Idem lettres + diagnostic, logiciel de facturation, plateforme agréée choisie / inscription, OPCO (nom, budget, compte ouvert), IDCC, effectif |
| **Lettres exceptionnelles** | (nouveau) | Une ligne par lettre et par objet, plusieurs lettres possibles par dossier |

Chaque cadre affiche en tête des indicateurs cliquables (filtres), puis une synthèse par chargé de mission (équivalent des tableaux croisés), puis la liste éditable.

## Règles
- Périmètre : dossiers Novacab **actifs**. CDM = chef de mission, à défaut directeur de mission, à défaut responsable du dossier.
- **Reste** = lettre non signée par le client. **Attente cabinet** = signée par le client, pas encore par l'expert (colonne « ATTENTE CABINET » des Excel).
- Cohérence des cases inchangée (on ne signe pas une lettre non envoyée, cf. 0.6.83). Lettres EBICS : règle de couverture inchangée (au moins une banque active et validée).
- Les lettres restent dans `pilotage_engagement_letters` : le suivi est donc identique dans l'onglet « Lettres de mission » des fiches clients et dans la passerelle « Lettres de mission ».

## Reprise des Excel
Bouton **Reprendre un tableau Excel** (cadres Lettres de mission et Facturation électronique) : import d'un CSV, rapprochement par SIRET puis par nom exact, aperçu (à créer / déjà suivies / introuvables) avant toute écriture. Les lettres déjà suivies ne sont jamais modifiées. Les CSV prêts à l'emploi sont dans `reprise-excel/`. Bouton **Suivre les N dossiers manquants** pour ajouter d'un coup les dossiers sans lettre.

## Sécurité
- Les colonnes **IDENTIFIANT OPCO** et **MDP OPCO** des Excel ne sont volontairement pas reprises : aucun mot de passe n'est stocké dans l'application.
- Même RLS par portefeuille que les lettres de mission.

## Migration à appliquer
`supabase/migrations/20261228_pilotage_administration_fe_followup.sql` (nouvelle table `pilotage_fe_followup`, additive), après `20261227`. Non rejouée sur une base Supabase : à tester d'abord sur un environnement de test.

## Code
Ajouté : `src/administration/` (`adminHub.js` logique pure, `administrationApi.js`, `AdministrationHubPage.jsx`, `administration.css`). Modifié : `main.jsx` (entrée « Administration »), version 0.6.84.
Tests : 312 réussis (14 nouveaux). Build Vite réussi.

## Non repris (volontairement)
Onglets d'analyse du portefeuille (code APE, niveaux de risque, activités), volumes d'écritures, liste des clients non dématérialisés, import des statuts bancaires du site EBICS (Approuvé / À signer / Rejeté / Révoqué), et le fichier « TABLEAU DES BILANS ».
