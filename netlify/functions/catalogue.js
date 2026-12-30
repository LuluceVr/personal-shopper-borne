import { supabase, COLONNES_PRODUIT, ErreurPublique, json, nettoyer } from "../lib/commun.js";
import { chargerMetier } from "../lib/metier.js";
import { produitPublic } from "../lib/regles.js";
import { conditionMots, conditionRayons, universDe } from "../lib/univers.js";

/* Navigation libre dans le stock : uniquement des lectures SQL, aucun appel à un modèle de langage. */

const PAR_PAGE = 24;
const TRIS = { prix_asc: "prix_conseille_eur.asc,id.asc", prix_desc: "prix_conseille_eur.desc,id.asc" };

/* Mêmes filtres = même réponse pour toutes les bornes : le CDN la garde une minute.
   v = version de l'identité : des univers modifiés dans l'administration s'affichent sans attendre. */
const enCache = (data, secondes) => Response.json(data, {
  headers: {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Netlify-CDN-Cache-Control": `public, durable, max-age=${secondes}, stale-while-revalidate=${secondes * 5}`,
    "Netlify-Vary": "query=vue|univers|marque|q|tri|page|v"
  }
});

async function lister(params) {
  const cle = params.get("univers");
  const univers = cle && (await chargerMetier()).univers.find((u) => u.cle === cle);
  const marque = (params.get("marque") || "").slice(0, 120);
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.get("page"))) || 1));
  if (cle && !univers) throw new ErreurPublique("Univers inconnu.");

  const conditions = [...(univers ? [conditionRayons(univers.rayons)] : []), ...conditionMots((params.get("q") || "").slice(0, 80))];
  const requete = new URLSearchParams({
    select: COLONNES_PRODUIT,
    stock: "gt.0",
    order: TRIS[params.get("tri")] || "id.asc",
    limit: String(PAR_PAGE),
    offset: String((page - 1) * PAR_PAGE)
  });
  if (marque) requete.set("marque", `eq.${marque}`);
  if (conditions.length) requete.set("and", `(${conditions.join(",")})`);

  let resultat;
  try {
    resultat = await supabase(`products?${requete}`, { headers: { Prefer: "count=exact" } });
  } catch (err) {
    if (err.code === "PGRST103") return { products: [], total: 0, page, pages: 1 }; /* page au-delà de la fin */
    throw err;
  }
  return {
    products: resultat.data.map(produitPublic), total: resultat.total, page,
    pages: Math.max(1, Math.ceil(resultat.total / PAR_PAGE))
  };
}

/* Marques en rayon, avec le nombre d'articles par univers : la borne filtre ensuite sans nouvel appel. */
async function listerMarques() {
  const lire = (offset, options) => supabase(
    `products?select=marque,categorie&stock=gt.0&marque=not.is.null&order=id&limit=1000&offset=${offset}`, options);
  const [premiere, metier] = await Promise.all([lire(0, { headers: { Prefer: "count=exact" } }), chargerMetier()]);
  const suites = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(premiere.total / 1000) - 1) }, (_, i) => lire((i + 1) * 1000)));
  const marques = new Map();
  for (const { marque, categorie } of [premiere, ...suites].flatMap((r) => r.data)) {
    if (!marques.has(marque)) marques.set(marque, { marque, nom: nettoyer(marque), total: 0 });
    const m = marques.get(marque);
    m.total++;
    for (const u of universDe(categorie, metier.univers)) m[u] = (m[u] || 0) + 1;
  }
  return { total: premiere.total, marques: [...marques.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr")) };
}

export default async (req) => {
  try {
    const params = new URL(req.url).searchParams;
    return params.get("vue") === "marques" ? enCache(await listerMarques(), 600) : enCache(await lister(params), 60);
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("catalogue :", err);
    return json({ error: "Le catalogue est momentanément indisponible." }, 502);
  }
};

export const config = {
  path: "/api/catalogue",
  method: "GET",
  rateLimit: { windowLimit: 180, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
