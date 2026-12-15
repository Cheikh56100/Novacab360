# Novacab Compta 0.6.61

- Ajout d’un champ dédié « Logiciel comptable du dossier » dans l’onglet Logiciel comptable de la fiche client. Enregistrement dans `clients.data.logiciel`, sans migration SQL.
- Ajout d’une recherche dédiée dans la matrice TVA : dénomination, SIREN, SIRET et logiciel comptable.
- Les autres rubriques fiscales (IS, IR, CFE, CVAE et autres taxes) conservent leur barre de recherche de la liste des obligations.
- Refonte du bouton de thème : bouton icône compact, accessible au clavier et avec libellé accessible.
