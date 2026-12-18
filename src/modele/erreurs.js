export class ErreurDomaine extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Données invalides à la création ou à la reconstitution d'une vente (conditions de vente, période...)
export class ErreurVenteInvalide extends ErreurDomaine {}

export class ErreurMontantInvalide extends ErreurDomaine {}

// Enchère contraire aux règles (montant insuffisant, vendeur qui enchérit, hors période...)
export class ErreurEnchereRefusee extends ErreurDomaine {}

// Opération interdite dans l'état courant de la vente (annuler une vente avec enchères, agir sur une vente terminée...)
export class ErreurTransitionInterdite extends ErreurDomaine {}

// Opération réservée à un rôle précis (ex. seul le vendeur peut annuler sa vente)
export class ErreurActionNonAutorisee extends ErreurDomaine {}

export class ErreurParticulierInvalide extends ErreurDomaine {}

export class ErreurObjetInvalide extends ErreurDomaine {}

export class ErreurEmailInvalide extends ErreurDomaine {}

// L'objet est déjà dans une vente non terminée : il ne peut pas être remis en vente
export class ErreurObjetDejaEnVente extends ErreurDomaine {}
