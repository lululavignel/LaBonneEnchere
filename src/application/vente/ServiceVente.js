import { ErreurIntrouvable, ErreurValidation } from '../erreurs.js';
import { mettreEnVente } from '../../modele/vente/ServiceMiseEnVente.js';

// Cas d'usage autour de l'agrégat Vente. Le service orchestre (chargement, appel du modèle, sauvegarde) ;
// les règles métier restent dans le modèle (racine Vente et service du domaine ServiceMiseEnVente).
export class ServiceVente {
  // horloge : fournit l'instant courant ; remplaçable dans les tests
  constructor(depotVente, depotObjet, horloge = () => new Date()) {
    this.depotVente = depotVente;
    this.depotObjet = depotObjet;
    this.horloge = horloge;
  }

  listerVentes() {
    return this.depotVente.getAll();
  }

  async obtenirVenteParId(id) {
    if (!Number.isInteger(id) || id <= 0) throw new ErreurValidation('Identifiant invalide');
    const vente = await this.depotVente.getById(id);
    if (!vente) throw new ErreurIntrouvable(`Vente ${id} introuvable`);
    return vente;
  }

  // Mise en vente d'un objet par son propriétaire
  async creerVente(donnees) {
    const {
      vendeurId, objetId, prixDepart, incrementMinimal, prixReserve = null, dateOuverture, dateCloture,
    } = donnees ?? {};
    if (!Number.isInteger(vendeurId) || vendeurId <= 0) throw new ErreurValidation('vendeurId doit être un entier positif');
    if (!Number.isInteger(objetId) || objetId <= 0) throw new ErreurValidation('objetId doit être un entier positif');
    const objet = await this.depotObjet.getById(objetId);
    if (!objet) throw new ErreurIntrouvable(`Objet ${objetId} introuvable`);
    const vente = mettreEnVente({
      objet,
      objetDejaEnVente: await this.depotVente.existeVenteEnCoursPourObjet(objetId),
      vendeurId, prixDepart, incrementMinimal, prixReserve, dateOuverture, dateCloture,
    });
    return this.depotVente.creer(vente);
  }

  // Ouverture d'une vente : la Vente vérifie qu'elle est au statut CREEE et que sa date d'ouverture est atteinte.
  // L'ouverture étant déclenchée par le temps, aucun demandeur n'est requis.
  async ouvrirVente(venteId) {
    if (!Number.isInteger(venteId) || venteId <= 0) throw new ErreurValidation('Identifiant invalide');
    const maintenant = this.horloge();
    const vente = await this.depotVente.modifier(venteId, (venteChargee) => {
      venteChargee.ouvrir(maintenant);
    });
    if (!vente) throw new ErreurIntrouvable(`Vente ${venteId} introuvable`);
    return vente;
  }

  // Dépôt d'une enchère sur une vente : les règles (I3 à I8) sont vérifiées par la Vente elle-même
  async deposerEnchere(venteId, donnees) {
    if (!Number.isInteger(venteId) || venteId <= 0) throw new ErreurValidation('Identifiant invalide');
    const { encherisseurId, montant } = donnees ?? {};
    const maintenant = this.horloge();
    const vente = await this.depotVente.modifier(venteId, (venteChargee) => {
      venteChargee.deposerEnchere({ encherisseurId, montant }, maintenant);
    });
    if (!vente) throw new ErreurIntrouvable(`Vente ${venteId} introuvable`);
    return vente;
  }

  // Clôture d'une vente : la Vente vérifie qu'elle peut être clôturée (I10) et calcule son résultat (I11).
  async cloturerVente(venteId) {
    if (!Number.isInteger(venteId) || venteId <= 0) throw new ErreurValidation('Identifiant invalide');
    const maintenant = this.horloge();
    const vente = await this.depotVente.modifier(venteId, (venteChargee) => {
      venteChargee.cloturer(maintenant);
    });
    if (!vente) throw new ErreurIntrouvable(`Vente ${venteId} introuvable`);
    if (vente.resultat.estAdjugee) await this.#transfererObjet(vente);
    return vente;
  }

  // Annulation d'une vente par son vendeur : la Vente vérifie le demandeur et son état (I9).
  // demandeurId est fourni dans la requête, faute d'authentification.
  async annulerVente(venteId, donnees) {
    if (!Number.isInteger(venteId) || venteId <= 0) throw new ErreurValidation('Identifiant invalide');
    const { demandeurId } = donnees ?? {};
    if (!Number.isInteger(demandeurId) || demandeurId <= 0) {
      throw new ErreurValidation('demandeurId doit être un entier positif');
    }
    const maintenant = this.horloge();
    const vente = await this.depotVente.modifier(venteId, (venteChargee) => {
      venteChargee.annuler(demandeurId, maintenant);
    });
    if (!vente) throw new ErreurIntrouvable(`Vente ${venteId} introuvable`);
    return vente;
  }

  // Réaction à « Vente adjugée » (règle hors de l'agrégat Vente) : l'objet change de propriétaire.
  // L'Objet est un autre agrégat : il est modifié après l'enregistrement de la vente, dans sa propre opération.
  async #transfererObjet(vente) {
    const objet = await this.depotObjet.getById(vente.objetId);
    objet.changerProprietaire(vente.resultat.acquereurId);
    await this.depotObjet.enregistrer(objet);
  }
}
