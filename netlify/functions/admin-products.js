import { createHmac, timingSafeEqual } from "node:crypto";
import { env, json, supabase, embeddings, nettoyer, COLONNES_PRODUIT, ErreurPublique } from "../lib/commun.js";

const TAILLE_LOT = 50;
const TAILLE_PAGE = 50;
const DUREE_SESSION_MS = 8 * 60 * 60 * 1000;
const CHAMPS_TEXTE = [
  "sku_base", "marque", "modele", "categorie", "sens_associe", "mode_stimulation", "profil_et_age",
  "niveau_experience", "compatibilite_soin", "description_courte", "url_image"
];

/* ================= SESSION ================= */
const hmac = (texte) => createHmac("sha256", env("ADMIN_PASSWORD")).update(texte).digest("hex");
const egal = (a, b) => {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && timingSafeEqual(x, y);
};

function ouvrirSession(motDePasse) {
  /* Comparaison des empreintes : durée constante, quelle que soit la longueur saisie. */
  if (!egal(hmac(`mdp:${motDePasse ?? ""}`), hmac(`mdp:${env("ADMIN_PASSWORD")}`))) {
    throw new ErreurPublique("Mot de passe incorrect.", 401);
  }
  const expire = Date.now() + DUREE_SESSION_MS;
  return { token: `${expire}.${hmac(`session:${expire}`)}` };
}

function verifierSession(req) {
  const [expire, signature] = (req.headers.get("authorization") || "").replace(/^Bearer /, "").split(".");
  if (!signature || !(Number(expire) > Date.now()) || !egal(signature, hmac(`session:${expire}`))) {
    throw new ErreurPublique("Session expirée, reconnectez-vous.", 401);
  }
}

/* ================= FICHES PRODUIT ================= */
function lirePrix(valeur) {
  const texte = nettoyer(valeur).replace(/[€\s]|eur(os?)?/gi, "").replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "");
  const prix = Number(texte);
  if (!texte || !Number.isFinite(prix) || prix < 0) throw new ErreurPublique(`prix invalide (« ${valeur ?? ""} »)`);
  return Math.round(prix * 100) / 100;
}

function lireStock(valeur) {
  const stock = Number(String(valeur).trim());
  if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) throw new ErreurPublique(`stock invalide (« ${valeur} »)`);
  return stock;
}

/* partiel = import : une colonne absente du fichier laisse la valeur en base intacte. */
function lireProduit(source, { partiel = false } = {}) {
  const p = {};
  for (const champ of CHAMPS_TEXTE) {
    if (source[champ] === undefined && partiel) continue;
    p[champ] = nettoyer(source[champ]) || null;
  }
  for (const champ of ["sku_base", "marque", "modele"]) {
    if (!p[champ]) throw new ErreurPublique(`${champ} manquant`);
  }
  if (p.url_image && !/^https?:\/\//i.test(p.url_image)) throw new ErreurPublique("url_image doit commencer par http");
  p.prix_conseille_eur = lirePrix(source.prix_conseille_eur);
  if (source.stock !== undefined && String(source.stock).trim() !== "") p.stock = lireStock(source.stock);
  p.updated_at = new Date().toISOString();
  return p;
}

const texteEmbedding = (p) => [
  `${p.marque} - ${p.modele}`,
  p.categorie && `Rayon : ${p.categorie}`,
  p.description_courte,
  p.sens_associe && `Sens : ${p.sens_associe}`,
  p.mode_stimulation && `Stimulation : ${p.mode_stimulation}`,
  p.profil_et_age && `Profil : ${p.profil_et_age}`,
  p.niveau_experience && `Expérience : ${p.niveau_experience}`,
  p.compatibilite_soin && `Compatibilité et soin : ${p.compatibilite_soin}`
].filter(Boolean).join("\n");

/* « Rayon A » + « Rayon B » → « Rayon A | Rayon B » : l'article reste trouvable dans chacun de ses rayons. */
function fusionnerRayons(...valeurs) {
  const rayons = new Map();
  for (const r of valeurs.flatMap((v) => (v || "").split("|"))) {
    if (r.trim()) rayons.set(r.trim().toLowerCase(), r.trim());
  }
  return [...rayons.values()].join(" | ") || null;
}

const traduireErreur = (err) => {
  if (err.code === "23505") return new ErreurPublique("Ce SKU existe déjà dans le catalogue.", 409);
  if (err.code === "23514") return new ErreurPublique("La base refuse une valeur de cet envoi (contrainte non respectée).", 422);
  return err;
};

/* ================= IMPORTS (LOTS DE 50) ================= */
async function importerProduits(lignes) {
  const erreurs = [];
  const parSku = new Map();
  for (const { ligne, ...source } of lignes) {
    try {
      const p = lireProduit(source, { partiel: true });
      const doublon = parSku.get(p.sku_base);
      if (doublon) p.categorie = fusionnerRayons(doublon.categorie, p.categorie);
      parSku.set(p.sku_base, { ...doublon, ...p });
    } catch (err) {
      if (!(err instanceof ErreurPublique)) throw err;
      erreurs.push({ ligne, message: err.message });
    }
  }
  const produits = [...parSku.values()];
  if (!produits.length) return { crees: 0, misAJour: 0, erreurs };

  const liste = produits.map((p) => `"${p.sku_base.replace(/["\\]/g, "\\$&")}"`).join(",");
  const { data: existants } = await supabase(
    `products?select=${COLONNES_PRODUIT}&sku_base=in.(${encodeURIComponent(liste)})`);
  const enBase = new Map(existants.map((p) => [p.sku_base, p]));
  for (const p of produits) p.categorie = fusionnerRayons(enBase.get(p.sku_base)?.categorie, p.categorie);

  const vecteurs = await embeddings(produits.map((p) => texteEmbedding({ ...enBase.get(p.sku_base), ...p })));
  produits.forEach((p, i) => { p.embedding = JSON.stringify(vecteurs[i]); });

  /* PostgREST exige les mêmes colonnes dans tout un envoi : on regroupe par colonnes fournies. */
  const envois = new Map();
  for (const p of produits) {
    const cle = Object.keys(p).sort().join();
    envois.set(cle, [...(envois.get(cle) || []), p]);
  }
  for (const lot of envois.values()) {
    await supabase("products?on_conflict=sku_base", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: lot
    });
  }
  const misAJour = produits.filter((p) => enBase.has(p.sku_base)).length;
  return { crees: produits.length - misAJour, misAJour, erreurs };
}

