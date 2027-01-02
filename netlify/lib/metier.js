/* Le « cerveau caméléon » : qui parle, pour quelle boutique et avec quelles règles. Tout vient de la base ;
   un champ vide garde le réglage d'origine, et une base muette n'arrête jamais la borne. */
import { UNIVERS } from "./univers.js";

export const MODELE_DEFAUT = "openai/gpt-4.1-mini";
export const VOIX = ["alloy", "ash", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer"];
export const VOIX_DEFAUT = "onyx";
export const ROLE_DEFAUT = "Conseiller Sensoriel & Personal Shopper";
export const TON_DEFAUT = "Un professeur élégant à lunettes rondes et nœud papillon, chaleureux, complice, rassurant, avec une pointe d'humour. Jamais vulgaire.";
export const LANGUES_TRADUITES = ["en", "es"];

/* Posées dans la base à la première ouverture de l'administration, puis modifiables. */
export const REGLES_ORIGINE = [
  {
    titre: "Compatibilité silicone et eau",
    contenu: "Avec un sextoy, conseille uniquement un lubrifiant à base d'eau, jamais de silicone, et un nettoyant adapté. Explique-le en une phrase simple."
  },
  {
    titre: "Protocole de sécurité poppers",
    contenu: "Avant de proposer un flacon, explique simplement les molécules. Si le client t'interroge sur les précautions : à inhaler uniquement, loin de toute flamme, jamais avec un médicament de l'érection ni un traitement cardiaque."
  },
  {
    titre: "Optimisation du panier",
    contenu: "Pour chaque article principal, propose au plus un complément utile (soin, entretien ou ambiance), sans insister et sans dépasser le budget annoncé."
  }
].map((r) => ({ ...r, type: "permanente", statut: "actif", dateDebut: null, dateFin: null, origine: "admin" }));

/* La boutique est en France : une règle qui finit le 14 février s'arrête à minuit, heure de Paris. */
export const jourParis = (maintenant = Date.now()) => new Date(maintenant).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/* Ce que devient une règle un jour donné. Calculé à chaque lecture : aucune tâche à lancer pour la désactiver. */
export function etatRegle(regle, jour = jourParis()) {
  if (regle.type === "ephemere" && regle.dateFin < jour) return "terminee";
  if (regle.statut !== "actif") return "en_attente";
  return regle.type === "ephemere" && regle.dateDebut > jour ? "programmee" : "active";
}
export const reglesActives = (regles, jour = jourParis()) => regles.filter((r) => etatRegle(r, jour) === "active");

/* Univers du catalogue : ceux de la base, sinon les cinq d'origine (traduits sur la borne). */
const universOrigine = Object.entries(UNIVERS).map(([cle, rayons]) => ({ cle, nom: null, rayons }));

export function preparerMetier(config, regles, jour = jourParis()) {
  const c = config || {};
  const actives = reglesActives(config || regles?.length ? regles : REGLES_ORIGINE, jour);
  return {
    config: c,
    /* Rayons personnalisés = autre métier : les consignes propres au love shop ne s'appliquent plus. */
    origine: !c.rayonsIa?.length,
    enseigne: c.enseigne || "",
    role: c.role || ROLE_DEFAUT,
    ton: c.ton || TON_DEFAUT,
    contexte: c.contexteMetier || "",
    modele: c.modeleLlm || MODELE_DEFAUT,
    voix: VOIX.includes(c.voix) ? c.voix : VOIX_DEFAUT,
    rayons: c.rayonsIa || null,
    univers: c.univers?.length ? c.univers : universOrigine,
    permanentes: actives.filter((r) => r.type === "permanente"),
    ephemeres: actives.filter((r) => r.type === "ephemere")
  };
}

const DUREE_CACHE_MS = 15000; /* un changement dans l'administration est pris en compte en moins de 15 secondes */
let cache = { expire: 0, config: null, regles: [] };

const delai = (promesse, ms) => {
  let minuterie;
  const limite = new Promise((_, non) => { minuterie = setTimeout(() => non(new Error("la base ne répond pas")), ms); });
  return Promise.race([promesse, limite]).finally(() => clearTimeout(minuterie));
};

async function lire() {
  const { db, configAgent, reglesMetier } = await import("../../db/index.js");
  const [[config], regles] = await Promise.all([db.select().from(configAgent).limit(1), db.select().from(reglesMetier).orderBy(reglesMetier.id)]);
  return { config: config || null, regles };
}

export async function chargerMetier() {
  if (cache.expire < Date.now()) {
    try {
      cache = { ...(await delai(lire(), 3000)), expire: Date.now() + DUREE_CACHE_MS };
    } catch (err) {
      /* Dernière identité connue, sinon les réglages d'origine */
      console.error("Identité de la boutique illisible :", err.message);
      cache.expire = Date.now() + DUREE_CACHE_MS;
    }
  }
  return preparerMetier(cache.config, cache.regles);
}
export const oublierMetier = () => { cache.expire = 0; };
