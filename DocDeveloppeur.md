# LaBonneEnchere : documentation développeur

Plateforme de vente aux enchères entre particuliers : examen de Domain-Driven Design (Ynov Campus Montpellier).
Le dossier de conceptualisation (glossaire, modèle, invariants, cycle de vie, justifications) est dans le [README](README.md) ;


## Pour explorer le projet

### Structure du projet :
- les routes API sont les fonctions appelables par l'application (interfaces/routes/)
- les routes API appellent le service associé (application/)
- le service applique les règles métier et utilise les fonction du modèle de l'objet traité (modele/) qui vérifie les invariants de l'objet qu'on manipule → respecte le principe de modèle enrichi
- le service appelle le dépôt pour obtenir des données ou les persister en base (infrastructure/depots/) puis revoie les résultats à afficher si nécessaire.

### Ce qui a été fait :
- Création des modèles et de leur fonctions traitant les invariants (modele/) :
    - Vente
        - ConditionDeVente
        - PeriodeDeVente
        - ResultatVente
        - ServiceMiseEnVente
        - StatutVente
        - Enchere
    - Objet
    - Particulier

- Création des routes API (interfaces/routes/) :
	Ventes :
		- lister les ventes
		- obtenir une vente en particulier
		- créer une vente
		- ouvrir une vente
        - déposer une enchère
		- annuler une vente
		- cloturer une vente
		→ Testables dans une collection Postman (postman/)
	Particuliers :
		- lister les particuliers
		- obtenir un particulier
		- créer un particulier
		- changer l'email d'un particulier
		- lister les objets, les ventes, les enchères et les acquisitions d'un particulier
	Objets :
		- créer un objet
		- obtenir un objet

- Création des services, traitants les règles métier avant de valider une requête (application/) :
    - ServiceVente
    - ServiceParticulier
    - ServiceObjet

- Création des dépôts pour obtenir des données et persister dans la base de données (infrastructure/depots/) :
    - DepotVentePg
    - DepotParticulierPg
    - DepotObjetPg


*La suite de ce document a été auto-généré par IA, dans le but d'avoir une documentation complète.*

## Stack

- **Backend** : Node.js (≥ 22) + Express 5, modules ES
- **Base de données** : PostgreSQL 17 (Docker Compose)
- **Tests** : `node:test` (tests unitaires du modèle, sans base)
- **Tests manuels d'API** : collection Postman dans [`postman/`](postman/) (dossiers « Objets » puis « Ventes » : scénario complet à lancer dans l'ordre avec le Collection Runner)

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

### Santé

| Méthode | Route | Description |
| ------- | ----- | ----------- |
| GET     | `/api/health` | État de l'API et de la base |

### Particuliers

| Méthode | Route | Description |
| ------- | ----- | ----------- |
| GET     | `/api/particuliers` | Liste de tous les particuliers |
| GET     | `/api/particuliers/:id` | Un particulier par son id |
| POST    | `/api/particuliers` | Crée un particulier (201) ; corps : `nom`, `prenom`, `email`. 400 si les données sont invalides, 409 si l'email est déjà utilisé |
| PATCH   | `/api/particuliers/:id` | Change l'email du particulier ; corps : `email`. 400 si l'email est invalide, 409 s'il est déjà utilisé |
| GET     | `/api/particuliers/:id/objets` | Objets dont le particulier est actuellement propriétaire |
| GET     | `/api/particuliers/:id/ventes` | Ventes créées par le particulier (rôle de vendeur) |
| GET     | `/api/particuliers/:id/encheres` | Enchères déposées par le particulier, chacune avec l'id de sa vente (rôle d'enchérisseur) |
| GET     | `/api/particuliers/:id/acquisitions` | Ventes clôturées et adjugées au particulier (rôle d'acquéreur) |

### Objets

| Méthode | Route | Description |
| ------- | ----- | ----------- |
| POST    | `/api/objets` | Crée un objet (201) ; corps : `proprietaireId`, `titre`, `description` (facultative). 400 si les données sont invalides, 404 si le propriétaire n'existe pas |
| GET     | `/api/objets/:id` | Un objet par son id |

### Ventes

| Méthode | Route | Description |
| ------- | ----- | ----------- |
| GET     | `/api/ventes` | Liste de toutes les ventes, avec leurs enchères |
| GET     | `/api/ventes/:id` | Une vente par son id (400 si id invalide, 404 si introuvable) |
| POST    | `/api/ventes` | Crée une vente (201) ; corps : `vendeurId`, `objetId`, `prixDepart`, `incrementMinimal`, `prixReserve` (facultatif), `dateOuverture`, `dateCloture`, montants en centimes. 403 si le vendeur n'est pas propriétaire de l'objet, 404 si l'objet n'existe pas, 409 si l'objet est déjà en vente |
| POST    | `/api/ventes/:id/ouverture` | Ouvre une vente créée (200), à partir de sa date d'ouverture. 409 avant cette date ou si la vente n'est plus au statut CREEE, 404 si elle n'existe pas |
| POST    | `/api/ventes/:id/encheres` | Dépose une enchère (201, renvoie la vente mise à jour) ; corps : `encherisseurId`, `montant` en centimes. 400 si l'enchère est refusée (montant, vendeur, hors période), 404 si la vente n'existe pas, 409 si la vente est terminée |
| POST    | `/api/ventes/:id/cloture` | Clôture la vente (200, renvoie la vente avec son résultat) ; si elle est adjugée, l'objet passe à l'acquéreur. 409 avant la clôture effective ou si la vente est déjà terminée, 404 si elle n'existe pas |
| POST    | `/api/ventes/:id/annulation` | Annule la vente (200) ; corps : `demandeurId`. 403 si le demandeur n'est pas le vendeur, 409 si la vente a reçu une enchère, si sa période est terminée ou si elle est déjà terminée, 404 si elle n'existe pas |

Les montants sont exprimés en **centimes** (ex. `1500` = 15,00 €).

### Codes d'erreur

Une opération interdite dans l'état courant de la vente (`ErreurTransitionInterdite`) renvoie `409`.
Une opération réservée à un autre rôle (`ErreurActionNonAutorisee`, ex. annulation par un non-vendeur) renvoie `403`.
Les autres règles métier violées (`ErreurDomaine` : données invalides, enchère refusée...) renvoient `400`.
Les violations de contraintes en base renvoient `409` (doublon) ou `400` (référence inexistante).

## Architecture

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
