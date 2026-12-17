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
Les autres règles métier violées (`ErreurDomaine`) renvoient `400`.
Les violations de contraintes en base renvoient `409` (doublon) ou `400` (référence inexistante).

## Architecture (couches DDD)

```
src/
├── modele/          # Cœur métier, sans dépendance technique : agrégat Vente (racine) et ses enchères,
│                    #   objets valeur (Montant, ConditionsDeVente, PeriodeDeVente...) et erreurs du domaine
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
