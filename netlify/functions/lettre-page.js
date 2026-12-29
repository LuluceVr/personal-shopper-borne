import { getStore } from "@netlify/blobs";
import { COFFRE, codeValide, expiree, pageAbsente, pageLettre } from "../lib/lettre.js";
import { lireLangue } from "../lib/regles.js";

/* /s/<code> : la lettre. /s/<code>/articles : les articles et le mot du vendeur. /s/<code>/effacer : effacement. */
const html = (corps, status = 200) => new Response(corps, {
  status,
  headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  }
});

export default async (req, context) => {
  const langueVisiteur = lireLangue((req.headers.get("accept-language") || "").slice(0, 2).toLowerCase());
  const { code, vue } = context.params;
  if (!codeValide(code) || expiree(code) || (vue && !["articles", "effacer"].includes(vue))) return html(pageAbsente(langueVisiteur), 404);
  try {
    const coffre = getStore({ name: COFFRE, consistency: "strong" });
    const lettre = await coffre.get(code, { type: "json" });
    if (!lettre) return html(pageAbsente(langueVisiteur), 404);
    if (vue === "effacer") {
      if (req.method !== "POST") return Response.redirect(new URL(`/s/${code}/articles`, req.url), 303);
      await coffre.delete(code);
      return html(pageAbsente(lettre.langue, true));
    }
    return html(pageLettre(lettre, code, vue === "articles" ? 2 : 1));
  } catch (err) {
    console.error("lettre-page :", err);
    return html(pageAbsente(langueVisiteur), 502);
  }
};

export const config = {
  path: ["/s/:code", "/s/:code/:vue"],
  method: ["GET", "POST"],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
