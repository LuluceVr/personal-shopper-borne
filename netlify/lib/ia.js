/* Appel aux modèles de langage (OpenRouter), avec une réponse JSON conforme au schéma demandé. */
import { env } from "./commun.js";
import { MODELE_DEFAUT } from "./metier.js";

export const objet = (properties) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false
});

export async function interrogerIA({ model, temperature, max_tokens, messages, nom, schema }) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("OPENROUTER_API_KEY")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model, temperature, max_tokens, messages,
      response_format: { type: "json_schema", json_schema: { name: nom, strict: true, schema } }
    }),
    signal: AbortSignal.timeout(20000)
  });
  /* Modèle choisi dans l'administration mais retiré ou refusé par OpenRouter : la borne répond avec celui d'origine. */
  if ([400, 402, 403, 404].includes(res.status) && model !== MODELE_DEFAUT) {
    console.error(`Modèle ${model} refusé (${res.status}), retour à ${MODELE_DEFAUT}`);
    return interrogerIA({ model: MODELE_DEFAUT, temperature, max_tokens, messages, nom, schema });
  }
  if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.choices[0].message.content);
}