/* Guides et inspirations : une ligne déjà présente à l'identique est ignorée, l'import peut être relancé. */
async function importerTextes(lignes, { table, lire, cle, vectoriser }) {
  const erreurs = [];
  const { data: existants } = await supabase(`${table}?select=${Object.keys(cle).join(",")}&limit=5000`);
  const signature = (o) => Object.keys(cle).map((k) => o[k]).join("\u0000");
  const connus = new Set(existants.map(signature));
  const nouveaux = [];
  let ignores = 0;
  for (const { ligne, ...source } of lignes) {
    try {
      for (const o of lire(source)) {
        if (connus.has(signature(o))) { ignores++; continue; }
        connus.add(signature(o));
        nouveaux.push(o);
      }
    } catch (err) {
      if (!(err instanceof ErreurPublique)) throw err;
      erreurs.push({ ligne, message: err.message });
    }
  }
  if (nouveaux.length) {
    if (vectoriser) {
      const vecteurs = await embeddings(nouveaux.map(vectoriser));
      nouveaux.forEach((o, i) => { o.embedding = JSON.stringify(vecteurs[i]); });
    }
    await supabase(table, { method: "POST", headers: { Prefer: "return=minimal" }, body: nouveaux });
  }
  return { crees: nouveaux.length, misAJour: 0, ignores, erreurs };
}

const IMPORTS = {
  products: importerProduits,
  guides_experts: (lignes) => importerTextes(lignes, {
    table: "guides_experts",
    cle: { titre: 1, contenu: 1 },
    vectoriser: (g) => `${g.titre}\n${g.theme || ""}\n${g.contenu}`,
    lire: (s) => {
      const g = { titre: nettoyer(s.titre), theme: nettoyer(s.theme) || null, contenu: nettoyer(s.contenu) };
      if (!g.titre || !g.contenu) throw new ErreurPublique("titre ou contenu manquant");
      return [g];
    }
  }),
  inspirations: (lignes) => importerTextes(lignes, {
    table: "inspirations",
    cle: { mode: 1, niveau: 1, texte: 1 },
    lire: (s) => {
      const brut = nettoyer(s.mode).toLowerCase();
      const solo = brut.includes("solo");
      const duo = /duo|couple/.test(brut);
      const i = {
        niveau: Number(nettoyer(s.niveau).replace(/^niveau\s*/i, "")),
        texte: nettoyer(s.texte)
      };
      if (!solo && !duo) throw new ErreurPublique("mode inconnu (Solo ou Duo attendu)");
      if (!Number.isInteger(i.niveau) || i.niveau < 1 || i.niveau > 5) throw new ErreurPublique("niveau hors de 1 à 5");
      if (!i.texte) throw new ErreurPublique("texte manquant");
      /* La base n'accepte que « Solo » ou « Duo » : une idée mixte est enregistrée dans les deux modes. */
      return [solo && "Solo", duo && "Duo"].filter(Boolean).map((mode) => ({ mode, ...i }));
    }
  })
};

