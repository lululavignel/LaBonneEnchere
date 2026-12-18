import { Router } from 'express';
import { versJson as versJsonVente, versJsonEnchere } from './vente.routes.js';

function versJsonParticulier(particulier) {
  return {
    id: particulier.id,
    nom: particulier.nom,
    prenom: particulier.prenom,
    email: particulier.email.valeur,
    creeLe: particulier.creeLe,
  };
}

function versJsonObjet(objet) {
  return {
    id: objet.id,
    proprietaireId: objet.proprietaireId,
    titre: objet.titre,
    description: objet.description,
    creeLe: objet.creeLe,
  };
}

export function routeurParticuliers(serviceParticulier) {
  const routeur = Router();

  routeur.get('/', async (_requete, reponse) => {
    const particuliers = await serviceParticulier.listerParticuliers();
    reponse.json(particuliers.map(versJsonParticulier));
  });

  routeur.post('/', async (requete, reponse) => {
    const particulier = await serviceParticulier.creerParticulier(requete.body);
    reponse.status(201).location(`${requete.baseUrl}/${particulier.id}`).json(versJsonParticulier(particulier));
  });

  routeur.get('/:id', async (requete, reponse) => {
    const particulier = await serviceParticulier.obtenirParticulierParId(Number(requete.params.id));
    reponse.json(versJsonParticulier(particulier));
  });

  routeur.patch('/:id', async (requete, reponse) => {
    const particulier = await serviceParticulier.changerEmail(Number(requete.params.id), requete.body);
    reponse.json(versJsonParticulier(particulier));
  });

  // Objets dont le particulier est actuellement propriétaire.
  routeur.get('/:id/objets', async (requete, reponse) => {
    const objets = await serviceParticulier.listerObjets(Number(requete.params.id));
    reponse.json(objets.map(versJsonObjet));
  });

  // Ventes créées par le particulier, dans son rôle de vendeur.
  routeur.get('/:id/ventes', async (requete, reponse) => {
    const ventes = await serviceParticulier.listerVentes(Number(requete.params.id));
    reponse.json(ventes.map(versJsonVente));
  });

  // Enchères acceptées déposées par le particulier, avec l'identifiant de la vente.
  routeur.get('/:id/encheres', async (requete, reponse) => {
    const encheres = await serviceParticulier.listerEncheres(Number(requete.params.id));
    reponse.json(encheres.map(({ venteId, enchere }) => ({ venteId, ...versJsonEnchere(enchere) })));
  });

  // Ventes adjugées au particulier, dans son rôle d'acquéreur.
  routeur.get('/:id/acquisitions', async (requete, reponse) => {
    const ventes = await serviceParticulier.listerAcquisitions(Number(requete.params.id));
    reponse.json(ventes.map(versJsonVente));
  });

  return routeur;
}
