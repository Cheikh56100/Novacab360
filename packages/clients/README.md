# @novacab/clients

Services et règles métier partagés relatifs au référentiel client.

## Référentiel partagé NOVACAB 360

- Normalisation et résolution des codes NAF ;
- règles de facturation et taux de TVA ;
- calcul du budget initial ;
- calcul de l'indice de santé client ;
- facteurs et synthèse des risques clients ;
- export Excel du portefeuille ;
- génération des documents de connaissance client (DOCX, XLSX, PDF) ;
- référentiel canonique : identité juridique, activité NAF, contacts, dirigeants, bénéficiaires effectifs et affectations ;
- normalisation commune des statuts actif, inactif, transféré, archivé et corbeille ;
- dépôt de lecture/écriture sécurisé pour les profils client et accès centralisé à l’historique des affectations.

Les composants React de fiche client restent dans les applications. Les règles de domaine et les accès au référentiel sont centralisés dans `clientReference.js`, `clientReferenceRepository.js` et `clientStatus.js`. Les changements d’affectation continuent de passer par les RPC de transition et de validation côté serveur : le dépôt partagé ne contourne pas ce circuit.
