import { Montant } from '../commun/Montant.js';
import { PeriodeDeVente } from './PeriodeDeVente.js';

// Objet-valeur immuable : conditions définies par le vendeur à la création de la vente (invariants I1 et I2).
// Prix de départ et incrément minimal obligatoires, prix de réserve facultatif, période de vente.
// Seule la clôture effective de la période peut évoluer (I7) : repousserCloture() renvoie de nouvelles conditions.
export class ConditionsDeVente {
  #prixDepart;
  #incrementMinimal;
  #prixReserve;
  #periode;

  constructor({ prixDepart, incrementMinimal, prixReserve = null, dateOuverture, dateCloture, dateClotureEffective = null }) {
    this.#prixDepart = Montant.depuis(prixDepart);
    this.#incrementMinimal = Montant.depuis(incrementMinimal);
    this.#prixReserve = prixReserve === null || prixReserve === undefined ? null : Montant.depuis(prixReserve);
    this.#periode = new PeriodeDeVente({ dateOuverture, dateCloture, dateClotureEffective });
  }

  get prixDepart() { return this.#prixDepart; }
  get incrementMinimal() { return this.#incrementMinimal; }
  get prixReserve() { return this.#prixReserve; }
  get periode() { return this.#periode; }

  estSuperieurAuPrixDeReserve(montant) {
    if (this.#prixReserve === null) return true;
    return Montant.depuis(montant).estSuperieurOuEgalA(this.#prixReserve);
  }

  // Renvoie de nouvelles conditions, identiques sauf la clôture effective, repoussée par la période
  repousserCloture(dureeEnMs) {
    const periode = this.#periode.repousserCloture(dureeEnMs);
    return new ConditionsDeVente({
      prixDepart: this.#prixDepart,
      incrementMinimal: this.#incrementMinimal,
      prixReserve: this.#prixReserve,
      dateOuverture: periode.dateOuverture,
      dateCloture: periode.dateCloture,
      dateClotureEffective: periode.dateClotureEffective,
    });
  }
}