/* ================= ROUTES ================= */
async function lister(url) {
  const page = Math.max(1, Math.trunc(Number(url.searchParams.get("page"))) || 1);
  const mots = (url.searchParams.get("q") || "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 6);
  const params = new URLSearchParams({
    select: `${COLONNES_PRODUIT},updated_at`,
    order: "marque,modele,id",
    limit: String(TAILLE_PAGE),
    offset: String((page - 1) * TAILLE_PAGE)
  });
  if (mots.length) {
    const conditions = mots.map((mot) => {
      const motif = `"*${mot.replace(/["\\]/g, "\\$&")}*"`;
      return `or(${["sku_base", "marque", "modele"].map((c) => `${c}.ilike.${motif}`).join(",")})`;
    });
    params.set("and", `(${conditions.join(",")})`);
  }
  if (url.searchParams.get("rupture") === "1") params.set("stock", "lte.0");
  const { data, total } = await supabase(`products?${params}`, { headers: { Prefer: "count=exact" } });
  return { products: data, total, page, pages: Math.max(1, Math.ceil(total / TAILLE_PAGE)) };
}

const compter = async (table) =>
  (await supabase(`${table}?select=id&limit=1`, { headers: { Prefer: "count=exact" } })).total;

async function enregistrer(source, id) {
  const p = lireProduit(source);
  p.embedding = JSON.stringify((await embeddings([texteEmbedding(p)]))[0]);
  const { data } = await supabase(`products?select=${COLONNES_PRODUIT}${id ? `&id=eq.${id}` : ""}`, {
    method: id ? "PATCH" : "POST",
    headers: { Prefer: "return=representation" },
    body: p
  });
  if (!data.length) throw new ErreurPublique("Article introuvable.", 404);
  return { product: data[0] };
}

async function traiter(req) {
  const url = new URL(req.url);
  const corps = ["POST", "PATCH"].includes(req.method) ? await req.json().catch(() => null) : null;
  if (corps === null && ["POST", "PATCH"].includes(req.method)) throw new ErreurPublique("Requête illisible.");

  if (req.method === "POST" && corps.action === "login") return ouvrirSession(corps.password);
  verifierSession(req);

  const id = url.searchParams.get("id");
  if (["PATCH", "DELETE"].includes(req.method) && !/^\d+$/.test(id || "")) throw new ErreurPublique("Identifiant invalide.");

  if (req.method === "GET") {
    if (url.searchParams.has("stats")) {
      const [products, guides_experts, inspirations] = await Promise.all(Object.keys(IMPORTS).map(compter));
      return { stats: { products, guides_experts, inspirations } };
    }
    return lister(url);
  }
  if (req.method === "POST" && corps.action === "import") {
    const importer = Object.hasOwn(IMPORTS, corps.type) && IMPORTS[corps.type];
    if (!importer) throw new ErreurPublique("Type d'import inconnu.");
    if (!Array.isArray(corps.rows) || !corps.rows.length || corps.rows.length > TAILLE_LOT) {
      throw new ErreurPublique(`Un lot contient de 1 à ${TAILLE_LOT} lignes.`);
    }
    return importer(corps.rows);
  }
  if (req.method === "POST" && corps.action === "create") return enregistrer(corps.product || {});
  if (req.method === "PATCH") {
    if (corps.product) return enregistrer(corps.product, id);
    const { data } = await supabase(`products?id=eq.${id}&select=id,stock`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: { stock: lireStock(corps.stock), updated_at: new Date().toISOString() }
    });
    if (!data.length) throw new ErreurPublique("Article introuvable.", 404);
    return { product: data[0] };
  }
  if (req.method === "DELETE") {
    const { data } = await supabase(`products?id=eq.${id}&select=sku_base`, {
      method: "DELETE", headers: { Prefer: "return=representation" }
    });
    if (!data.length) throw new ErreurPublique("Article introuvable.", 404);
    return { deleted: data[0].sku_base };
  }
  throw new ErreurPublique("Action inconnue.");
}

export default async (req) => {
  try {
    return json(await traiter(req));
  } catch (brute) {
    const err = traduireErreur(brute);
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("admin-products :", err);
    return json({ error: "Le catalogue est momentanément indisponible. Réessayez." }, 502);
  }
};

export const config = {
  path: "/api/admin-products",
  method: ["GET", "POST", "PATCH", "DELETE"],
  rateLimit: { windowLimit: 180, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
