import {
  ErreurActionNonAutorisee,
  ErreurEnchereRefusee,
  ErreurTransitionInterdite,
  ErreurVenteInvalide,
} from '../erreurs.js';
import { Montant } from '../commun/Montant.js';
import { versDate, versDateFacultative } from '../commun/dates.js';
import { ConditionsDeVente } from './ConditionsDeVente.js';
import { Enchere } from './Enchere.js';
import { ResultatVente } from './ResultatVente.js';
import { StatutVente, estFinal, peutTransitionner } from './StatutVente.js';

const DEUX_MINUTES = 2 * 60 * 1000;

/**
 * Racine de l'agrégat Vente : seul point d'entrée pour créer, enchérir, annuler et clôturer.
 * Elle garantit les invariants I1 à I12 du dossier de conception. Une opération invalide lève
 * une erreur du domaine AVANT toute modification : la vente reste dans son état précédent.
 *
 * Le temps n'est jamais lu ici : chaque opération reçoit `maintenant`, ce qui rend le modèle testable.
 */
export class Vente {
  #id;
  #vendeurId;
  #objetId;
  #conditions;
  #statut;
  #encheres;
  #resultat;
  #creeLe;

  // Création d'une nouvelle vente par son vendeur (pas encore persistée : id nul)
  static creer({ vendeurId, objetId, prixDepart, incrementMinimal, prixReserve = null, dateOuverture, dateCloture }) {
    return new Vente({
      id: null, vendeurId, objetId, prixDepart, incrementMinimal, prixReserve, dateOuverture, dateCloture,
      statut: StatutVente.CREEE,
    });
  }

