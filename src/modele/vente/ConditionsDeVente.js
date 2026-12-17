import { Montant } from '../commun/Montant.js';
import { PeriodeDeVente } from './PeriodeDeVente.js';

// Objet-valeur immuable : conditions définies par le vendeur à la création de la vente (invariants I1 et I2).
// Prix de départ et incrément minimal obligatoires, prix de réserve facultatif, période de vente.
export class ConditionsDeVente {
  #prixDepart;
  #incrementMinimal;
  #prixReserve;
  #periode;

  constructor({ prixDepart, incrementMinimal, prixReserve = null, dateOuverture, dateCloture }) {
    this.#prixDepart = Montant.depuis(prixDepart);
    this.#incrementMinimal = Montant.depuis(incrementMinimal);
    this.#prixReserve = prixReserve === null || prixReserve === undefined ? null : Montant.depuis(prixReserve);
    this.#periode = new PeriodeDeVente({ dateOuverture, dateCloture });
  }

  get prixDepart() { return this.#prixDepart; }
  get incrementMinimal() { return this.#incrementMinimal; }
  get prixReserve() { return this.#prixReserve; }
  get periode() { return this.#periode; }
  get dateOuverture() { return this.#periode.dateOuverture; }
  get dateCloture() { return this.#periode.dateCloture; }

  estSuperieurAuPrixDeReserve(montant) {
    if (this.#prixReserve === null) return true;
    return Montant.depuis(montant).estSuperieurOuEgalA(this.#prixReserve);
  }
}
