import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Montant } from '../../../src/modele/commun/Montant.js';
import { Email } from '../../../src/modele/commun/Email.js';
import { PeriodeDeVente } from '../../../src/modele/vente/PeriodeDeVente.js';
import { ConditionsDeVente } from '../../../src/modele/vente/ConditionsDeVente.js';
import { ResultatVente } from '../../../src/modele/vente/ResultatVente.js';
import { ErreurEmailInvalide, ErreurMontantInvalide, ErreurVenteInvalide } from '../../../src/modele/erreurs.js';

const periode = { dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' };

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

test('la clôture effective d\'une période part de la clôture prévue', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  assert.deepEqual(periode.dateClotureEffective, new Date('2026-03-01T12:00:00Z'));
});

test('repousser la clôture renvoie une nouvelle période, sans modifier l\'ancienne', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  const prolongee = periode.repousserCloture(2 * 60 * 1000).repousserCloture(2 * 60 * 1000);

  assert.deepEqual(prolongee.dateClotureEffective, new Date('2026-03-01T12:04:00Z'));
  assert.deepEqual(prolongee.dateCloture, new Date('2026-03-01T12:00:00Z'));
  assert.deepEqual(periode.dateClotureEffective, new Date('2026-03-01T12:00:00Z'));
  assert.ok(!prolongee.egale(periode));
});

test('impossible de repousser la clôture d\'une durée nulle ou négative', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  assert.throws(() => periode.repousserCloture(0), ErreurVenteInvalide);
  assert.throws(() => periode.repousserCloture(-1000), ErreurVenteInvalide);
});

test('impossible de construire une période dont la clôture effective précède la clôture prévue', () => {
  assert.throws(() => new PeriodeDeVente({
    dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z', dateClotureEffective: '2026-03-01T11:00:00Z',
  }), ErreurVenteInvalide);
});

test('une période indique si un instant est avant l\'ouverture, après la clôture effective ou proche de celle-ci', () => {
  const periode = new PeriodeDeVente({ dateOuverture: '2026-03-01T10:00:00Z', dateCloture: '2026-03-01T12:00:00Z' });

  assert.ok(periode.estAvantOuverture(new Date('2026-03-01T09:59:59Z')));
  assert.ok(!periode.estAvantOuverture(new Date('2026-03-01T10:00:00Z')));
  assert.ok(periode.estTermineeA(new Date('2026-03-01T12:00:00Z')));
  assert.ok(!periode.estTermineeA(new Date('2026-03-01T11:59:59Z')));
  assert.ok(periode.clotureDansMoinsDe(2 * 60 * 1000, new Date('2026-03-01T11:58:00Z')));
  assert.ok(!periode.clotureDansMoinsDe(2 * 60 * 1000, new Date('2026-03-01T11:57:59Z')));
});

test('un montant est supérieur au prix de réserve s\'il l\'égale ou le dépasse, ou s\'il n\'y a pas de réserve', () => {
  const avecReserve = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, prixReserve: 2000, ...periode });
  const sansReserve = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, ...periode });

  assert.ok(avecReserve.estSuperieurAuPrixDeReserve(2001));
  assert.ok(avecReserve.estSuperieurAuPrixDeReserve(2000));
  assert.ok(!avecReserve.estSuperieurAuPrixDeReserve(1999));
  assert.ok(sansReserve.estSuperieurAuPrixDeReserve(1000));
});

test('les conditions de vente portent la période de vente', () => {
  const conditions = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, ...periode });

  assert.ok(conditions.periode instanceof PeriodeDeVente);
  assert.deepEqual(conditions.periode.dateCloture, new Date('2026-03-01T12:00:00Z'));
});

test('repousser la clôture renvoie de nouvelles conditions, identiques sauf la clôture effective', () => {
  const conditions = new ConditionsDeVente({ prixDepart: 1000, incrementMinimal: 100, prixReserve: 2000, ...periode });

  const prolongees = conditions.repousserCloture(2 * 60 * 1000);

  assert.deepEqual(prolongees.periode.dateClotureEffective, new Date('2026-03-01T12:02:00Z'));
  assert.deepEqual(conditions.periode.dateClotureEffective, new Date('2026-03-01T12:00:00Z'));
  assert.ok(prolongees.prixDepart.egale(conditions.prixDepart));
  assert.ok(prolongees.prixReserve.egale(conditions.prixReserve));
});

test('un résultat est soit adjugé (acquéreur + montant), soit sans acquéreur', () => {
  const adjugee = ResultatVente.adjugee(2, 1500);

  assert.equal(adjugee.estAdjugee, true);
  assert.equal(adjugee.montant.valeur, 1500);
  assert.equal(ResultatVente.sansAcquereur().estAdjugee, false);
  assert.throws(() => new ResultatVente({ acquereurId: 2 }), ErreurVenteInvalide);
});
