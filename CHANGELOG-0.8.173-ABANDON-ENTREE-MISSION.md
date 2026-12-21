# NOVACAB 360 — 0.8.173
## Abandon du module autonome « Entrée en mission »

- Décision produit : NOVACAB ne gère plus la création de prospects, les devis d'entrée en mission, les lettres de mission, ni les mandats SEPA de ce parcours.
- Le cabinet continue d'utiliser **Devizen** pour les devis et lettres de mission, et **Kanta** pour les contrôles LAB/LCB-FT.
- NOVACAB conserve le contrôle opérationnel du dossier client par cases à cocher, avec historique, commentaires et pièces jointes dans la checklist documentaire existante.
- Facturation NOVACAB : suppression de la lecture des prospects LDM ; les documents de facturation sont rattachés à des clients NOVACAB existants.
- Les lettres de mission historiques rattachées à des clients restent dans leur suivi existant.
- Aucun effacement de données métier historiques n'est effectué par cette version.

## Vérification
- Le code source a été adapté.
- La compilation n'a pas pu être validée dans cet environnement : l'installation des dépendances npm n'a pas abouti dans le délai disponible.
- La suppression définitive des objets Supabase dépendants reste à finaliser après retrait des fonctions SQL qui les référencent ; une archive protégée des données LDM a été créée au préalable.
