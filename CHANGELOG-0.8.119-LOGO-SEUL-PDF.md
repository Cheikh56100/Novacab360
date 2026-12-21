# NOVACAB Facturation 0.8.119 — Logo seul sur les PDF

- Ajout dans **Identité de l’entreprise** d’une option « Afficher uniquement le logo dans le bloc émetteur ».
- Lorsque l’option est activée, le PDF masque le nom et l’adresse du bloc émetteur et conserve le logo. Les mentions légales et coordonnées du pied de page restent inchangées.
- Suppression du texte de remplacement « Votre entreprise » : aucun nom fictif n’est imprimé si la raison sociale et le nom commercial sont vides.
- Le choix est enregistré dans `pilotage_company_identity.logo_only` et est conservé dans les instantanés des documents.
- Migration Supabase appliquée : `20261218221133_novacab_facturation_logo_only_identity`.
