import express from 'express';
import { routeurSante } from './interfaces/http/routes/sante.routes.js';
import { routeurVentes } from './interfaces/http/routes/vente.routes.js';
import { gestionnaireErreurs, gestionnaireRouteIntrouvable } from './interfaces/http/middlewares/gestionErreurs.js';
import { DepotVentePg } from './infrastructure/depots/DepotVentePg.js';
import { DepotObjetPg } from './infrastructure/depots/DepotObjetPg.js';
import { ServiceVente } from './application/vente/ServiceVente.js';

export function creerApplication() {
  const application = express();
  application.use(express.json());

  // Composition : infrastructure -> application -> interface HTTP
  const serviceVente = new ServiceVente(new DepotVentePg(), new DepotObjetPg());

  application.get('/', (_requete, reponse) => reponse.json({ nom: 'Enchères API', version: '0.1.0' }));
  application.use('/api/health', routeurSante);
  application.use('/api/ventes', routeurVentes(serviceVente));

  application.use(gestionnaireRouteIntrouvable);
  application.use(gestionnaireErreurs);
  return application;
}
