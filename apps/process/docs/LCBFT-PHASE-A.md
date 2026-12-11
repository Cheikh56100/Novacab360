# LCB-FT — Phase A : structure et cycle de vie du dossier

## Décisions validées
- Ouverture manuelle par le collaborateur.
- Tous les clients du portefeuille sont éligibles.
- Un seul dossier non clôturé par client et portefeuille.
- Aucun dossier n'est supprimé physiquement depuis l'application.
- Une actualisation après clôture réouvre le même dossier et conserve son historique.
- Une nouvelle relation ou un nouveau cycle crée un nouveau dossier lié au précédent.
- Clôture uniquement après validation, avec motif obligatoire.
- Réouverture et nouveau cycle avec motif obligatoire.

## Statuts
`to_open`, `in_progress`, `to_review`, `validated`, `update_required`, `closed`.

Transitions cibles :
- `in_progress` → `to_review` ; `to_review` → `in_progress` ou `validated`.
- `validated` → `update_required` ou `closed`.
- `update_required` → `in_progress`.
- `closed` → `in_progress` uniquement via la fonction de réouverture.
- Nouveau cycle : création d'un nouveau `in_progress` lié à un dossier précédent clôturé.

## Migration préparée
`supabase/migrations/20261113_pilotage_lcbft_case_lifecycle.sql`

Elle ajoute les métadonnées de clôture/réouverture et le lien `previous_case_id`, remplace l'unicité stricte historique par une unicité partielle (un dossier non clôturé maximum), et expose trois RPC :
- `lcbft_case_close(uuid, text)`
- `lcbft_case_reopen(uuid, text)`
- `lcbft_case_new_cycle(uuid, text)`

## Précautions avant déploiement
- Sauvegarder Supabase.
- Vérifier qu'il n'existe pas déjà plusieurs dossiers non clôturés par client/portefeuille avant création de l'index.
- Exécuter la migration en environnement de test en premier.
- Vérifier les transitions et le comportement concurrent (deux ouvertures simultanées).
- Adapter ensuite l'interface pour appeler exclusivement les RPC pour clôturer, réouvrir et créer un nouveau cycle.
- Cette migration ne met pas encore à jour le frontend. Ne pas la déployer en production avant la recette SQL et l'intégration UI.
