# Novacab Process — extraction clients et accès collaboratif au suivi des bilans

- Remplacement de l'export détaillé multi-rubriques par un classeur XLSX à deux onglets : `IDENTITÉ DES CLIENTS` et `CONTACTS & DIRIGEANTS`.
- L'identité comprend le nom, SIREN, SIRET, forme juridique, activité, code NAF/APE, date de création, adresse du siège et capital social.
- Le second onglet contient une ligne par dirigeant ou contact, avec les coordonnées et informations de mandat disponibles.
- Les listes sont triées alphabétiquement. Les champs non renseignés restent vides. Les associés et bénéficiaires effectifs ne sont pas exportés.
- Le suivi des bilans devient modifiable par tous les membres actifs du cabinet. La migration RLS conserve l'isolation par portefeuille et l'accès authentifié.

**Déploiement requis :** appliquer `supabase/migrations/20261126160000_pilotage_bilans_acces_collaboratif.sql` sur le projet Supabase utilisé par Novacab Process / Novacab Compta.
