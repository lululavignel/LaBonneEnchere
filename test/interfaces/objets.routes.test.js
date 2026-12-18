import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { ServiceObjet } from '../../src/application/objet/ServiceObjet.js';
import { Objet } from '../../src/modele/objet/Objet.js';
import { Particulier } from '../../src/modele/particulier/Particulier.js';
import { routeurObjets } from '../../src/interfaces/http/routes/objet.routes.js';
import { gestionnaireErreurs } from '../../src/interfaces/http/middlewares/gestionErreurs.js';

// Dépôts en mémoire : testent la route et le service sans base de données
class DepotObjetEnMemoire {
  constructor(objets) { this.objets = objets; }
  async getById(id) { return this.objets.find((objet) => objet.id === id) ?? null; }
  // Comme la base : attribue un id et une date de création
  async creer(objet) {
    const enregistre = new Objet({
      id: this.objets.length + 1, proprietaireId: objet.proprietaireId, titre: objet.titre,
      description: objet.description, creeLe: '2026-03-01T10:00:00Z',
    });
    this.objets.push(enregistre);
    return enregistre;
  }
}

class DepotParticulierEnMemoire {
  constructor(particuliers) { this.particuliers = particuliers; }
  async getById(id) { return this.particuliers.find((particulier) => particulier.id === id) ?? null; }
}

const depotObjet = new DepotObjetEnMemoire([new Objet({ id: 1, proprietaireId: 1, titre: 'Vélo' })]);
const depotParticulier = new DepotParticulierEnMemoire([
  new Particulier({ id: 1, nom: 'Martin', prenom: 'Alice', email: 'alice@example.test' }),
]);

const application = express();
application.use(express.json());
application.use('/api/objets', routeurObjets(new ServiceObjet(depotObjet, depotParticulier)));
application.use(gestionnaireErreurs);
const serveur = application.listen(0);
const urlBase = `http://localhost:${serveur.address().port}`;
after(() => serveur.close());

function poster(corps) {
  return fetch(`${urlBase}/api/objets`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
  });
}

test('POST /api/objets crée un objet et le renvoie avec son id', async () => {
  const reponse = await poster({ proprietaireId: 1, titre: '  Guitare acoustique ', description: 'Avec housse' });
  const objet = await reponse.json();

  assert.equal(reponse.status, 201);
  assert.equal(reponse.headers.get('location'), `/api/objets/${objet.id}`);
  assert.deepEqual(objet, {
    id: 2, proprietaireId: 1, titre: 'Guitare acoustique', description: 'Avec housse',
    creeLe: '2026-03-01T10:00:00.000Z',
  });
});

test('la description est facultative', async () => {
  const objet = await (await poster({ proprietaireId: 1, titre: 'Lampe' })).json();

  assert.equal(objet.description, null);
});

test('POST /api/objets renvoie 404 si le propriétaire n\'existe pas', async () => {
  const reponse = await poster({ proprietaireId: 999, titre: 'Lampe' });

  assert.equal(reponse.status, 404);
  assert.match((await reponse.json()).erreur, /Particulier 999 introuvable/);
});

test('POST /api/objets renvoie 400 si les données sont invalides', async () => {
  const cas = [
    { titre: 'Lampe' },
    { proprietaireId: 'un', titre: 'Lampe' },
    { proprietaireId: 1 },
    { proprietaireId: 1, titre: '   ' },
    { proprietaireId: 1, titre: 'x'.repeat(151) },
    { proprietaireId: 1, titre: 'Lampe', description: 42 },
  ];
  for (const corps of cas) {
    assert.equal((await poster(corps)).status, 400, JSON.stringify(corps));
  }
});

test('GET /api/objets/:id renvoie l\'objet, 404 s\'il n\'existe pas, 400 si l\'id est invalide', async () => {
  const reponse = await fetch(`${urlBase}/api/objets/1`);
  assert.equal(reponse.status, 200);
  assert.equal((await reponse.json()).titre, 'Vélo');

  assert.equal((await fetch(`${urlBase}/api/objets/999`)).status, 404);
  assert.equal((await fetch(`${urlBase}/api/objets/abc`)).status, 400);
});
