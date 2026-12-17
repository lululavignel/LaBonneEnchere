import express from 'express';
import { routeurSante } from './interfaces/http/routes/sante.routes.js';
import { gestionnaireErreurs, gestionnaireRouteIntrouvable } from './interfaces/http/middlewares/gestionErreurs.js';

export function creerApplication() {
  const application = express();
  application.use(express.json());

  // Composition : infrastructure -> application -> interface HTTP
  // (les dépôts, services et routeurs des ventes, particuliers et objets seront branchés ici)

  application.get('/', (_requete, reponse) => reponse.json({ nom: 'Enchères API', version: '0.1.0' }));
  application.use('/api/health', routeurSante);

  application.use(gestionnaireRouteIntrouvable);
  application.use(gestionnaireErreurs);
  return application;
}
