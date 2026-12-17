export class ErreurDomaine extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Données invalides à la création (conditions de vente, montant, période...)
export class ErreurVenteInvalide extends ErreurDomaine {}

export class ErreurMontantInvalide extends ErreurDomaine {}

// Enchère contraire aux règles (montant insuffisant, vendeur qui enchérit, hors période...)
export class ErreurEnchereRefusee extends ErreurDomaine {}

// Opération interdite dans l'état courant de la vente (annuler une vente avec enchères, agir sur une vente terminée...)
export class ErreurTransitionInterdite extends ErreurDomaine {}
