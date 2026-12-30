import { json, nettoyer, ErreurPublique } from "../lib/commun.js";
import { produitsParSku } from "../lib/catalogue.js";
import { interrogerIA, objet } from "../lib/ia.js";
import { chargerMetier } from "../lib/metier.js";
import { promptFiche } from "../lib/prompts.js";
import { estPoppers, lireLangue, verifierReponse } from "../lib/regles.js";

/* Texte de la fiche d'un article : une accroche improvisée à chaque client et un descriptif clair.
   Le catalogue répète presque toujours le nom de l'article en guise de description. */

const NOMS_LANGUES = { fr: "français", en: "anglais", es: "espagnol" };
const SCHEMA_FICHE = objet({
  accroche: { type: "string" },
  descriptif: { type: "string" },
  points: { type: "array", items: { type: "string" } }
});

const rayon = (p) => nettoyer(p.categorie).split("|")[0].split(">").at(-1).trim();

/* Sans l'IA : les informations du catalogue, telles quelles. */
const ficheBrute = (p) => ({
  accroche: "",
  descriptif: "",
  points: [rayon(p), champsFiables(p).stimulation, nettoyer(p.compatibilite_soin)].filter(Boolean)
});

/* Le catalogue remplit certains champs automatiquement, parfois à tort (« vibration », « Femme » sur un anneau
   pour homme) : un champ que le nom et le rayon ne confirment pas n'est pas transmis à l'IA. */
export function champsFiables(p) {
  const identite = nettoyer(`${p.modele} ${p.categorie}`);
  const stimulation = nettoyer(p.mode_stimulation), profil = nettoyer(p.profil_et_age);
  return {
    stimulation: /vibr/i.test(stimulation) && !/vibr|vibe/i.test(identite) ? "" : stimulation,
    /* Sensibilité, sécheresse, 45 ans et plus : à dire par le conseiller si le client en parle, pas à afficher en magasin */
    profil: /\d{2}|s[ée]cheresse|sensib|m[ée]nopause|maturit/i.test(profil) || /femme/i.test(profil) && /p[ée]nis|hommes?\b|gar[çc]ons|cockring|masturbat/i.test(identite) ? "" : profil
  };
}

async function rediger(p, langue) {
  const metier = await chargerMetier();
  const fiche = {
    marque: nettoyer(p.marque), nom: nettoyer(p.modele), categorie: nettoyer(p.categorie),
    description: nettoyer(p.description_courte).slice(0, 600), sens: nettoyer(p.sens_associe),
    ...champsFiables(p),
    niveau: nettoyer(p.niveau_experience), soin: nettoyer(p.compatibilite_soin)
  };
  const ia = await interrogerIA({
    model: metier.modele,
    temperature: 0.9,
    max_tokens: 450,
    nom: "fiche",
    schema: SCHEMA_FICHE,
    messages: [
      { role: "system", content: promptFiche(metier) },
      { role: "user", content: `<fiche>${JSON.stringify(fiche)}</fiche>\nÉcris tout en ${NOMS_LANGUES[langue]}.` }
    ]
  });
  const propre = (texte) => verifierReponse(texte, []).replace(/\*/g, "");
  return {
    accroche: propre(ia.accroche),
    descriptif: propre(ia.descriptif),
    points: ia.points.map(propre).filter(Boolean).slice(0, 4)
  };
}

export default async (req) => {
  try {
    const corps = await req.json().catch(() => null);
    const sku = corps?.sku_base;
    if (typeof sku !== "string" || !sku || sku.length > 80) throw new ErreurPublique("Article attendu.");
    const p = (await produitsParSku([sku])).get(sku);
    if (!p) throw new ErreurPublique("Article introuvable.", 404);
    /* Poppers : aucune mise en scène, seulement les faits. La borne affiche les précautions. */
    /* Article touché dans le catalogue : la navigation libre n'appelle jamais l'IA. */
    if (estPoppers(p) || corps.sansIA === true) return json(ficheBrute(p));
    try {
      return json(await rediger(p, lireLangue(corps.langue)));
    } catch (err) {
      if (err instanceof ErreurPublique) throw err;
      console.error("Fiche sans rédaction :", err);
      return json(ficheBrute(p));
    }
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("fiche :", err);
    return json({ error: "La fiche est momentanément indisponible." }, 502);
  }
};

export const config = {
  path: "/api/fiche",
  method: "POST",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
