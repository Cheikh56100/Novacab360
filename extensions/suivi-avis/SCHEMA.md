# Format d'export : `suivi-avis/1`

Produit par `ACX.build()` (`lib/export.js`) : bouton « Exporter en JSON » ou envoi automatique (POST) vers l'adresse locale configurée.
Les champs vides sont omis. Les montants sont des nombres en euros ; les dates sont au format `JJ/MM/AAAA` comme sur impots.gouv.

```jsonc
{
  "schema": "suivi-avis/1",
  "generePar": "Suivi Avis 1.0.0",
  "genereLe": "2026-12-10T10:58:59.479Z",
  "annee": "2026",                       // année de campagne = année civile en cours
  "totaux": { "dossiers": 120, "avis": 210, "actionsOuvertes": 37, "creancesSoldeTotal": 15230.5 },
  "calendrier": [ { "date": "15/12/2026", "titre": "Échéance du solde de CFE", "jours": 5 } ],
  "dossiers": [
    {
      "siren": "123456789",               // clé d'identification du dossier
      "nom": "SARL TEST",
      "code": "C001", "collaborateur": "J", "email": "…",   // issus du fichier des dossiers importé dans Suivi Avis (facultatif)
      "comptes": ["Cabinet"],            // comptes impots.gouv où le dossier a été lu
      "avis": [ {
        "id": "…", "taxe": "TF | CFE", "annee": "2026", "acompte": false,
        "commune": "…", "nic": "…", "reference": "…", "role": "…",
        "dateLimite": "15/10/2026", "montant": 1500, "montantAPayer": 1500,
        "prelevement": "OUI | MENSUEL | NON",
        "etatPaiement": "paye | impaye | inconnu",   // absent : échéance à venir ou prélèvement
        "paiement": "texte lisible", "echeanceDepassee": true,
        "montantN1": 1000,
        "variation": { "delta": 500, "pct": 50, "hausse": true, "baisse": false, "verdict": "…", "verdictType": "ok | info | warn" },
        "cfe": { "baseMinimum": false, "anomalies": ["…"] },
        "pdf": true
      } ],
      "creances": [ { "impot": "CFE", "annee": "2025", "commune": "…", "nature": "…", "dateLimite": "…", "montantDu": 1000, "solde": 1000 } ],
      "amr": [ { "numero": "…", "siret": "…", "montant": 50 } ],     // avis de mise en recouvrement à payer
      "actions": [ { "id": "det:123456789", "categorie": "dette | paiement | prevenir | bases | tropaye | ecartvl | hausse | prelevement | verif",
                     "libelle": "…", "lieu": "…", "montant": 1050, "echeance": "…", "urgence": 9 } ],  // urgence : plus élevé = plus urgent
      "locauxVl": [ { "invariant": "…", "adresse": "…", "ville": "…", "statut": "TROP | PISTE | …", "enjeu": 800, "phrase": "…" } ]
    }
  ]
}
```

## Réception
- Méthode `POST`, `Content-Type: application/json`, en-tête `Authorization: Bearer <jeton>` si un jeton est saisi.
- Réponse attendue : code 2xx. Tout autre code est affiché comme échec dans les réglages.
- Seules les adresses `http(s)://localhost` et `http(s)://127.0.0.1` sont acceptées par l'extension.
- Un envoi = l'état complet de la campagne (pas un différentiel) : l'application réceptrice remplace ou fusionne par `siren`.
- Exemple minimal : `examples/recepteur.js`.

## Limite
Les clés `siren` sont les SIREN des dossiers lus sur impots.gouv. Faire la correspondance avec vos codes dossier côté application (le champ `code` n'est rempli que si le fichier des dossiers a été importé dans Suivi Avis).

## Pièces jointes PDF CFE (extension NOVACAB)

L'export manuel JSON ajoute, lorsque les fichiers sont présents dans le stockage local de l'extension, un tableau racine `documents`. Il ne contient que les PDF des avis identifiés comme CFE. Chaque entrée comporte `siren`, `avisId`, `taxe: CFE`, `annee`, `fileName`, `mimeType` et `base64`. Les autres avis et les créances des autres impôts restent dans les données métier sans pièce jointe. Les fichiers sont importés dans le bucket privé NOVACAB après rapprochement non ambigu avec un dossier.


Depuis la version 1.0.2, l'export recherche les pièces directement dans le magasin IndexedDB `pdfs`, sans dépendre uniquement du marqueur `hasPdf`, et joint aussi les anciens avis CFE disposant d'un fichier local. Le résumé `documentsMeta` expose `eligibleCfe`, `included`, `missingLocalPdf` et `skippedTooLarge`.
