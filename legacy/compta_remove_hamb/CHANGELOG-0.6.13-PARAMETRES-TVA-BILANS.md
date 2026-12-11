# Novacab Compta 0.6.13

- Ajout dans la fiche client des paramètres TVA : régime CA3/CA12/franchise en base, périodicité mensuelle/trimestrielle et jour limite.
- Ajout du régime comptable/fiscal du bilan et des dates d'ouverture et de clôture d'exercice.
- Synchronisation de ces paramètres avec `clients.data` pour que le tableau TVA les exploite.
- La matrice TVA tient compte de la périodicité trimestrielle et ne présente pas les dossiers en franchise en base comme des déclarants CA3/CA12.
