# Évolution 0.6.86 — Administration : rapports PDF

## Ce qui est ajouté
Dans chacun des quatre cadres (EBICS, lettres de mission, facturation électronique, lettres exceptionnelles), un menu **« Exporter en PDF »** propose :
- **Rapport général du cabinet** : indicateurs, synthèse par chargé de mission (CDM), liste des dossiers à traiter (avec la colonne CDM), liste des dossiers à jour.
- **Chef de mission : …** : même rapport limité aux dossiers d'un CDM (sans synthèse ni colonne CDM).
- **Un rapport par chef de mission (tous)** : un seul PDF, une page de départ par CDM.

## Contenu par cadre
| Cadre | À traiter | À jour |
|---|---|---|
| EBICS | dossiers non équipés : banques et statut, motif d'absence (« Non renseigné » en rouge) | dossiers équipés |
| Lettres de mission | lettre non complète ou non suivie : envoyée / signée client / signée expert, statut | lettres complètes |
| Facturation électronique | lettre non complète **ou** diagnostic, plateforme ou inscription manquants (PA « choix du client » reconnue) | lettre complète, diagnostic fait, plateforme inscrite |
| Lettres exceptionnelles | lettres en cours, une ligne par lettre et par objet | lettres complètes |

## Fonctionnement
- Le PDF passe par la fenêtre d'impression du navigateur (« Enregistrer au format PDF »), comme les autres exports de l'application ; format A4 paysage, en-têtes de tableau répétés. Autoriser les fenêtres surgissantes pour Novacab.
- Le nom proposé pour le fichier reprend le cadre, la portée et la date.
- Les rapports reflètent les dossiers **actifs** et l'état au moment de l'export (indépendamment des filtres affichés à l'écran).
- Aucune migration SQL ni nouvelle dépendance.

## Code
Ajouté : `src/administration/adminReports.js` (logique pure et rendu HTML). Modifié : `AdministrationHubPage.jsx` (composant `ReportExport`), `adminHub.js` (`summarizeExceptionalByCdm`). Tests : 327 réussis, 1 ignoré, 0 échec (10 nouveaux). Build Vite réussi.
