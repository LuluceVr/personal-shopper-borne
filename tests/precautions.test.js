import test from "node:test";
import assert from "node:assert/strict";
import { pageLettre } from "../netlify/lib/lettre.js";
import { texteRefusPoppers, texteSecurite } from "../netlify/lib/regles.js";

/* La fonction de tchat entière, avec un catalogue et une IA simulés : seuls les appels réseau sont remplacés. */
for (const nom of ["SUPABASE_SERVICE_ROLE_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY"]) process.env[nom] = "cle-de-test";
process.env.SUPABASE_URL = "https://base.test";
const { default: chat } = await import("../netlify/functions/chat.js");

const article = (id, marque, modele, categorie) => ({ id, sku_base: id, marque, modele, categorie, prix_conseille_eur: 15, description_courte: "", url_image: "https://x.test/a.jpg", stock: 9 });
const FLACON = article("F1", "Rush", "ORIGINAL 10 ML", "POPPERS"), HUILE = article("H1", "Shunga", "HUILE DE MASSAGE", "AMBIANCE");
const RAPPEL = texteSecurite("fr");

async function dire(corps, { plan, reply = "Très bon choix.", skus = [], trouves = [] } = {}) {
  const recus = [];
  const origine = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const adresse = decodeURIComponent(String(url));
    const envoi = options?.body ? JSON.parse(options.body) : null;
    if (adresse.includes("openrouter")) {
      recus.push(envoi);
      const reponse = envoi.response_format.json_schema.name === "routage"
        ? { intention: "produit", recherches: [], articles_choisis: [], quantite: 1, prix_max: null, budget_panier: null, profil: null, ambiance: null, requete_guide: null, langue: "fr", ...plan }
        : { reply, skus, introuvables: [] };
      return Response.json({ choices: [{ message: { content: JSON.stringify(reponse) } }] });
    }
    if (adresse.includes("embeddings")) return Response.json({ data: envoi.input.map((_, index) => ({ index, embedding: [1] })) });
    if (adresse.includes("rpc/match_products")) return Response.json(trouves);
    return Response.json([FLACON, HUILE].filter((p) => adresse.includes(`"${p.sku_base}"`)));
  };
  try {
    const res = await chat(new Request("https://borne.test/api/chat", { method: "POST", body: JSON.stringify({ langue: "fr", ...corps }) }));
    assert.equal(res.status, 200);
    return { ...(await res.json()), recus };
  } finally {
    globalThis.fetch = origine;
  }
}
const fois = (texte) => texte.split("⚠️").length - 1;
const rayon = (nom, marque = null) => ({ rayon: nom, requete: nom, marque });
const dejaDit = [{ role: "user", content: "C'est quoi les poppers ?" }, { role: "assistant", content: `L'Hexyle est très doux.\n\n${RAPPEL}` }];

test("question sur les poppers : rappel donné une fois, puis plus jamais", async () => {
  const question = { message: "C'est quoi les poppers ?" }, general = { plan: { intention: "poppers_general" } };
  assert.equal(fois((await dire(question, general)).reply), 1);
  assert.equal(fois((await dire({ message: "un Rush" }, { plan: { recherches: [rayon("poppers", "Rush")] }, trouves: [FLACON], skus: ["F1"] })).reply), 1);

  const suite = await dire({ message: "et le poppers le plus fort ?", history: dejaDit }, { plan: { recherches: [rayon("poppers")] }, trouves: [FLACON], skus: ["F1"] });
  assert.equal(fois(suite.reply), 0);
  assert.equal(suite.products.length, 1);
  assert.ok(!JSON.stringify(suite.recus.at(-1).messages).includes(RAPPEL), "l'IA ne relit pas le rappel");

  /* rappel ancien, placé à la fin d'une réponse très longue, et donné dans une autre langue */
  const ancien = [{ role: "assistant", content: `${"a".repeat(3000)}\n\n${texteSecurite("en")}` }, ...Array.from({ length: 60 }, () => ({ role: "user", content: "oui" }))];
  assert.equal(fois((await dire({ ...question, history: ancien }, general)).reply), 0);
});

test("sans question du client, aucun rappel", async () => {
  assert.equal(fois((await dire({ message: "une huile" }, { plan: { recherches: [rayon("ambiance")] }, trouves: [HUILE], skus: ["H1"], reply: "Cette huile, sans poppers." })).reply), 0);
  const large = { recherches: [rayon("ambiance"), rayon("poppers")] };
  assert.equal(fois((await dire({ message: "une soirée coquine" }, { plan: large, trouves: [HUILE, FLACON], skus: ["H1", "F1"] })).reply), 0);
});

test("panier : rappel à l'ajout d'un flacon seulement, une fois", async () => {
  const geste = (sku_base, avant, apres, plus) => dire({ event: [{ sku_base, avant, apres }], cart: [{ sku_base: "F1", quantite: 1 }], ...plus });
  assert.equal(fois((await geste("F1", 0, 1)).reply), 1);
  assert.equal(fois((await geste("F1", 0, 1, { history: dejaDit })).reply), 0);
  assert.equal(fois((await geste("F1", 1, 0)).reply), 0);
  assert.equal(fois((await geste("H1", 0, 1)).reply), 0);
  /* « le 1 » */
  const numero = await dire({ message: "le 1", shown: ["F1"] });
  assert.equal(numero.cartAdd.length, 1);
  assert.equal(fois(numero.reply), 1);
});

test("contre-indication déclarée : le refus reste systématique, même après le rappel", async () => {
  const history = [...dejaDit, { role: "user", content: "je prends du Viagra" }];
  const refus = await dire({ message: "un poppers doux", history }, { plan: { recherches: [rayon("poppers")] }, trouves: [FLACON] });
  assert.equal(refus.reply, texteRefusPoppers("fr"));
  assert.equal((await dire({ event: [{ sku_base: "F1", avant: 0, apres: 1 }], history })).reply, texteRefusPoppers("fr"));
});

test("lettre : mention de précaution seulement avec un flacon au panier", () => {
  const lettre = (poppers) => ({ langue: "fr", genre: "scenario", texte: `Un soir.\n\n${RAPPEL}`, mot: 0, articles: [{ marque: "M", nom: "N", quantite: 1, image: null, poppers }] });
  for (const page of [1, 2]) {
    assert.doesNotMatch(pageLettre(lettre(false), "abc0123456789", page), /class="precautions"|érection/);
    assert.match(pageLettre(lettre(true), "abc0123456789", page), /class="precautions"/);
  }
});
