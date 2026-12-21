# Rapport de livraison — NOVACAB Facturation 0.8.118

## Évolutions

### Devis
- Le PDF du devis utilise désormais le même gabarit A4 que le PDF de facture : même structure d'en-tête, identité et logo, bloc destinataire, métadonnées, tableau des prestations, ventilation TVA, totaux, mentions et pied de page.
- Les libellés propres au devis sont adaptés : titre « DEVIS », intro et date de validité.

### Mention d'escompte
- La phrase « Pas d'escompte pour paiement anticipé, passée la date d'échéance. » n'est plus codée en dur.
- Elle est modifiable dans Paramètres et sur chaque devis/facture.
- La valeur est enregistrée avec le document afin de préserver son contenu historique.

### Avoirs
- Action « Créer un avoir » depuis une facture émise.
- Reprise du client, de l'identité de l'émetteur, des lignes et des taux de TVA de la facture source.
- Lignes modifiables avant émission ; référence à la facture d'origine conservée dans les métadonnées.
- Numérotation indépendante configurable (préfixe AV- et compteur dédié).
- Les avoirs émis portent le statut `credited` et ne sont pas présentés comme des factures ouvertes.
- Le suivi des encaissements déduit les avoirs explicitement rattachés au montant restant dû de la facture source.
- Les montants négatifs issus des avoirs MyUnisoft sont normalisés pour l'édition et le rendu PDF.

## Base Supabase

Migrations appliquées au projet `Pilotage Cabinet comptable` :
- `20261218220059_novacab_facturation_devis_avoirs_escompte`
- `20261218220205_novacab_facturation_credit_note_numbering_fix`

Colonnes `discount_note`, `credit_note_prefix` et `next_credit_note_number` vérifiées. Fonction de numérotation commerciale vérifiée après remplacement.

## Vérifications

- Tests facturation et packages billing : 23 réussis, 0 échec.
- Analyse syntaxique TSX de `BillingPage.jsx`, `CollectionsPage.jsx` et `MyUnisoftExcelImportPanel.jsx` : valide.
- Compilation Vite : non exécutée, car les dépendances ne sont pas présentes dans cet environnement et l'installation npm a échoué sur des erreurs réseau `EAI_AGAIN` vers le registre npm (`vite: not found`).
- Aucun document de production n'a été créé ou modifié pendant les vérifications.
