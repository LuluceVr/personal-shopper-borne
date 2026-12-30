import { embeddings, ErreurPublique, nettoyer, supabase } from "../lib/commun.js";
import { apiAdmin } from "../lib/session.js";

/* Guides experts et inspirations du Test Express : lecture, ajout, correction et suppression à la main. */
const PAR_PAGE = 30;
const TABLES = {
  guides_experts: {
    colonnes: "id,titre,theme,contenu", ordre: "titre,id", cherche: ["titre", "theme", "contenu"],
    async lire(s) {
      const g = { titre: nettoyer(s.titre).slice(0, 200), theme: nettoyer(s.theme).slice(0, 120) || null, contenu: nettoyer(s.contenu).slice(0, 12000) };
      if (!g.titre || !g.contenu) throw new ErreurPublique("Un guide a besoin d'un titre et d'un contenu.");
      const [vecteur] = await embeddings([`${g.titre}\n${g.theme || ""}\n${g.contenu}`]);
      return { ...g, embedding: JSON.stringify(vecteur) };
    }
  },
  inspirations: {
    colonnes: "id,mode,niveau,texte", ordre: "mode,niveau,id", cherche: ["texte"],
    lire(s) {
      const i = { mode: s.mode, niveau: Number(s.niveau), texte: nettoyer(s.texte).slice(0, 2000) };
      if (!["Solo", "Duo"].includes(i.mode)) throw new ErreurPublique("Le mode est Solo ou Duo.");
      if (!Number.isInteger(i.niveau) || i.niveau < 1 || i.niveau > 5) throw new ErreurPublique("Le niveau va de 1 à 5.");
      if (!i.texte) throw new ErreurPublique("Une inspiration a besoin d'un texte.");
      return i;
    }
  }
};

async function traiter({ req, corps, params }) {
  const nom = params.get("table");
  if (!Object.hasOwn(TABLES, nom ?? "")) throw new ErreurPublique("Table inconnue.");
  const table = TABLES[nom], id = params.get("id");

  if (req.method === "GET") {
    const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.get("page"))) || 1));
    const requete = new URLSearchParams({ select: table.colonnes, order: table.ordre, limit: String(PAR_PAGE), offset: String((page - 1) * PAR_PAGE) });
    const mots = (params.get("q") || "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 6);
    if (mots.length) {
      requete.set("and", `(${mots.map((mot) => `or(${table.cherche.map((c) => `${c}.ilike."*${mot.replace(/["\\]/g, "\\$&")}*"`).join(",")})`).join(",")})`);
    }
    const { data, total } = await supabase(`${nom}?${requete}`, { headers: { Prefer: "count=exact" } }).catch((err) => {
      if (err.code === "PGRST103") return { data: [], total: 0 }; /* page au-delà de la fin */
      throw err;
    });
    return { lignes: data, total, page, pages: Math.max(1, Math.ceil(total / PAR_PAGE)) };
  }

  if (req.method !== "POST" && !/^\d+$/.test(id || "")) throw new ErreurPublique("Identifiant invalide.");
  const cible = `${nom}?select=${table.colonnes}${req.method === "POST" ? "" : `&id=eq.${id}`}`;
  const { data } = await supabase(cible, {
    method: req.method,
    headers: { Prefer: "return=representation" },
    body: req.method === "DELETE" ? undefined : await table.lire(corps.ligne || {})
  });
  if (!data.length) throw new ErreurPublique("Texte introuvable : il a peut-être déjà été supprimé.", 404);
  return { ligne: data[0] };
}

export default apiAdmin("admin-textes", traiter, "Les textes sont momentanément indisponibles. Réessayez.");

export const config = {
  path: "/api/admin-textes",
  method: ["GET", "POST", "PATCH", "DELETE"],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
