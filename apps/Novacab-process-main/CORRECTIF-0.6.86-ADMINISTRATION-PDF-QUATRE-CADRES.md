# Correctif 0.6.86 — Harmonisation des tableaux PDF Administration

Les tableaux des dossiers à jour sont désormais distincts des tableaux des dossiers à traiter dans les quatre cadres : EBICS, lettres de mission – Comptabilité, facturation électronique et lettres exceptionnelles.

- **EBICS — dossiers équipés** : colonnes Client, CDM (dans le rapport cabinet), Banques et Statut. La colonne « Motif d’absence » est supprimée ; le statut est « Équipé ».
- **Lettres de mission — Comptabilité** : les lettres complètes affichent les trois validations et le statut « Complète ».
- **Facturation électronique** : les dossiers à jour affichent les validations de la lettre, le diagnostic, la plateforme agréée, l'inscription et le statut « À jour ».
- **Lettres exceptionnelles** : les lettres complètes affichent leur objet, les trois validations et le statut « Complète ».
- Les tableaux « À traiter » conservent leurs colonnes de suivi et leurs statuts opérationnels.

Les exports généraux et individuels par CDM utilisent les mêmes règles.

## Vérifications

- `node --test` : 328 tests, 327 réussis, 0 échec, 1 test ignoré.
- `npm run build` non exécuté : dépendances du projet absentes dans l'environnement de vérification (`vite: not found`). Le rendu PDF réel reste à contrôler dans l'application.
