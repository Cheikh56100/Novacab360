# Novacab Process 0.6.279 — intégrité des validations de temps

- La validation et son horodatage sont désormais attribués par PostgreSQL à partir de `auth.uid()` et de `now()`.
- Le navigateur ne transmet plus l'identité du valideur ni la date de validation.
- Les saisies validées sont verrouillées ; le portefeuille, le dossier, le collaborateur et l'auteur ne peuvent pas être réaffectés après création.
- Le rejet d'une saisie transmise exige un motif et un rôle de direction habilité.
- Migration Supabase ajoutée : `20270127_process_client_time_validation_integrity.sql`.
