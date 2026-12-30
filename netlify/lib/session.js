/* Session de l'administration, commune à toutes ses API : un jeton signé, valable huit heures. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { env, ErreurPublique, json } from "./commun.js";

const DUREE_SESSION_MS = 8 * 60 * 60 * 1000;

const hmac = (texte) => createHmac("sha256", env("ADMIN_PASSWORD")).update(texte).digest("hex");
const egal = (a, b) => {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && timingSafeEqual(x, y);
};

export function ouvrirSession(motDePasse) {
  /* Comparaison des empreintes : durée constante, quelle que soit la longueur saisie. */
  if (!egal(hmac(`mdp:${motDePasse ?? ""}`), hmac(`mdp:${env("ADMIN_PASSWORD")}`))) {
    throw new ErreurPublique("Mot de passe incorrect.", 401);
  }
  const expire = Date.now() + DUREE_SESSION_MS;
  return { token: `${expire}.${hmac(`session:${expire}`)}` };
}

export function verifierSession(req) {
  const [expire, signature] = (req.headers.get("authorization") || "").replace(/^Bearer /, "").split(".");
  if (!signature || !(Number(expire) > Date.now()) || !egal(signature, hmac(`session:${expire}`))) {
    throw new ErreurPublique("Session expirée, reconnectez-vous.", 401);
  }
}

/* Enveloppe d'une API d'administration : session vérifiée, corps lu, erreurs traduites. */
export const apiAdmin = (nom, traiter, panne) => async (req) => {
  try {
    verifierSession(req);
    let corps = null;
    if (["POST", "PATCH"].includes(req.method)) {
      corps = await req.json().catch(() => null);
      if (!corps || typeof corps !== "object") throw new ErreurPublique("Requête illisible.");
    }
    return json(await traiter({ req, corps, params: new URL(req.url).searchParams }));
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error(`${nom} :`, err);
    return json({ error: panne }, 502);
  }
};
