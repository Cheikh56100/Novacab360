# Novacab 0.6.126 — intégration des interfaces de gestion

- Ajout de l’écran de gestion des délégations nominatives de transfert dans le Cycle de vie des dossiers (création, période, motif, révocation).
- Ajout de l’écran de gestion des prestations budgétaires versionnées par dossier : comptabilité, BOX, paie, bilan et AG/AGO indépendants, date d’effet obligatoire et historique des tarifs.
- La paie est saisie par nombre mensuel de bulletins et prix unitaire HT ; l’interface affiche le prorata 2026 des périodes de validité.
- Ajout d’une analyse SharePoint manuelle depuis la fiche client, avec liste des lettres détectées et lien vers le document. La détection ne vaut pas preuve de signature.
- Les mêmes interfaces sont intégrées dans Process et Compta.

Cette version reste candidate de recette. Les écrans ne sont pas connectés à une base de recette dans cet environnement. Le tableau budgétaire historique n’est pas encore remplacé par le modèle versionné ; Devizen et la planification automatique SharePoint restent à finaliser. Aucune migration SQL ou fonction Edge n’a été appliquée/déployée.
