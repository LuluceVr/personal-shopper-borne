import { json } from "../lib/commun.js";
import { enregistrerBilan } from "../lib/statistiques.js";

/* À la fin d'une visite, la borne envoie un résumé ; il est aussitôt fondu dans les compteurs du jour. */
export default async (req) => {
  try {
    const texte = await req.text();
    if (texte.length > 20000) return json({ error: "Bilan trop long." }, 413);
    await enregistrerBilan(JSON.parse(texte));
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof SyntaxError) return json({ error: "Requête illisible." }, 400);
    console.error("bilan :", err);
    return json({ error: "Bilan non enregistré." }, 502);
  }
};

export const config = {
  path: "/api/bilan",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
