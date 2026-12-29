import { getStore } from "@netlify/blobs";
import { supabase, json, nettoyer, ErreurPublique } from "../lib/commun.js";
import { produitsParSku } from "../lib/catalogue.js";
import { estPoppers, lireLangue, nomLisible, parleDePoppers, texteSecurite } from "../lib/regles.js";
import { articleLettre, COFFRE, nombreMots, nouveauCode, signatureValide } from "../lib/lettre.js";

/* Enregistre la lettre que le client emporte et rend son adresse courte, que la borne dessine en QR code.
   Seuls un texte signé par le conseiller et des idées lues dans la base peuvent être publiés. */

async function lireTexte(corps, langue) {
  if (corps.scenario) {
    const { texte, signature } = corps.scenario;
    if (typeof texte !== "string" || !texte || texte.length > 20000 || !signatureValide(texte, signature)) {
      throw new ErreurPublique("Scénario non reconnu.", 403);
    }
    return { genre: "scenario", texte };
  }
  const ids = (Array.isArray(corps.idees) ? corps.idees : []).filter((i) => /^[\w-]{1,40}$/.test(String(i))).slice(0, 5).map(String);
  if (!ids.length) throw new ErreurPublique("Rien à écrire.");
  const { data } = await supabase(`inspirations?select=id,texte&id=in.(${ids.join(",")})`);
  const parId = new Map(data.map((i) => [String(i.id), nettoyer(i.texte)]));
  const idees = ids.map((id) => parId.get(id)).filter(Boolean).map((t) => t.replace(/\s*\n+\s*/g, " "));
  if (!idees.length) throw new ErreurPublique("Idées introuvables.", 404);
  if (idees.some(parleDePoppers)) idees.push(texteSecurite(langue));
  return { genre: "idees", texte: idees.join("\n") };
}

export default async (req) => {
  try {
    const corps = await req.json().catch(() => null);
    if (!corps || typeof corps !== "object") throw new ErreurPublique("Requête illisible.");
    const langue = lireLangue(corps.langue);
    const lignes = (Array.isArray(corps.articles) ? corps.articles : [])
      .filter((l) => typeof l?.sku_base === "string" && l.sku_base && l.sku_base.length <= 80).slice(0, 50);
    const [contenu, produits] = await Promise.all([lireTexte(corps, langue), produitsParSku(lignes.map((l) => l.sku_base))]);
    const articles = lignes.filter((l) => produits.has(l.sku_base)).map((l) => {
      const p = produits.get(l.sku_base);
      return articleLettre(p, Math.min(99, Math.max(1, Math.trunc(l.quantite) || 1)), nomLisible(p), estPoppers(p));
    });
    const code = nouveauCode();
    await getStore({ name: COFFRE, consistency: "strong" })
      .setJSON(code, { langue, ...contenu, articles, mot: Math.floor(Math.random() * nombreMots) });
    return json({ url: `${new URL(req.url).origin}/s/${code}` });
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("lettre :", err);
    return json({ error: "La lettre n'a pas pu être enregistrée." }, 502);
  }
};

export const config = {
  path: "/api/lettre",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
