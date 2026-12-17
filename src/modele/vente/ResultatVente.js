import { ErreurVenteInvalide } from '../erreurs.js';
import { Montant } from '../commun/Montant.js';

// Objet-valeur immuable : résultat d'une vente clôturée.
// Soit « Adjugée » (acquéreur + montant), soit « Sans acquéreur ».
export class ResultatVente {
  #acquereurId;
  #montant;

  constructor({ acquereurId = null, montant = null }) {
    const sansAcquereur = acquereurId === null && montant === null;
    if (!sansAcquereur) {
      if (!Number.isInteger(acquereurId) || acquereurId <= 0) {
        throw new ErreurVenteInvalide('acquereurId doit être un entier positif');
      }
      if (montant === null) {
        throw new ErreurVenteInvalide('Une vente adjugée doit avoir un montant');
      }
    }
    this.#acquereurId = acquereurId;
    this.#montant = montant === null ? null : Montant.depuis(montant);
  }

  static adjugee(acquereurId, montant) {
    return new ResultatVente({ acquereurId, montant });
  }

  static sansAcquereur() {
    return new ResultatVente({});
  }

  get estAdjugee() { return this.#acquereurId !== null; }
  get acquereurId() { return this.#acquereurId; }
  get montant() { return this.#montant; }

  egale(autre) {
    return autre instanceof ResultatVente
      && autre.acquereurId === this.#acquereurId
      && (autre.montant === null ? this.#montant === null : autre.montant.egale(this.#montant));
  }
}
