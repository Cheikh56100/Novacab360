# LCB-FT — Phase 2 : questionnaire de connaissance client

## Ce qui est livré
Un questionnaire **personnalisable, enregistrable à tout moment, validable, révisable et historisé**, accessible depuis le dossier LCB-FT d'un client
(carte « Questionnaire LCB-FT » du parcours de conformité).

| Besoin | Réalisation |
|---|---|
| Questionnaire de base | 6 questions fournies, réponses **Oui / Non / N/A** + commentaire facultatif par question + commentaire général. |
| Personnalisable (cabinet) | Onglet « Modèle du cabinet » : ajouter, reformuler, réordonner, désactiver des questions, rendre le commentaire obligatoire selon la réponse (Oui / Non / N/A). Chaque publication crée une **nouvelle version** du modèle avec une note obligatoire. Une question publiée ne se supprime pas, elle se désactive. |
| Personnalisable (dossier) | Ajout de questions propres à un client (jusqu'à 30). Elles suivent le client dans ses révisions et n'affectent pas le modèle du cabinet. |
| Enregistrable à tout moment | Bouton « Enregistrer » sur un brouillon incomplet. Indicateur « Modifications non enregistrées », alerte avant de quitter la page, de changer de client, de module ou de version. Verrou optimiste : si quelqu'un d'autre a enregistré entre-temps, rien n'est écrasé. |
| Validable | Brouillon → **Soumis** → **Validé** (ou **Refusé** avec motif obligatoire, retour en brouillon ; ou **retiré** par son auteur). La soumission exige que toutes les questions soient traitées. Validation réservée aux rôles valideurs (`ldm_settings.approver_roles`) avec règle des **quatre yeux** (le valideur ne peut être ni l'auteur ni le soumetteur, sauf `allow_self_approval`). |
| Révisable | Un questionnaire validé est **figé**. « Réviser » (motif obligatoire) ouvre une version n+1 : les réponses sont reprises mais **chacune doit être reconfirmée** (bouton « Tout confirmer en l'état »). À la validation, l'ancienne version passe en « Remplacé » et reste consultable. La révision repart du modèle du cabinet en vigueur. |
| Historisé | Journal en ajout seul : création, chaque enregistrement (détail question par question : ancienne → nouvelle réponse, commentaire ajouté/modifié), soumission, refus avec motif, validation, remplacement. Auteur et date de chaque événement. |

## Décisions de conception à connaître
- **Commentaire facultatif par défaut**, comme demandé ; le cabinet peut le rendre obligatoire question par question dans le modèle.
- **Photographie du modèle** : un questionnaire conserve les questions telles qu'elles étaient à son ouverture. Modifier le modèle ne réécrit jamais l'histoire d'un dossier.
- **Toute écriture passe par des fonctions SQL** (`lcbft_q_create`, `lcbft_q_save`, `lcbft_q_transition`, `lcbft_template_publish`). Les tables ne sont ouvertes qu'en lecture : le navigateur ne peut ni modifier un questionnaire validé, ni toucher au journal, ni supprimer quoi que ce soit (y compris le propriétaire des tables : triggers).
- **Aucune cotation** : le questionnaire documente, il ne calcule ni risque ni vigilance. Les réponses « Oui » ne déclenchent rien automatiquement. C'est l'objet de la phase suivante.
- Les rôles valideurs et la règle des quatre yeux sont **ceux des lettres de mission** (`ldm_settings`) : un seul réglage pour le cabinet.

## Déploiement (dans cet ordre)
1. Sauvegarder le projet Supabase.
2. Pré-requis : migrations LDM (`20261105` à `20261110`) et `20261111_pilotage_lcbft_core.sql` appliquées.
3. Exécuter `20261112_pilotage_lcbft_core_fix_audit.sql` — **correctif de la phase 1** (voir ci-dessous).
4. Exécuter `20261112_pilotage_lcbft_questionnaire.sql`.
5. Déployer le frontend (`npm ci && npm run build`).
6. Recette avec trois comptes : un collaborateur, un associé du même cabinet, un associé d'un autre cabinet (voir « Recette manuelle »).

## Correctif de la phase 1 (important)
Le trigger d'audit de `lcbft_cases` s'exécutait en `BEFORE INSERT` et écrivait un événement référençant `new.id` par clé étrangère, avant que la ligne existe :
**l'ouverture d'un dossier LCB-FT échouait systématiquement**. Détecté en rejouant les migrations sur un Postgres de test. Le correctif sépare la création (`AFTER INSERT`)
de la mise à jour (`BEFORE UPDATE`). Il est idempotent et sans effet sur les données existantes.

## Tests réalisés
- `npm test` : 38 tests (23 existants + 15 nouveaux sur la logique du questionnaire : progression, contrôles de soumission, commentaires obligatoires, reconfirmation, quatre yeux, règles du modèle, libellés du journal).
- `npm run build` : compilation Vite réussie.
- `supabase/tests/` : 51 assertions SQL rejouées sur un Postgres 16 local avec les vraies migrations (`PGUSER=postgres supabase/tests/run-local.sh`) : isolation entre cabinets, écriture impossible en direct, verrou après soumission, quatre yeux, remplacement de version, évolution du modèle, journal immuable.
- Parcours d'interface simulé (jsdom, faux backend) : démarrer, enregistrer partiellement, soumettre, valider par un autre compte, réviser, consulter l'historique, modèle en lecture seule pour un collaborateur.

**Non testé** : le rendu visuel dans un vrai navigateur et le comportement sur votre projet Supabase réel (les policies et la forme réelle de `public.team` — rôles, `nom` — ne sont connues que par hypothèse, comme pour les lettres de mission).

## Recette manuelle (à faire dans Supabase réel)
1. Collaborateur : ouvrir un dossier, démarrer le questionnaire, répondre à 2 questions, enregistrer, recharger la page : les réponses sont là.
2. Collaborateur : soumettre avec des questions vides → refus listant les points ; compléter, soumettre.
3. Collaborateur : tenter de valider → impossible. Associé (autre compte) : refuser sans motif → impossible ; refuser avec motif ; le collaborateur voit le brouillon rouvert.
4. Resoumettre puis valider avec l'associé. Vérifier l'onglet « Versions et historique ».
5. Valider « Réviser » avec motif : réponses à reconfirmer, ancienne version « Remplacé » après validation de la nouvelle.
6. Associé : ajouter une question au modèle (note obligatoire) ; vérifier qu'elle n'apparaît que dans les nouveaux questionnaires / révisions.
7. Associé d'un autre cabinet : aucun dossier, aucun questionnaire, aucun événement visibles.

## Limites connues / suite
- Pas encore d'export PDF du questionnaire validé (utile pour le dossier de contrôle) ; l'impression navigateur masque les commandes.
- Pas de notification au valideur lors d'une soumission (à raccorder au système de notifications des lettres de mission).
- Le niveau de risque et la vigilance du dossier ne sont pas encore alimentés : prochaine étape, l'évaluation des risques, qui consommera le dernier questionnaire **validé**.
- La carte « Historique du dossier » reste à construire : seul l'historique du questionnaire est visible dans l'interface.

### Sauvegarde du brouillon (autosauvegarde)

Le panneau questionnaire déclenche désormais une sauvegarde automatique après 900 ms sans saisie. Les écritures sont sérialisées et continuent d'utiliser le verrou optimiste `row_version` de `lcbft_q_save`. Le formulaire n'est pas réinitialisé à l'incrémentation de `row_version`, afin de préserver les frappes intervenues pendant une requête.

États présentés à l'utilisateur : enregistrement programmé, enregistrement en cours, enregistré, hors connexion, erreur et conflit. Le bouton « Enregistrer maintenant » reste disponible. La soumission est bloquée tant que le brouillon n'est pas confirmé enregistré. Au retour du réseau, une tentative de synchronisation est déclenchée. En cas de conflit, les écritures automatiques sont suspendues et l'utilisateur doit explicitement recharger la version serveur (ce qui abandonne ses modifications locales) avant de reprendre.

**Limite de sécurité assumée :** aucune copie des réponses LCB-FT n'est écrite en clair dans `localStorage` ou `sessionStorage`. En cas de coupure, les modifications restent uniquement dans l'onglet ouvert jusqu'au retour du réseau ; l'utilisateur est averti de ne pas fermer l'onglet. Une reprise hors connexion après fermeture du navigateur nécessitera une conception dédiée de stockage local chiffré et de gestion des clés.

