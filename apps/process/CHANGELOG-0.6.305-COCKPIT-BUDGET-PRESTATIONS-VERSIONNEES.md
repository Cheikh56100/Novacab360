# Novacab Process 0.6.305 — intégration du cockpit budgétaire versionné

- Le cockpit budgétaire charge désormais les agrégats annuels des prestations versionnées par portefeuille et par exercice.
- Dès qu’un dossier possède des prestations versionnées pour un exercice, ces montants deviennent la source de vérité du cockpit pour cet exercice : les anciens montants importés ne sont pas additionnés, afin d’éviter les doublons.
- Les montants annuels sont ventilés par comptabilité, BOX, paie, bilan et AG/AGO. Bilan et AG/AGO restent séparés.
- La paie annualisée respecte le nombre mensuel de bulletins multiplié par le prix unitaire HT puis proratisé selon les dates d’effet.
- Les exports Excel/PDF incluent les cinq prestations versionnées séparément.
- L’appel SQL précise explicitement le portefeuille afin d’éviter de sélectionner arbitrairement le premier portefeuille actif de l’utilisateur.

Version candidate de recette uniquement. Aucun SQL n’a été exécuté et aucun déploiement n’a été effectué.
