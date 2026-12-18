import { Router } from 'express';
import { ErreurValidation } from '../../../application/erreurs.js';

// Conversion modèle vers JSON
export function versJsonEnchere(enchere) {
  return {
    id: enchere.id,
    encherisseurId: enchere.encherisseurId,
    montant: enchere.montant.valeur,
    deposeeLe: enchere.deposeeLe,
  };
}

function versJsonResultat(resultat) {
  if (resultat === null) return null;
  return {
    estAdjugee: resultat.estAdjugee,
    acquereurId: resultat.acquereurId,
    montant: resultat.montant?.valeur ?? null,
  };
}

export function versJson(vente) {
  const { conditions, periode } = vente;
  return {
    id: vente.id,
    vendeurId: vente.vendeurId,
    objetId: vente.objetId,
    statut: vente.statut,
    conditions: {
      prixDepart: conditions.prixDepart.valeur,
      incrementMinimal: conditions.incrementMinimal.valeur,
      prixReserve: conditions.prixReserve?.valeur ?? null,
      dateOuverture: periode.dateOuverture,
      dateCloture: periode.dateCloture,
    },
    dateClotureEffective: periode.dateClotureEffective,
    meilleureEnchere: vente.meilleureEnchere ? versJsonEnchere(vente.meilleureEnchere) : null,
    montantMinimumProchaineEnchere: vente.estTerminee ? null : vente.montantMinimumProchaineEnchere.valeur,
    encheres: vente.encheres.map(versJsonEnchere),
    resultat: versJsonResultat(vente.resultat),
    creeLe: vente.creeLe,
  };
}

export function routeurVentes(serviceVente) {
  const routeur = Router();
  
  // Récupérer toutes les ventes
  routeur.get('/', async (_requete, reponse) => {
    const ventes = await serviceVente.listerVentes();
    reponse.json(ventes.map(versJson));
  });

  // Récupérer une vente par son id
  routeur.get('/:id', async (requete, reponse) => {
    const id = Number(requete.params.id);
    reponse.json(versJson(await serviceVente.obtenirVenteParId(id)));
  });

  // Créer une vente (mise en vente d'un objet par son propriétaire). Montants en centimes.
  routeur.post('/', async (requete, reponse) => {
    const vente = await serviceVente.creerVente(requete.body);
    reponse.status(201).location(`${requete.baseUrl}/${vente.id}`).json(versJson(vente));
  });

  // Ouvrir une vente (à partir de sa date d'ouverture). Renvoie la vente au statut OUVERTE.
  routeur.post('/:id/ouverture', async (requete, reponse) => {
    const id = Number(requete.params.id);
    reponse.json(versJson(await serviceVente.ouvrirVente(id)));
  });

  // Déposer une enchère sur une vente. Corps : { encherisseurId, montant } (montant en centimes).
  // Renvoie la vente mise à jour (nouvelle meilleure enchère, clôture éventuellement repoussée).
  routeur.post('/:id/encheres', async (requete, reponse) => {
    const id = Number(requete.params.id);
    const vente = await serviceVente.deposerEnchere(id, requete.body);
    reponse.status(201).json(versJson(vente));
  });

  // Clôturer une vente (à partir de sa date de clôture effective). Renvoie la vente avec son résultat.
  routeur.post('/:id/cloture', async (requete, reponse) => {
    const id = Number(requete.params.id);
    reponse.json(versJson(await serviceVente.cloturerVente(id)));
  });

  // Annuler une vente. Corps : { demandeurId } (seul le vendeur peut annuler, et seulement sans enchère).
  routeur.post('/:id/annulation', async (requete, reponse) => {
    const id = Number(requete.params.id);
    reponse.json(versJson(await serviceVente.annulerVente(id, requete.body)));
  });


  return routeur;
}
