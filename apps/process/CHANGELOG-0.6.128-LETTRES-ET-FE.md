# Novacab Process 0.6.128 — Organisation des lettres et suivi FE

- Rapports Lettres de mission : ventilation des lettres à traiter en sous-catégories (non suivies, à envoyer, envoi à vérifier, signatures attendues, attente client, attente expert).
- Rapports Facturation électronique : ajout d'une section dédiée aux dispositifs FE à compléter lorsque la lettre est complète.
- Export Excel des lettres : séparation des lettres Comptabilité, Facturation électronique, Lettres exceptionnelles et Autres lettres dans des onglets distincts ; maintien des synthèses et du graphique par CDM.
- Suivi FE par client : ajout de l'indicateur RESTE dans le tableau ; clarification des intitulés correspondant au classeur métier pour le logiciel complémentaire, la PA choisie, l'annuaire PA, Quadra/MyUnisoft et le compte OPCO.
- Identifiants et mots de passe OPCO : demeurent non stockés et non exportés en clair. Les colonnes du modèle FE restent disponibles dans l'export FE avec des valeurs vides pour ces données sensibles.

## Contrôles
- 400 tests réussis, 1 test ignoré, aucun échec.
- Le classeur d'export a été généré puis vérifié : archive ZIP valide et 7 onglets XLSX lisibles.
- Compilation Vite non exécutée : le répertoire `node_modules` fourni est incomplet (binaire `vite` absent) et la tentative d'installation des dépendances a expiré.
