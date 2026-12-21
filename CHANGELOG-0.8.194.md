# NOVACAB 360 — 0.8.194

## Suivi annuel fiscalité — annulation d'une validation TVA

- Ajout de l'action « Annuler la validation » lorsqu'une période TVA est au statut « Validé ».
- Confirmation explicite avant annulation afin d'éviter une manipulation accidentelle.
- L'annulation remet la période à « À préparer », efface son statut de workflow et sa date de transmission, sans supprimer la déclaration.
- L'événement reste historisé par le mécanisme d'audit existant de `tax_declarations`.
- Aucun changement de schéma Supabase requis.
