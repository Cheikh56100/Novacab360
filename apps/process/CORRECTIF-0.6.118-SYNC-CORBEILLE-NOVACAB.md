# Novacab Process 0.6.118 — synchronisation de la corbeille Novacab

Le bridge lisait la table `public.clients` mais ne sélectionnait pas `data.corbeilleDossier`. Les dossiers déplacés dans la corbeille de Novacab restaient donc visibles dans Process après rechargement.

La version 0.6.118 sélectionne et mappe ce marqueur, exclut les dossiers à la corbeille de l'espace Process et ajoute un compteur de diagnostic « Dans la corbeille Novacab ». L'archivage administratif `archiveDossier` reste indépendant.

Aucune migration SQL n'est requise. Les tests du projet doivent être exécutés avec `npm test`.
