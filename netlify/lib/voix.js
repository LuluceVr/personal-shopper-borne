import { env } from "./commun.js";

/* Lit un texte avec la voix choisie dans l'administration. Rend du MP3 en base64. */
export async function lireAVoixHaute(texte, voix) {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "tts-1", voice: voix, speed: 0.98, input: texte.replace(/[*_#⚠️]/gu, "").slice(0, 3000) }),
    signal: AbortSignal.timeout(25000)
  });
  if (!res.ok) throw new Error(`OpenAI voix ${res.status}`);
  return Buffer.from(await res.arrayBuffer()).toString("base64");
}
