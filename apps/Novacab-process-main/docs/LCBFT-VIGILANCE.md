# Vigilance LCB-FT — version 0.6.11

## Périmètre livré
- Analyse qualitative des facteurs client/structure, géographiques, activité/opérations et entrée en relation.
- Analyse dédiée PPE et géographie, avec zone de texte pour les sources, dates et conclusions.
- Décision professionnelle explicite : vigilance simplifiée, standard, renforcée ou à déterminer, avec motivation obligatoire.
- Mesures de vigilance, fréquence de suivi et date de prochaine revue.
- Historique append-only par dossier : chaque enregistrement crée une nouvelle version.
- Mise à jour du niveau `lcbft_cases.vigilance_level` à partir de la décision saisie.

## Migration
Appliquer `supabase/migrations/20261123_pilotage_lcbft_vigilance.sql` après les migrations LCB-FT précédentes, notamment celles créant `lcbft_cases`.

## Contrôles de recette
1. Ouvrir un dossier LCB-FT de test puis la rubrique « Vigilance LCB-FT ».
2. Vérifier que le dernier niveau de risque et les informations de connaissance client sont visibles lorsqu'ils existent.
3. Sélectionner un facteur et vérifier que son analyse devient obligatoire.
4. Enregistrer une décision motivée avec mesures et prochaine revue.
5. Vérifier le niveau sur le résumé du dossier et dans l'historique.
6. Modifier la décision et enregistrer une seconde version ; vérifier que la première reste consultable.
7. Tester un compte d'un autre portefeuille : aucune lecture ne doit être possible.

## Limites explicites
Le module ne consulte pas de listes PPE/sanctions externes, ne calcule pas de score, ne conclut pas à l'existence d'une PPE, ne détecte pas les opérations atypiques et ne déclenche pas de déclaration de soupçon. Les contrôles, sources, analyses et décisions restent à réaliser et valider par les personnes compétentes du cabinet. Les facteurs proposés sont une aide à l'analyse, pas une liste exhaustive des obligations applicables.
