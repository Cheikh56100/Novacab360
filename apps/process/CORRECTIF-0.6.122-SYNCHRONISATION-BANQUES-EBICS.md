# Correctif 0.6.122 — Synchronisation des banques EBICS sans statut actif

- Une banque nommée dans Novacab est synchronisée même si aucun statut « Active » n’a été renseigné.
- Une banque inactive reste présente dans le registre Process et n’est pas comptée comme équipée.
- Seule une suppression explicitement marquée (`lifecycle: supprimee` ou étape `supprime`) devient une banque retirée.
- Les métadonnées Novacab (comptes, procédures, dates et cycle de vie) restent conservées.
- Aucun changement de schéma SQL n’est requis.

Validation locale : `node --test` — 385 tests, 384 réussis, 1 ignoré, 0 échec.
Compilation Vite non exécutée : les dépendances npm ne sont pas présentes dans cet environnement.
