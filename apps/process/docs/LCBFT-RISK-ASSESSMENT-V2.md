# LCB-FT — Évaluation des risques v2 (étapes 1 à 3)

## Corrections
- **Radar supprimé** : les coordonnées de 3 axes sur 4 étaient inversées (un risque « élevé » se rapprochait du centre) et les axes n'avaient pas la même échelle. Remplacé par un profil à jauges (texte + icône + couleur) et des cartes d'axes.
- **Facteurs personnalisés** : ils étaient enregistrés mais perdus à la réouverture (`load()` ne rechargeait que la trame par défaut). `mergeFactors()` les conserve avec leur axe.
- **Axe « non évalué »** : tous les axes démarraient à « Faible » (interface et défaut SQL). Un axe jamais examiné vaut désormais `null`, s'affiche « Non évalué » et bloque l'enregistrement.

## Visualisation
- Bandeau de synthèse : risque global, vigilance, profil par axe (lien vers chaque carte), avancement, dernière évaluation.
- Quatre cartes d'axes (niveau en choix exclusif, facteurs, ajout d'un facteur propre au cabinet).
- Décision regroupée en bas : niveau global, vigilance, avertissements de cohérence, motivation, observations.
- Historique en frise : tendance par rapport à la version précédente, niveau par axe, facteurs retenus (dépliable), auteur (« Vous » / « Un autre membre »).
- Textes ≥ 12 px, focus clavier visible, niveau jamais signalé par la couleur seule.

## Contenu
- **Trame de 16 facteurs** (au lieu de 8), chacun rattaché à un axe et accompagné d'une aide : PPE, pays à risque ou sous sanctions, structure opaque, secteur sensible, espèces, origine des fonds, ancienneté…
- **Impact par facteur** : aggravant / neutre / atténuant, obligatoire pour tout facteur retenu.
- **Suggestion de niveau d'axe** (indicative, bouton « Appliquer ») : aggravants − atténuants → 0 ou moins = faible, 1 = modéré, 2 et plus = élevé. Jamais appliquée automatiquement.
- **Indicateurs à examiner** : constats tirés de l'API Recherche d'entreprises (société cessée, siège à l'étranger, NAF sensible, création < 12 mois, aucun dirigeant publié) et des réponses « Oui » du questionnaire validé. « Retenir comme facteur » coche le facteur et verse le constat dans le commentaire ; l'impact et les niveaux restent au professionnel.
- **Cohérence** : avertissements (global < axe le plus élevé, risque élevé + vigilance standard, risque modéré + vigilance simplifiée) ; blocage de « risque élevé + vigilance simplifiée ».

## Migration `20261121_pilotage_lcbft_risk_axes_hardening.sql`
Supprime le défaut `axis_levels`, impose les quatre axes avec des niveaux valides et interdit risque élevé + vigilance simplifiée. Contraintes `NOT VALID` : l'historique existant n'est pas touché. **Non rejouée sur un Postgres local** (pas de `psql` dans l'environnement de développement) : à valider sur une base isolée avant production.
L'ancien frontend envoyait déjà les quatre axes : migration et déploiement peuvent se faire dans n'importe quel ordre (la règle « risque élevé + vigilance simplifiée » s'appliquerait aussi à l'ancien écran).

## Compatibilité
Les évaluations antérieures se rouvrent : l'axe enregistré prime sur la trame ; les facteurs sans `impact` doivent être requalifiés avant le prochain enregistrement. Les niveaux d'axes anciens (qui valaient « Faible » par défaut) sont repris tels quels : à relire.

## Limites
- Validation visuelle dans un vrai navigateur non faite (composant exercé sous jsdom avec un faux backend).
- Les secteurs NAF « sensibles » (`SENSITIVE_NAF`), l'association question → facteur et les formulations de la trame sont des choix de départ à valider avec votre référentiel professionnel.
- Étapes 4 et 5 non traitées : mesures de vigilance structurées, date de revue, instantané SIREN en base, validation par un associé, export PDF.
