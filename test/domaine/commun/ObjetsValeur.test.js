import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Montant } from '../../../src/modele/commun/Montant.js';
import { Email } from '../../../src/modele/commun/Email.js';
import { PeriodeDeVente } from '../../../src/modele/vente/PeriodeDeVente.js';
import { ConditionsDeVente } from '../../../src/modele/vente/ConditionsDeVente.js';
import { ResultatVente } from '../../../src/modele/vente/ResultatVente.js';
import { ErreurEmailInvalide, ErreurMontantInvalide, ErreurVenteInvalide } from '../../../src/modele/erreurs.js';

test('un montant est un entier de centimes strictement positif', () => {
  assert.equal(new Montant(1500).valeur, 1500);
  assert.throws(() => new Montant(0), ErreurMontantInvalide);
  assert.throws(() => new Montant(-1), ErreurMontantInvalide);
  assert.throws(() => new Montant(12.5), ErreurMontantInvalide);
  assert.throws(() => new Montant('1500'), ErreurMontantInvalide);
});

test('un montant est immuable : ajouter renvoie un nouveau montant', () => {
  const montant = new Montant(1000);

  const somme = montant.ajouter(100);

  assert.equal(somme.valeur, 1100);
  assert.equal(montant.valeur, 1000);
  assert.ok(somme.estSuperieurOuEgalA(1100));
  assert.ok(!montant.estSuperieurOuEgalA(somme));
});

test('deux montants de même valeur sont égaux', () => {
  assert.ok(new Montant(500).egale(new Montant(500)));
  assert.ok(!new Montant(500).egale(new Montant(501)));
});

test('un email est validé et normalisé en minuscules', () => {
  assert.equal(new Email('  Alice@Example.TEST ').valeur, 'alice@example.test');
  assert.throws(() => new Email('alice'), ErreurEmailInvalide);
});

test('une période de vente exige une ouverture antérieure à la clôture', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  assert.deepEqual(periode.dateOuverture, new Date('2026-03-01T10:00:00Z'));
  assert.throws(() => new PeriodeDeVente({ dateOuverture: '2026-03-01T12:00:00Z', dateCloture: '2026-03-01T10:00:00Z' }), ErreurVenteInvalide);
});

test('les dates exposées par une période sont des copies', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  periode.dateCloture.setFullYear(2000);

  assert.deepEqual(periode.dateCloture, new Date('2026-03-01T12:00:00Z'));
});

test('un montant est supérieur au prix de réserve s\'il l\'égale ou le dépasse, ou s\'il n\'y a pas de réserve', () => {
  const periode = { dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' };
  const avecReserve = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, prixReserve: 2000, ...periode });
  const sansReserve = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, ...periode });

  assert.ok(avecReserve.estSuperieurAuPrixDeReserve(2001));
  assert.ok(avecReserve.estSuperieurAuPrixDeReserve(2000));
  assert.ok(!avecReserve.estSuperieurAuPrixDeReserve(1999));
  assert.ok(sansReserve.estSuperieurAuPrixDeReserve(1000));
});

test('un résultat est soit adjugé (acquéreur + montant), soit sans acquéreur', () => {
  const adjugee = ResultatVente.adjugee(2, 1500);

  assert.equal(adjugee.estAdjugee, true);
  assert.equal(adjugee.montant.valeur, 1500);
  assert.equal(ResultatVente.sansAcquereur().estAdjugee, false);
  assert.throws(() => new ResultatVente({ acquereurId: 2 }), ErreurVenteInvalide);
});
