# NOVACAB Facturation 0.8.118 — Devis, avoirs et mentions personnalisables

- Les devis utilisent désormais le modèle A4 de facture NOVACAB, avec la même identité, les mêmes blocs, le même tableau de prestations, les mêmes totaux et le même pied de page. Le titre et les libellés propres au document sont adaptés en « DEVIS ».
- La mention relative à l'escompte est modifiable dans les paramètres de facturation et sur chaque document. Elle est enregistrée avec le document pour conserver l'historique.
- Création d'un avoir depuis une facture émise, avec reprise du client, de l'identité, des prestations et des taux de TVA. Les lignes restent modifiables avant émission.
- Les avoirs ont leur propre préfixe et compteur (AV- par défaut), une référence à la facture d'origine et le statut « credited » pour ne pas être comptés comme créances ouvertes dans les encaissements.
- Les avoirs MyUnisoft détectés à l'import sont également classés en « credited ».