  // Reconstitution d'une vente existante (utilisé par le dépôt) : la cohérence de l'ensemble est revérifiée
  constructor({
    id = null, vendeurId, objetId, prixDepart, incrementMinimal, prixReserve = null, dateOuverture, dateCloture,
    dateClotureEffective = null, statut, encheres = [], acquereurId = null, montantAdjuge = null, creeLe = null,
  }) {
    this.#definirId(id);
    this.#vendeurId = Vente.#validerIdentifiant('vendeurId', vendeurId);
    this.#objetId = Vente.#validerIdentifiant('objetId', objetId);
    this.#conditions = new ConditionsDeVente({
      prixDepart, incrementMinimal, prixReserve, dateOuverture, dateCloture, dateClotureEffective,
    });
    this.#definirStatut(statut);
    this.#definirEncheres(encheres);
    this.#definirResultat(acquereurId, montantAdjuge);
    this.#creeLe = versDateFacultative(creeLe, 'creeLe', ErreurVenteInvalide);
  }

  // ---------- Validation de l'état (construction / reconstitution) ----------

  // L'id est nul tant que la vente n'est pas persistée (il est généré par la base)
  #definirId(id) {
    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      throw new ErreurVenteInvalide('id doit être un entier positif');
    }
    this.#id = id;
  }

  #definirStatut(statut) {
    if (!Object.values(StatutVente).includes(statut)) {
      throw new ErreurVenteInvalide(`Statut de vente inconnu : ${JSON.stringify(statut)}`);
    }
    this.#statut = statut;
  }

  // Les enchères reconstituées doivent respecter les règles de dépôt (I4, I5, I6)
  #definirEncheres(encheres) {
    if (!Array.isArray(encheres)) {
      throw new ErreurVenteInvalide('Les enchères doivent être une liste');
    }
    const liste = encheres
      .map((enchere) => (enchere instanceof Enchere ? enchere : new Enchere(enchere ?? {})))
      .sort((a, b) => a.montant.valeur - b.montant.valeur);
    if (liste.length > 0 && [StatutVente.CREEE, StatutVente.ANNULEE].includes(this.#statut)) {
      throw new ErreurVenteInvalide(`Une vente ${this.#statut} ne peut pas avoir d'enchère`);
    }
    let precedente = null;
    for (const enchere of liste) {
      if (enchere.encherisseurId === this.#vendeurId) {
        throw new ErreurVenteInvalide('Le vendeur ne peut pas avoir enchéri sur sa propre vente');
      }
      const minimum = precedente === null
        ? this.#conditions.prixDepart
        : precedente.montant.ajouter(this.#conditions.incrementMinimal);
      if (!enchere.montant.estSuperieurOuEgalA(minimum)) {
        throw new ErreurVenteInvalide(`L'enchère de ${enchere.montant.valeur} ne respecte pas le minimum de ${minimum.valeur}`);
      }
      precedente = enchere;
    }
    this.#encheres = liste;
  }

  // Le résultat n'existe que pour une vente clôturée, et doit correspondre à la meilleure enchère (I11)
  #definirResultat(acquereurId, montantAdjuge) {
    const resultat = new ResultatVente({ acquereurId, montant: montantAdjuge });
    if (this.#statut !== StatutVente.CLOTUREE) {
      if (resultat.estAdjugee) {
        throw new ErreurVenteInvalide('Seule une vente clôturée peut avoir un acquéreur');
      }
      this.#resultat = null;
      return;
    }
    const attendu = this.#calculerResultat();
    if (!resultat.egale(attendu)) {
      throw new ErreurVenteInvalide('Le résultat de la vente ne correspond pas à sa meilleure enchère');
    }
    this.#resultat = attendu;
  }

  // ---------- Accesseurs ----------

  get id() { return this.#id; }
  get vendeurId() { return this.#vendeurId; }
  get objetId() { return this.#objetId; }
  get conditions() { return this.#conditions; }
  get periode() { return this.#conditions.periode; }
  get dateClotureEffective() { return this.#conditions.periode.dateClotureEffective; }
  get statut() { return this.#statut; }
  get encheres() { return [...this.#encheres]; }
  get meilleureEnchere() { return this.#encheres.at(-1) ?? null; }
  get resultat() { return this.#resultat; }
  get creeLe() { return this.#creeLe ? new Date(this.#creeLe) : null; }
  get estTerminee() { return estFinal(this.#statut); }

  // Montant minimal accepté pour la prochaine enchère (I4 / I5)
  get montantMinimumProchaineEnchere() {
    const meilleure = this.meilleureEnchere;
    return meilleure === null ? this.#conditions.prixDepart : meilleure.montant.ajouter(this.#conditions.incrementMinimal);
  }

  // ---------- Opérations du domaine ----------

  // Ouverture : possible à partir de la date d'ouverture, depuis le statut CREEE uniquement.
  // Elle est aussi faite automatiquement par deposerEnchere() et cloturer(), l'ouverture étant déclenchée par le temps.
  ouvrir(maintenant) {
    const instant = versDate(maintenant, 'maintenant', ErreurVenteInvalide);
    this.#verifierTransitionVers(StatutVente.OUVERTE);
    if (this.periode.estAvantOuverture(instant)) {
      throw new ErreurTransitionInterdite(`La vente n'ouvre que le ${this.periode.dateOuverture.toISOString()}`);
    }
    this.#statut = StatutVente.OUVERTE;
  }

  // Dépôt d'une enchère (I3 à I8). Retourne l'enchère acceptée.
  // Toutes les règles sont vérifiées avant toute modification : une enchère refusée ne change rien (I8).
  deposerEnchere({ encherisseurId, montant }, maintenant) {
    const instant = versDate(maintenant, 'maintenant', ErreurVenteInvalide);
    this.#verifierNonTerminee();
    if (!Number.isInteger(encherisseurId) || encherisseurId <= 0) {
      throw new ErreurEnchereRefusee('encherisseurId doit être un entier positif');
    }
    // I6 : le vendeur ne peut pas enchérir sur sa propre vente
    if (encherisseurId === this.#vendeurId) {
      throw new ErreurEnchereRefusee('Le vendeur ne peut pas enchérir sur sa propre vente');
    }
    // I3 : uniquement pendant la période [ouverture ; clôture effective[
    if (this.periode.estAvantOuverture(instant)) {
      throw new ErreurEnchereRefusee(`La vente n'est pas encore ouverte (ouverture le ${this.periode.dateOuverture.toISOString()})`);
    }
    if (this.periode.estTermineeA(instant)) {
      throw new ErreurEnchereRefusee(`La période d'enchères est terminée depuis le ${this.periode.dateClotureEffective.toISOString()}`);
    }
    // I4 / I5 : au moins le prix de départ, puis la meilleure enchère + l'incrément minimal
    const montantPropose = Montant.depuis(montant);
    const minimum = this.montantMinimumProchaineEnchere;
    if (!montantPropose.estSuperieurOuEgalA(minimum)) {
      throw new ErreurEnchereRefusee(`L'enchère doit être d'au moins ${minimum.valeur} (proposée : ${montantPropose.valeur})`);
    }

    // Toutes les règles sont vérifiées : la vente peut être modifiée.
    // La vente s'ouvre dès la première enchère si elle était encore au statut CREEE (l'ouverture est déclenchée par le temps).
    if (this.#statut === StatutVente.CREEE) this.#statut = StatutVente.OUVERTE;
    const enchere = Enchere.creer({ encherisseurId, montant: montantPropose, deposeeLe: instant });
    this.#encheres.push(enchere);
    // I7 : une enchère dans les deux dernières minutes repousse la clôture de deux minutes
    if (this.periode.clotureDansMoinsDe(DEUX_MINUTES, instant)) {
      this.#conditions = this.#conditions.repousserCloture(DEUX_MINUTES);
    }
    return enchere;
  }

  // Annulation (I9) : uniquement par le vendeur, tant qu'aucune enchère n'a été acceptée
  // et que la période de vente n'est pas terminée (la vente doit alors être clôturée). Possible avant l'ouverture.
  annuler(demandeurId, maintenant) {
    const instant = versDate(maintenant, 'maintenant', ErreurVenteInvalide);
    this.#verifierNonTerminee();
    if (demandeurId !== this.#vendeurId) {
      throw new ErreurActionNonAutorisee('Seul le vendeur peut annuler sa vente');
    }
    if (this.#encheres.length > 0) {
      throw new ErreurTransitionInterdite('Impossible d\'annuler une vente qui a déjà reçu une enchère');
    }
    if (this.periode.estTermineeA(instant)) {
      throw new ErreurTransitionInterdite('La période de vente est terminée : la vente doit être clôturée');
    }
    this.#verifierTransitionVers(StatutVente.ANNULEE);
    this.#statut = StatutVente.ANNULEE;
  }

  // Clôture (I10, I11) : possible à partir de la date de clôture effective (prolongations comprises), une seule fois.
  // Détermine le résultat : adjugée au meilleur enchérisseur si le prix de réserve est atteint, sinon sans acquéreur.
  // Retourne le résultat.
  cloturer(maintenant) {
    const instant = versDate(maintenant, 'maintenant', ErreurVenteInvalide);
    this.#verifierNonTerminee();
    if (!this.periode.estTermineeA(instant)) {
      throw new ErreurTransitionInterdite(`La vente ne peut être clôturée qu'à partir du ${this.periode.dateClotureEffective.toISOString()}`);
    }
    // Une vente encore CREEE (aucune enchère) passe par OUVERTE : l'ouverture est déclenchée par le temps
    if (this.#statut === StatutVente.CREEE) this.#statut = StatutVente.OUVERTE;
    this.#verifierTransitionVers(StatutVente.CLOTUREE);
    this.#resultat = this.#calculerResultat();
    this.#statut = StatutVente.CLOTUREE;
    return this.#resultat;
  }

  // ---------- Règles internes ----------

  // Adjugée au meilleur enchérisseur si le prix de réserve est atteint, sinon sans acquéreur
  #calculerResultat() {
    const meilleure = this.meilleureEnchere;
    if (meilleure !== null && this.#conditions.estSuperieurAuPrixDeReserve(meilleure.montant)) {
      return ResultatVente.adjugee(meilleure.encherisseurId, meilleure.montant);
    }
    return ResultatVente.sansAcquereur();
  }

  // I12 : une vente annulée ou clôturée n'accepte plus aucune opération
  #verifierNonTerminee() {
    if (estFinal(this.#statut)) {
      throw new ErreurTransitionInterdite(`La vente est ${this.#statut} : plus aucune opération n'est possible`);
    }
  }

  #verifierTransitionVers(statutCible) {
    if (!peutTransitionner(this.#statut, statutCible)) {
      throw new ErreurTransitionInterdite(`Transition interdite : ${this.#statut} → ${statutCible}`);
    }
  }

  static #validerIdentifiant(champ, valeur) {
    if (!Number.isInteger(valeur) || valeur <= 0) {
      throw new ErreurVenteInvalide(`${champ} doit être un entier positif`);
    }
    return valeur;
  }
}
