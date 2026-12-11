# @novacab/permissions

Emplacement cible du service partagé **permissions**.

État : squelette uniquement. Aucun code métier n'a été déplacé dans cette première livraison.

Avant extraction : définir le contrat public, identifier les dépendances Process/Compta, ajouter des tests de caractérisation, puis migrer sans changer le comportement.


La fonction `hasFullDossierAccess(member)` centralise la règle de profil autorisé à consulter l'intégralité du portefeuille. Les applications conservent leurs filtres d'affectation propres, mais ne redéfinissent plus la liste des rôles de direction et d'administration.
