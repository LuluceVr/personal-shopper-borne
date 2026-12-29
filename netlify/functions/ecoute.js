import { env, json, ErreurPublique } from "../lib/commun.js";
import { lireLangue } from "../lib/regles.js";

/* « Dites-le » : transcrit la phrase dictée au micro. Le son n'est ni enregistré ni journalisé. */

const MODELE_ECOUTE = "gpt-4o-mini-transcribe";
const TAILLE_MAX = 3 * 1024 * 1024;
const FORMATS = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/wav": "wav" };

export default async (req) => {
  try {
    const type = (req.headers.get("content-type") || "").split(";")[0].trim();
    if (!FORMATS[type]) throw new ErreurPublique("Format audio non reconnu.", 415);
    const son = await req.arrayBuffer();
    if (!son.byteLength || son.byteLength > TAILLE_MAX) throw new ErreurPublique("Enregistrement vide ou trop long.", 413);

    const formulaire = new FormData();
    formulaire.set("file", new Blob([son], { type }), `voix.${FORMATS[type]}`);
    formulaire.set("model", MODELE_ECOUTE);
    formulaire.set("language", lireLangue(new URL(req.url).searchParams.get("langue")));
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}` },
      body: formulaire,
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error(`OpenAI transcription ${res.status}`);
    const { text } = await res.json();
    return json({ texte: String(text || "").trim().slice(0, 500) });
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("ecoute :", err);
    return json({ error: "La dictée est momentanément indisponible." }, 502);
  }
};

export const config = {
  path: "/api/ecoute",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
