/* Accès partagés : variables d'environnement, Supabase (PostgREST) et embeddings OpenAI. */

export const COLONNES_PRODUIT =
  "id,sku_base,marque,modele,categorie,sens_associe,mode_stimulation,profil_et_age,niveau_experience,compatibilite_soin,prix_conseille_eur,description_courte,url_image,stock";

export class ErreurPublique extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/* Avec `netlify dev --offline-env`, les valeurs viennent du fichier .env local. */
export function env(nom) {
  const valeur = process.env[nom]?.trim();
  if (!valeur) throw new ErreurPublique(`Configuration incomplète : la variable ${nom} est absente.`, 503);
  return valeur;
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/* Base au repos : la première recherche par le sens relit tout le catalogue et peut dépasser la limite de Supabase (57014).
   Elle a déjà réchauffé la mémoire : la seconde aboutit. Les écritures ne sont jamais rejouées. */
export async function supabase(chemin, options = {}) {
  try {
    return await interrogerSupabase(chemin, options);
  } catch (err) {
    const lecture = !options.method || options.method === "GET" || chemin.startsWith("rpc/match_");
    if (err.code !== "57014" || !lecture) throw err;
    return interrogerSupabase(chemin, options);
  }
}

async function interrogerSupabase(chemin, { method = "GET", body, headers = {} } = {}) {
  const base = env("SUPABASE_URL").replace(/\/+$/, "");
  const cle = env("SUPABASE_SERVICE_ROLE_KEY");
  const res = await fetch(`${base}/rest/v1/${chemin}`, {
    method,
    headers: {
      apikey: cle,
      Authorization: `Bearer ${cle}`,
      "Content-Type": "application/json",
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const texte = await res.text();
  const data = texte ? JSON.parse(texte) : null;
  if (!res.ok) {
    const erreur = new Error(`Supabase ${res.status} : ${data?.message || "erreur inconnue"}`);
    erreur.code = data?.code;
    throw erreur;
  }
  const total = Number(res.headers.get("content-range")?.split("/")[1]);
  return { data, total: Number.isFinite(total) ? total : null };
}

export async function embeddings(textes) {
  if (!textes.length) return [];
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("OPENAI_API_KEY")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
      input: textes.map((t) => t.slice(0, 8000) || "-")
    }),
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error(`OpenAI embeddings ${res.status}`);
  const { data } = await res.json();
  return data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

const ENTITES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", laquo: "«", raquo: "»",
  hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", deg: "°", reg: "®",
  trade: "™", copy: "©", eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â",
  ccedil: "ç", ocirc: "ô", ouml: "ö", icirc: "î", iuml: "ï", ugrave: "ù", ucirc: "û", uuml: "ü",
  oelig: "œ", Eacute: "É", Egrave: "È", Ecirc: "Ê", Agrave: "À", Ccedil: "Ç"
};

function decoderUneFois(texte) {
  return texte.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (brut, code) => {
    if (code[0] !== "#") return ENTITES[code] ?? ENTITES[code.toLowerCase()] ?? brut;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : brut;
  });
}

/* Répète le décodage : les exports contiennent parfois des entités encodées deux fois (&amp;#39;). */
export function nettoyer(valeur) {
  let texte = String(valeur ?? "");
  for (let i = 0; i < 3; i++) {
    const suivant = decoderUneFois(texte);
    if (suivant === texte) break;
    texte = suivant;
  }
  /* Accents UTF-8 relus en latin-1 par le fournisseur : « PARFUMÃ\u0089E » → « PARFUMÉE ». */
  texte = texte.replace(/Ã([\u0080-\u00bf])/g, (_, c) => String.fromCharCode(c.charCodeAt(0) + 0x40));
  texte = texte.replace(/\u008c/g, "Œ").replace(/\u009c/g, "œ");
  return texte.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
}

/* ================= POPPERS : RÈGLES DE SÉCURITÉ COMMUNES ================= */
export const AVERTISSEMENT_POPPERS =
  "Poppers : à inhaler uniquement, jamais à avaler, loin de toute flamme. Ne jamais associer à un médicament contre les troubles de l'érection ni à un traitement cardiaque.";

export const parleDePoppers = (texte) => /popper|nitrite/i.test(String(texte ?? ""));

export const estPoppers = (p) => parleDePoppers(`${p.categorie} ${p.modele} ${p.description_courte}`);
