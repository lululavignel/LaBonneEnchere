import { ErreurIntrouvable, ErreurValidation } from '../erreurs.js';
import { Particulier } from '../../modele/particulier/Particulier.js';

export class ServiceParticulier {
  constructor(depotParticulier, depotObjet, depotVente) {
    this.depotParticulier = depotParticulier;
    this.depotObjet = depotObjet;
    this.depotVente = depotVente;
  }

  listerParticuliers() {
    return this.depotParticulier.getAll();
  }

  async obtenirParticulierParId(id) {
    if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
      throw new ErreurValidation('Identifiant invalide');
    }
    const particulier = await this.depotParticulier.getById(id);
    if (!particulier) throw new ErreurIntrouvable(`Particulier ${id} introuvable`);
    return particulier;
  }

  creerParticulier(donnees) {
    return this.depotParticulier.creer(Particulier.creer(donnees ?? {}));
  }

  async changerEmail(id, donnees) {
    const particulier = await this.obtenirParticulierParId(id);
    particulier.changerEmail(donnees?.email);
    const particulierEnregistre = await this.depotParticulier.enregistrerEmail(particulier);
    if (!particulierEnregistre) throw new ErreurIntrouvable(`Particulier ${id} introuvable`);
    return particulierEnregistre;
  }

  async listerObjets(id) {
    await this.obtenirParticulierParId(id);
    return this.depotObjet.getByProprietaireId(id);
  }

  async listerVentes(id) {
    await this.obtenirParticulierParId(id);
    return this.depotVente.getByVendeurId(id);
  }

  async listerEncheres(id) {
    await this.obtenirParticulierParId(id);
    const ventes = await this.depotVente.getByEncherisseurId(id);
    return ventes.flatMap((vente) => vente.encheres
      .filter((enchere) => enchere.encherisseurId === id)
      .map((enchere) => ({ venteId: vente.id, enchere })));
  }

  async listerAcquisitions(id) {
    await this.obtenirParticulierParId(id);
    return this.depotVente.getByAcquereurId(id);
  }
}
