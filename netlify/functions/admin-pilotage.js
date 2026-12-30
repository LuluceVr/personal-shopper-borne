import { eq } from "drizzle-orm";
import { db, configAgent, reglesMetier } from "../../db/index.js";
import { ErreurPublique, nettoyer, supabase } from "../lib/commun.js";
import { ICONES_ENVIES, lireIdentite, traduire } from "../lib/identite.js";
import { chargerMetier, etatRegle, MODELE_DEFAUT, oublierMetier, REGLES_ORIGINE, ROLE_DEFAUT, TON_DEFAUT, VOIX, VOIX_DEFAUT } from "../lib/metier.js";
import { imaginerRegles, lireRegle } from "../lib/pilotage.js";
import { apiAdmin } from "../lib/session.js";
import { resumer } from "../lib/statistiques.js";
import { UNIVERS } from "../lib/univers.js";
import { lireAVoixHaute } from "../lib/voix.js";

const PERIODES = [7, 30, 90, 365];

/* Première ouverture : la ligne d'identité et les règles permanentes d'origine sont créées ensemble, une seule fois. */
async function preparerBase() {
  await db.transaction(async (tx) => {
    const creee = await tx.insert(configAgent).values({ id: 1 }).onConflictDoNothing().returning({ id: configAgent.id });
    if (creee.length) await tx.insert(reglesMetier).values(REGLES_ORIGINE);
  });
}

async function lireTout() {
  await preparerBase();
  const [[config], regles] = await Promise.all([db.select().from(configAgent).limit(1), db.select().from(reglesMetier).orderBy(reglesMetier.id)]);
  return { config, regles: regles.map((r) => ({ ...r, etat: etatRegle(r) })) };
}

/* Modèles OpenRouter capables de rendre la réponse structurée dont la borne a besoin. */
async function listerModeles() {
  const res = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
  const { data } = await res.json();
  return data.filter((m) => m.supported_parameters?.includes("structured_outputs") && m.supported_parameters.includes("temperature"))
    .map((m) => ({ id: m.id, nom: m.name, prix: Number(m.pricing?.completion) * 1e6 || 0 }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/* Rayons présents dans le catalogue, pour composer un univers sans connaître la base par cœur. */
async function listerRayons() {
  const lire = (offset, options) => supabase(`products?select=categorie&categorie=not.is.null&order=id&limit=1000&offset=${offset}`, options);
  const premiere = await lire(0, { headers: { Prefer: "count=exact" } });
  const suites = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(premiere.total / 1000) - 1) }, (_, i) => lire((i + 1) * 1000)));
  const rayons = new Map();
  for (const { categorie } of [premiere, ...suites].flatMap((r) => r.data)) {
    for (const r of new Set(categorie.split("|").map((x) => x.trim()).filter(Boolean))) rayons.set(r, (rayons.get(r) || 0) + 1);
  }
  return [...rayons].map(([rayon, nombre]) => ({ rayon, nom: nettoyer(rayon), nombre })).sort((a, b) => b.nombre - a.nombre);
}

async function enregistrerIdentite(source) {
  const config = lireIdentite(source || {});
  if (config.modeleLlm && config.modeleLlm !== MODELE_DEFAUT) {
    const modeles = await listerModeles().catch(() => null); /* OpenRouter muet : la borne saura revenir au modèle d'origine */
    if (modeles && !modeles.some((m) => m.id === config.modeleLlm)) {
      throw new ErreurPublique(`« ${config.modeleLlm} » n'existe pas chez OpenRouter ou ne sait pas rendre de réponse structurée. Choisissez un modèle de la liste.`);
    }
  }
  await preparerBase();
  const [ancienne] = await db.select({ traductions: configAgent.traductions }).from(configAgent).limit(1);
  const traductions = await traduire(config, ancienne?.traductions);
  const [ligne] = await db.update(configAgent).set({ ...config, traductions, majLe: new Date() }).where(eq(configAgent.id, 1)).returning();
  oublierMetier();
  const aTraduire = config.role || config.messageAccueil || config.univers || config.envies;
  return { config: ligne, traduit: !aTraduire || !!traductions };
}

async function traiter({ req, corps, params }) {
  if (req.method === "GET") {
    const vue = params.get("vue");
    if (vue === "stats") {
      const jours = Number(params.get("jours"));
      return resumer(PERIODES.includes(jours) ? jours : 30);
    }
    if (vue === "identite") {
      return {
        ...(await lireTout()), voix: VOIX, icones: ICONES_ENVIES,
        origine: { role: ROLE_DEFAUT, ton: TON_DEFAUT, modeleLlm: MODELE_DEFAUT, voix: VOIX_DEFAUT, univers: UNIVERS }
      };
    }
    if (vue === "modeles") return { modeles: await listerModeles() };
    if (vue === "rayons") return { rayons: await listerRayons() };
    throw new ErreurPublique("Vue inconnue.");
  }

  const id = params.get("id");
  if (["PATCH", "DELETE"].includes(req.method) && !/^\d{1,9}$/.test(id || "")) throw new ErreurPublique("Identifiant invalide.");
  if (req.method === "DELETE") {
    const [supprimee] = await db.delete(reglesMetier).where(eq(reglesMetier.id, Number(id))).returning({ id: reglesMetier.id });
    if (!supprimee) throw new ErreurPublique("Règle introuvable.", 404);
    oublierMetier();
    return { id: supprimee.id };
  }
  if (req.method === "PATCH") {
    const [regle] = await db.update(reglesMetier).set({ ...lireRegle(corps.regle), majLe: new Date() }).where(eq(reglesMetier.id, Number(id))).returning();
    if (!regle) throw new ErreurPublique("Règle introuvable.", 404);
    oublierMetier();
    return { regle: { ...regle, etat: etatRegle(regle) } };
  }

  if (corps.action === "identite") return enregistrerIdentite(corps.config);
  if (corps.action === "regle") {
    const [regle] = await db.insert(reglesMetier).values({ ...lireRegle(corps.regle), origine: "admin" }).returning();
    oublierMetier();
    return { regle: { ...regle, etat: etatRegle(regle) } };
  }
  if (corps.action === "suggerer") {
    const [{ regles }, stats, metier] = await Promise.all([lireTout(), resumer(90).catch(() => null), chargerMetier()]);
    const idees = await imaginerRegles({ metier, regles, stats, demande: corps.demande });
    if (!idees.length) throw new ErreurPublique("L'IA n'a rien proposé d'utilisable. Précisez votre souhait et réessayez.", 502);
    const creees = await db.insert(reglesMetier).values(idees).returning();
    return { regles: creees.map((r) => ({ ...r, etat: etatRegle(r) })) };
  }
  if (corps.action === "voix") {
    if (!VOIX.includes(corps.voix)) throw new ErreurPublique("Cette voix n'existe pas.");
    return { audioBase64: await lireAVoixHaute("Bienvenue dans notre boutique ! Dites-moi votre envie, je vous guide avec plaisir.", corps.voix) };
  }
  throw new ErreurPublique("Action inconnue.");
}

export default apiAdmin("admin-pilotage", traiter, "Le pilotage est momentanément indisponible. Réessayez.");

export const config = {
  path: "/api/admin-pilotage",
  method: ["GET", "POST", "PATCH", "DELETE"],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
