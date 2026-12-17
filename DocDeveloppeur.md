# LaBonneEnchere : documentation développeur

Plateforme de vente aux enchères entre particuliers : examen de Domain-Driven Design (Ynov Campus Montpellier).
Le dossier de conceptualisation (glossaire, modèle, invariants, cycle de vie, justifications) est dans le [README](README.md) ;
les diagrammes sont aussi disponibles en version modifiable ([`Diagramme concepts.pptx`](Diagramme%20concepts.pptx),
[`Cycle de vie vente.pptx`](Cycle%20de%20vie%20vente.pptx)).

## Stack

- **Backend** : Node.js (≥ 22) + Express 5, modules ES
- **Base de données** : PostgreSQL 17 (Docker Compose)
- **Tests** : `node:test` (tests unitaires du modèle, sans base)
- **Tests manuels d'API** : collection Postman dans [`postman/`](postman/)

## Démarrage

Prérequis : Node.js et Docker Desktop lancé.

```powershell
npm install
copy .env.example .env   # si .env n'existe pas
npm run db:up            # lance Postgres, crée le schéma et les données de démo au 1er démarrage
npm run dev              # API sur http://localhost:3001 (rechargement auto)
```

| Script             | Rôle                                                         |
| ------------------ | ------------------------------------------------------------ |
| `npm run dev`      | API avec rechargement automatique                            |
| `npm start`        | API sans rechargement                                        |
| `npm run db:up`    | Démarre le conteneur Postgres                                |
| `npm run db:down`  | Arrête le conteneur (données conservées)                     |
| `npm run db:reset` | Supprime le volume et rejoue `db/init/*.sql` (⚠ efface tout) |
| `npm run db:logs`  | Logs Postgres                                                |
| `npm test`         | Tests (`node --test`, sans base)                             |

La base écoute sur le port **5433** (et l'API sur **3001**) pour ne pas entrer en conflit avec LeBonMedoc.
Connexion directe : `docker exec -it encheres-db psql -U encheres`.

## Endpoints

| Méthode | Route         | Description                 |
| ------- | ------------- | --------------------------- |
| GET     | `/api/health` | État de l'API et de la base |

Les montants sont exprimés en **centimes** (ex. `1500` = 15,00 €).

### Codes d'erreur

Une opération interdite dans l'état courant de la vente (`ErreurTransitionInterdite`) renvoie `409`.
Une opération réservée à un autre rôle (`ErreurActionNonAutorisee`, ex. annulation par un non-vendeur) renvoie `403`.
Les autres règles métier violées (`ErreurDomaine` : données invalides, enchère refusée...) renvoient `400`.
Les violations de contraintes en base renvoient `409` (doublon) ou `400` (référence inexistante).

## Architecture (couches DDD)

```
src/
├── modele/          # Cœur métier, sans dépendance technique
│   ├── commun/      #   Objets valeur partagés (Montant, Email) et conversion des dates
│   ├── vente/       #   Agrégat Vente : racine Vente, entité interne Enchere,
│   │                #   objets valeur ConditionsDeVente, PeriodeDeVente, ResultatVente, StatutVente
│   ├── particulier/ #   Particulier (vendeur, enchérisseur et acquéreur sont des rôles)
│   ├── objet/       #   Objet mis en vente
│   └── erreurs.js   #   Erreurs du domaine
├── application/     # Cas d'usage / services applicatifs, erreurs applicatives
├── infrastructure/  # Accès Postgres (connexions, dépôts)
├── interfaces/http/ # Routes Express, middlewares
├── config/          # Lecture des variables d'environnement
├── app.js           # Composition des dépendances
└── serveur.js       # Point d'entrée
db/init/             # Schéma SQL + données de démo (exécutés au 1er lancement du conteneur)
postman/             # Collection + environnement Postman
test/                # Tests (node:test)
```

Le schéma ([`db/init/01_schema.sql`](db/init/01_schema.sql)) reprend le modèle du domaine :
`particuliers`, `objets`, `ventes` (racine de l'agrégat, avec ses conditions de vente et son résultat)
et `encheres` (enchères acceptées d'une vente). Les rôles vendeur, enchérisseur et acquéreur sont des
colonnes (`vendeur_id`, `encherisseur_id`, `acquereur_id`) qui pointent vers `particuliers`.

### Modèle du domaine

Comme dans LeBonMedoc, les entités encapsulent leur état (champs privés `#`, accès en lecture seule par accesseurs)
et valident leurs invariants dès la construction : un objet invalide ne peut pas exister.
Les nouvelles entités sont créées via une fabrique `creer()` (id nul jusqu'à la persistance), le constructeur
servant à la reconstitution depuis la base. Les objets valeur ([`Montant`](src/modele/commun/Montant.js),
[`Email`](src/modele/commun/Email.js), [`PeriodeDeVente`](src/modele/vente/PeriodeDeVente.js),
[`ConditionsDeVente`](src/modele/vente/ConditionsDeVente.js), [`ResultatVente`](src/modele/vente/ResultatVente.js))
sont immuables, se valident eux-mêmes et se comparent par valeur (`egale()`).

[`Vente`](src/modele/vente/Vente.js) est la racine de l'agrégat et le seul point d'entrée des règles métier
(invariants I1 à I12 du [dossier de conception](README.md#les-invariants-métier)) :

| Opération | Règles vérifiées |
| --- | --- |
| `Vente.creer({ vendeurId, objetId, prixDepart, incrementMinimal, prixReserve?, dateOuverture, dateCloture })` | Montants entiers > 0, ouverture < clôture (I1) |
| `ouvrir(maintenant)` | À partir de la date d'ouverture (aussi fait automatiquement par le dépôt d'enchère et la clôture) |
| `deposerEnchere({ encherisseurId, montant }, maintenant)` | Vente non terminée, enchérisseur ≠ vendeur, période [ouverture ; clôture effective[, montant ≥ prix de départ puis ≥ meilleure + incrément ; prolonge la clôture de 2 min si l'enchère arrive dans les 2 dernières minutes (I3 à I8) |
| `annuler(demandeurId, maintenant)` | Demandeur = vendeur, aucune enchère, période non terminée (I9) |
| `cloturer(maintenant)` | À partir de la clôture effective, une seule fois ; adjugée si la réserve est atteinte, sinon sans acquéreur (I10, I11) |

Une vente `CLOTUREE` ou `ANNULEE` refuse toute opération (I12). Chaque opération vérifie toutes ses règles
**avant** de modifier la vente : une opération refusée laisse la vente inchangée. Le temps (`maintenant`) est
passé en paramètre, ce qui rend le modèle déterministe et testable. À la reconstitution, la cohérence de
l'ensemble (enchères croissantes, résultat conforme à la meilleure enchère...) est revérifiée.
