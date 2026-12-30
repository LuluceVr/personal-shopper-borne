import { json } from "../lib/commun.js";
import { identitePublique } from "../lib/identite.js";
import { chargerMetier } from "../lib/metier.js";

/* Ce que la borne affiche de la boutique : nom, coordonnées, accueil, images du conseiller, univers et raccourcis. */
export default async () => json(identitePublique(await chargerMetier()));

export const config = {
  path: "/api/identite",
  method: "GET",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
