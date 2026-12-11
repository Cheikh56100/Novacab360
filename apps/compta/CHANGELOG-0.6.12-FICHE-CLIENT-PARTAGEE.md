# Novacab Compta 0.6.12 — fiche client partagée

- Reprise dans Novacab Compta du composant de fiche client de Novacab Process : Entreprise, Finances, Contacts & suivi et Fiche client.
- Ajout du seul onglet supplémentaire « Coffre fort » dans la fiche Compta, raccordé au coffre sécurisé existant.
- Les deux applications lisent et enregistrent le même profil `pilotage_client_profiles` pour le même `client_id` et `portefeuille_id`.
- Le lien SharePoint est enregistré dans `clients.data.sharepointUrl`, et réinjecté dans la fiche partagée ; les variantes historiques sont lues en compatibilité.
- Actualisation du profil lors des changements Supabase en temps réel et au retour sur l'onglet.
- Conservation de la page Clients Novacab, de son tableau (CLIENT, LOGICIEL COMPTABLE, CHEF DE MISSION, COLLABORATEUR, CLÔTURE DE L’EXERCICE, STATUT, SHAREPOINT) et de « Répartition de mes dossiers ».
- Identité commune : monogramme N avec « NOVACAB — TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐ ».
