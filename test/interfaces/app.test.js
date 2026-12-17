import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { creerApplication } from '../../src/app.js';
import { connexions } from '../../src/infrastructure/bdd/connexion.js';

// Test de fumée de l'application HTTP, sans base de données
const serveur = creerApplication().listen(0);
const urlBase = `http://localhost:${serveur.address().port}`;

after(async () => {
  serveur.close();
  await connexions.end();
});

test("la racine de l'API répond avec son nom", async () => {
  const reponse = await fetch(`${urlBase}/`);

  assert.equal(reponse.status, 200);
  assert.equal((await reponse.json()).nom, 'Enchères API');
});

test('une route inconnue renvoie 404', async () => {
  const reponse = await fetch(`${urlBase}/api/inconnue`);

  assert.equal(reponse.status, 404);
});
