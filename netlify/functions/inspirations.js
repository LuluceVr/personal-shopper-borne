import { supabase, json, nettoyer, parleDePoppers, AVERTISSEMENT_POPPERS } from "../lib/commun.js";

/* Idées du Test Express. Le tirage au sort se fait sur la borne. */
export default async (req) => {
  const mode = new URL(req.url).searchParams.get("mode");
  if (mode !== "solo" && mode !== "duo") return json({ error: "Mode inconnu." }, 400);

  try {
    const { data } = await supabase(
      `inspirations?select=id,niveau,texte&mode=eq.${mode === "solo" ? "Solo" : "Duo"}&niveau=gte.1&niveau=lte.5&order=niveau,id&limit=1000`
    );
    const inspirations = data.map((i) => ({
      id: i.id,
      niveau: i.niveau,
      texte: nettoyer(i.texte),
      ...(parleDePoppers(i.texte) && { avertissement: AVERTISSEMENT_POPPERS })
    }));
    return json({ inspirations });
  } catch (err) {
    console.error("inspirations :", err);
    return json({ error: "Les idées du test sont momentanément indisponibles." }, 502);
  }
};

export const config = {
  path: "/api/inspirations",
  method: "GET",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
