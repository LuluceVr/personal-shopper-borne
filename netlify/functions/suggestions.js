import { json, supabase, embeddings, ErreurPublique } from "../lib/commun.js";
import { alterner, chercherMots, produitsParSku } from "../lib/catalogue.js";
import {
  estPoppers, filtrerLubrifiants, lireNumeros, parleDePoppers, poppersInterdits, produitPublic, rayonsEvoques
} from "../lib/regles.js";

/* Bande défilante de la borne : des articles en rayon proches de ce que le client touche, écrit ou garde.
   Aucun modèle de rédaction ici, seulement la recherche par similarité : la réponse arrive avant celle du conseiller. */

const MAX_SUGGESTIONS = 18;
/* En dessous, le rapprochement est du bruit (« bonjour » ressort à 0,34) : la bande en place est conservée. */
const SEUIL_TEXTE = 0.4;
const SEUIL_TEXTE_COURT = 0.5; /* un ou deux mots portent peu de sens : il faut une proximité franche */
const SEUIL_THEME = 0.3;
const MIN_TEXTE = 6;

const THEMES = {
  accueil: [
    "bougie de massage parfumée", "jeu de cartes pour couple", "huile de massage parfumée", "nuisette babydoll en dentelle",
    "stimulateur clitoridien par ondes d'air", "peinture corporelle comestible chocolat", "parfum aux phéromones", "masque vénitien en dentelle"
  ],
  panier: [
    "coffret cadeau romance", "bougie de massage parfumée", "stimulateur clitoridien par ondes d'air", "body en dentelle",
    "vibromasseur de couple télécommandé", "lubrifiant à base d'eau", "jeu de cartes pour couple", "menottes en soie"
  ],
  decouverte: [
    "mini vibromasseur discret", "stimulateur clitoridien par ondes d'air", "lubrifiant doux à base d'eau", "masseur doux silicone",
    "gel de massage sensuel", "boules de geisha"
  ],
  massage: [
    "huile de massage parfumée", "bougie de massage", "gel de massage effet chaleur", "plume caresse chatouilles",
    "parfum d'ambiance sensuel", "wand masseur corps"
  ],
  couple: [
    "vibromasseur pour couple", "jeu de cartes pour couple", "coffret cadeau romance", "menottes en soie",
    "jeu de dés érotique", "nuisette babydoll en dentelle", "peinture corporelle comestible"
  ],
  womanizer: ["Womanizer stimulateur clitoridien", "stimulateur clitoridien par ondes d'air", "Satisfyer stimulateur par ondes de pression"],
  scenario: [
    "masque vénitien en dentelle", "costume déguisement sexy", "menottes en soie", "bandeau pour les yeux",
    "plume caresse chatouilles", "bougie de massage"
  ],
  solo: [
    "stimulateur clitoridien par ondes d'air", "masturbateur homme discret", "bougie de massage parfumée",
    "mini vibromasseur discret", "lubrifiant doux à base d'eau", "huile de massage parfumée"
  ],
  duo: [
    "jeu de cartes pour couple", "vibromasseur de couple télécommandé", "jeu de dés érotique",
    "huile de massage parfumée", "bandeau pour les yeux", "peinture corporelle comestible"
  ]
};

/* « le plus doux », « autre chose » : n'a de sens qu'avec le reste de l'échange, que seul le conseiller connaît. */
const RELATIF = /\b(plus|moins|autres?|pareil|encore|merci|celui|celle|lequel|laquelle|oui|non|more|less|other|another|else|yes|thanks|otra|otro|menos|gracias)\b/i;
const estCourt = (texte) => texte.split(/\s+/).length <= 3;

const listeTextes = (valeur, max, longueur) =>
  (Array.isArray(valeur) ? valeur : []).filter((v) => typeof v === "string" && v).slice(-max).map((v) => v.slice(0, longueur));

function lireDemande(corps) {
  const theme = typeof corps?.theme === "string" && Object.hasOwn(THEMES, corps.theme) ? corps.theme : null;
  const message = typeof corps?.message === "string" ? corps.message.trim().slice(0, 1500) : "";
  if (!theme && !message) throw new ErreurPublique("Thème ou message attendu.");
  return {
    theme, message,
    historique: listeTextes(corps.history, 40, 2000),
    exclus: listeTextes(corps.exclude, 80, 80),
    panier: listeTextes(corps.cart, 50, 80)
  };
}

/* Les thèmes sont fixes : leurs vecteurs ne sont calculés qu'une fois par instance de la fonction. */
const vecteursThemes = new Map();
function vecteursDuTheme(theme) {
  if (!vecteursThemes.has(theme)) {
    const calcul = embeddings(THEMES[theme]);
    vecteursThemes.set(theme, calcul);
    calcul.catch(() => vecteursThemes.delete(theme));
  }
  return vecteursThemes.get(theme);
}

async function proches(embedding, seuil, nombre) {
  const { data } = await supabase("rpc/match_products", {
    method: "POST",
    body: {
      query_embedding: JSON.stringify(embedding), match_threshold: seuil, match_count: nombre,
      filter_categorie: null, max_price: null
    }
  });
  return data.filter((p) => p.stock > 0);
}

function melanger(liste) {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

async function suggerer({ theme, message, historique, exclus, panier }) {
  /* « le 2 », question sur les poppers, souci de santé : rien à suggérer. Le conseiller répond d'abord,
     et lui seul peut ouvrir le rayon poppers, une fois les précautions données. */
  if (!theme && (lireNumeros(message) || parleDePoppers(message) || poppersInterdits([message]))) return [];
  const court = !theme && estCourt(message);
  if (court && RELATIF.test(message)) return [];

  /* Thème + message (idées gardées au Test Express) : ce que le texte évoque, alterné avec le thème. */
  const [vecteurs, articlesPanier, aLaLettre] = await Promise.all([
    Promise.all([message ? embeddings([message]) : [], theme ? vecteursDuTheme(theme) : []]),
    produitsParSku(panier),
    court ? chercherMots(message) : []
  ]);
  const [duTexte, duTheme] = vecteurs;
  const listes = await Promise.all([
    /* « menottes », « womanizer » : la similarité les note trop bas, le mot exact prend le relais. */
    ...duTexte.map(async (v) => [...await proches(v, court ? SEUIL_TEXTE_COURT : SEUIL_TEXTE, 40), ...melanger(aLaLettre)]),
    ...duTheme.map((v) => proches(v, SEUIL_THEME, 12))
  ]);
  const contexte = [...historique, message].join("\n");
  const filtrees = listes.map((liste) => {
    const permis = filtrerLubrifiants(liste, [...articlesPanier.values()], rayonsEvoques(contexte)).filter((p) => !estPoppers(p));
    /* Un thème est proposé sans que le client l'ait demandé : ni article anal ni gadget cru par surprise. */
    return theme ? melanger(permis.filter((p) => !/\banal|prostat|p[ée]nis|vagin|\banus|slut/i.test(`${p.modele} ${p.categorie}`))) : permis;
  });
  const choix = alterner(filtrees, { max: MAX_SUGGESTIONS, exclus: [...exclus, ...panier] });
  return !theme && choix.length < MIN_TEXTE ? [] : choix;
}

export default async (req) => {
  try {
    const demande = lireDemande(await req.json().catch(() => null));
    return json({ products: (await suggerer(demande)).map(produitPublic) });
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("suggestions :", err);
    return json({ error: "Les suggestions sont momentanément indisponibles." }, 502);
  }
};

export const config = {
  path: "/api/suggestions",
  method: "POST",
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
