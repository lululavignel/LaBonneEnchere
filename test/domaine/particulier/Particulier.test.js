import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Particulier } from '../../../src/modele/particulier/Particulier.js';
import { Objet } from '../../../src/modele/objet/Objet.js';
import { ErreurEmailInvalide, ErreurObjetInvalide, ErreurParticulierInvalide } from '../../../src/modele/erreurs.js';

const particulierValide = { nom: ' Martin ', prenom: 'Alice', email: 'Alice.Martin@example.test' };

test('créer un particulier nettoie ses champs et n\'a pas encore d\'id', () => {
  const particulier = Particulier.creer(particulierValide);

  assert.equal(particulier.id, null);
  assert.equal(particulier.nom, 'Martin');
  assert.equal(particulier.email.valeur, 'alice.martin@example.test');
});

test('impossible de créer un particulier sans nom, sans prénom ou avec un email invalide', () => {
  assert.throws(() => Particulier.creer({ ...particulierValide, nom: ' ' }), ErreurParticulierInvalide);
  assert.throws(() => Particulier.creer({ ...particulierValide, prenom: undefined }), ErreurParticulierInvalide);
  assert.throws(() => Particulier.creer({ ...particulierValide, email: 'alice' }), ErreurEmailInvalide);
});

test('reconstituer un particulier conserve son id et sa date de création', () => {
  const particulier = new Particulier({ ...particulierValide, id: 3, creeLe: '2026-01-01T10:00:00Z' });

  assert.equal(particulier.id, 3);
  assert.deepEqual(particulier.creeLe, new Date('2026-01-01T10:00:00Z'));
});

test('créer un objet avec son propriétaire, la description étant facultative', () => {
  const objet = Objet.creer({ proprietaireId: 1, titre: ' Vélo de route ' });

  assert.equal(objet.titre, 'Vélo de route');
  assert.equal(objet.description, null);
  assert.ok(objet.appartientA(1));
});

test('impossible de créer un objet sans titre ou sans propriétaire', () => {
  assert.throws(() => Objet.creer({ proprietaireId: 1, titre: '' }), ErreurObjetInvalide);
  assert.throws(() => Objet.creer({ proprietaireId: 0, titre: 'Vélo' }), ErreurObjetInvalide);
});

test('un objet change de propriétaire quand il est acquis', () => {
  const objet = new Objet({ id: 4, proprietaireId: 1, titre: 'Vélo' });

  objet.changerProprietaire(2);

  assert.ok(objet.appartientA(2));
  assert.throws(() => objet.changerProprietaire(-1), ErreurObjetInvalide);
});
