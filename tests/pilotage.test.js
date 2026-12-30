import test from "node:test";
import assert from "node:assert/strict";
import { etatRegle, jourParis, MODELE_DEFAUT, preparerMetier, REGLES_ORIGINE } from "../netlify/lib/metier.js";
import { promptRouteur, promptVendeur } from "../netlify/lib/prompts.js";
import { lireBilan, lireIntrouvables, lignesDuBilan } from "../netlify/lib/statistiques.js";
import { identitePublique, lireIdentite } from "../netlify/lib/identite.js";
import { lireRegle } from "../netlify/lib/pilotage.js";
import "../public/textes.js";

const ephemere = (plus) => ({ type: "ephemere", titre: "Saint-Valentin", contenu: "Mets les bougies en avant.", dateDebut: "2027-02-01", dateFin: "2027-02-14", statut: "actif", ...plus });

test("règles : rien sans validation, et arrêt automatique après la date de fin", () => {
  const r = ephemere();
  assert.deepEqual(["2027-01-31", "2027-02-01", "2027-02-14", "2027-02-15"].map((j) => etatRegle(r, j)), ["programmee", "active", "active", "terminee"]);
  assert.equal(etatRegle(ephemere({ statut: "en_attente_validation" }), "2027-02-10"), "en_attente");
  const actives = (jour, ...regles) => preparerMetier({}, regles, jour).ephemeres.length;
  assert.equal(actives("2027-02-14", r), 1);
  assert.equal(actives("2027-02-15", r), 0);
  assert.equal(actives("2027-02-10", ephemere({ statut: "en_attente_validation" })), 0);
});

test("le jour change à minuit, heure de Paris", () => {
  assert.equal(jourParis(Date.UTC(2027, 1, 14, 22, 59)), "2027-02-14");
  assert.equal(jourParis(Date.UTC(2027, 1, 14, 23, 1)), "2027-02-15");
  assert.equal(jourParis(Date.UTC(2027, 6, 14, 22, 1)), "2027-07-15");
});

test("seules les règles actives arrivent dans la consigne du conseiller", () => {
  const consigne = (jour, statut = "actif") => promptVendeur(preparerMetier({}, [...REGLES_ORIGINE, ephemere({ statut })], jour));
  assert.match(consigne("2027-02-10"), /Mets les bougies en avant/);
  assert.doesNotMatch(consigne("2027-02-15"), /Mets les bougies en avant/);
  assert.doesNotMatch(consigne("2027-02-10", "en_attente_validation"), /Mets les bougies en avant/);
});

test("base muette ou vide : la borne garde ses réglages d'origine", () => {
  const m = preparerMetier(null, []);
  assert.equal(m.modele, MODELE_DEFAUT);
  assert.equal(m.permanentes.length, REGLES_ORIGINE.length);
  assert.ok(m.origine);
  assert.equal(m.univers.length, 5);
});

test("un autre métier ne garde rien du love shop", () => {
  const config = lireIdentite({ enseigne: "Au Bon Thé", role: "Conseiller en thés", ton: "Posé.", contexteMetier: "Boutique de thés.", rayonsIa: [{ nom: "Thés fumés", description: "lapsang souchong" }, { nom: "", description: "sans nom" }] });
  assert.deepEqual(config.rayonsIa, [{ cle: "thes_fumes", nom: "Thés fumés", description: "lapsang souchong" }]);
  const m = preparerMetier(config, []);
  assert.ok(!m.origine);
  for (const consigne of [promptRouteur(m), promptVendeur(m)]) {
    assert.doesNotMatch(consigne, /love ?shop|sextoy|poppers|lubrifiant|silicone|masturb/i);
    assert.match(consigne, /thés/i);
  }
});

test("identité : saisie contrôlée, et rien de confidentiel envoyé à la borne", () => {
  assert.equal(lireIdentite({ siteWeb: "www.exemple.fr" }).siteWeb, "https://www.exemple.fr");
  assert.throws(() => lireIdentite({ spriteRepos: "javascript:alert(1)" }), /https/);
  assert.throws(() => lireIdentite({ voix: "robot" }), /voix/);
  assert.throws(() => lireIdentite({ modeleLlm: "gpt" }), /fournisseur/);
  assert.throws(() => lireIdentite({ univers: [{ nom: "Thés", rayons: ["A"] }, { nom: "thés", rayons: ["B"] }] }), /même nom/);
  const publique = JSON.stringify(identitePublique(preparerMetier({ ...lireIdentite({ enseigne: "Velours", ton: "TON SECRET", modeleLlm: "a/b", contexteMetier: "CONTEXTE SECRET" }), majLe: new Date() }, [])));
  assert.match(publique, /Velours/);
  assert.doesNotMatch(publique, /SECRET|a\/b/);
});

test("règle saisie : dates obligatoires et cohérentes, attente par défaut", () => {
  assert.equal(lireRegle({ titre: "T", contenu: "C" }).statut, "en_attente_validation");
  assert.throws(() => lireRegle({ type: "ephemere", titre: "T", contenu: "C" }), /date/);
  assert.throws(() => lireRegle(ephemere({ dateFin: "2027-01-01" })), /précède/);
  assert.throws(() => lireRegle(ephemere({ dateFin: "2027-02-31" })), /date/);
  assert.equal(lireRegle({ ...ephemere(), type: "permanente" }).dateFin, null);
});

test("statistiques : ni phrase, ni coordonnées, et un total recalculé d'après la base", () => {
  assert.deepEqual(lireIntrouvables(["  Menottes Titane ", "moi@exemple.fr", "0612345678", "je cherche un cadeau pour ma femme Julie", "menottes titane"]), ["menottes titane"]);
  const produits = new Map([["A", { prix_conseille_eur: "19.90" }]]);
  const bilan = lireBilan({ profils: ["duo_hetero", "inconnu"], budgets: [{ profil: "duo_hetero", budget: 120 }, { budget: 99999 }], ajoutes: ["A", "FAUX"], panier: [{ sku_base: "A", quantite: 2, prix: 0.01 }, { sku_base: "FAUX", quantite: 9 }], bon: true });
  const lignes = Object.fromEntries(lignesDuBilan(bilan, produits).map((l) => [`${l.type}|${l.cle}`, l]));
  assert.equal(lignes["bon|"].montantCentimes, 3980);
  assert.equal(lignes["budget|duo_hetero"].montantCentimes, 12000);
  assert.deepEqual(Object.keys(lignes).sort(), ["ajoute|A", "bon|", "budget|duo_hetero", "panier|", "profil|duo_hetero", "session|"]);
});

test("guides et inspirations : une session est exigée et la saisie est vérifiée avant d'écrire", async () => {
  Object.assign(process.env, { ADMIN_PASSWORD: "test", SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "cle", OPENAI_API_KEY: "cle" });
  const { default: api } = await import("../netlify/functions/admin-textes.js");
  const { ouvrirSession } = await import("../netlify/lib/session.js");
  const { token } = ouvrirSession("test"), appels = [], vraiFetch = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    appels.push([o.method, String(url), o.body && JSON.parse(o.body)]);
    return Response.json(String(url).includes("openai") ? { data: [{ index: 0, embedding: [0.1, 0.2] }] } : [{ id: 7 }]);
  };
  try {
    const appeler = (methode, params, ligne, jeton = token) => api(new Request(`https://site.test/api/admin-textes?${params}`, { method: methode, headers: { authorization: `Bearer ${jeton}` }, body: ligne && JSON.stringify({ ligne }) }));
    assert.equal((await appeler("POST", "table=inspirations", { mode: "Solo", niveau: 1, texte: "T" }, "faux.jeton")).status, 401);
    assert.equal((await appeler("POST", "table=products", { titre: "x" })).status, 400);
    assert.equal((await appeler("POST", "table=inspirations", { mode: "Solo", niveau: 9, texte: "T" })).status, 400);
    assert.equal((await appeler("DELETE", "table=inspirations&id=eq.1")).status, 400);
    assert.equal(appels.length, 0);
    assert.equal((await appeler("PATCH", "table=guides_experts&id=7", { titre: "Titre", theme: "", contenu: "Contenu" })).status, 200);
    const [methode, url, corps] = appels.at(-1);
    assert.equal(methode, "PATCH");
    assert.match(url, /guides_experts\?.*id=eq\.7/);
    assert.equal(corps.embedding, "[0.1,0.2]"); /* le conseiller retrouve le guide corrigé */
  } finally {
    globalThis.fetch = vraiFetch;
  }
});

test("Supabase trop lent au réveil : une lecture est retentée une fois, une écriture jamais", async () => {
  Object.assign(process.env, { SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "cle" });
  const { supabase } = await import("../netlify/lib/commun.js");
  const vraiFetch = globalThis.fetch;
  let appels = 0;
  globalThis.fetch = async () => (++appels === 1 ? Response.json({ code: "57014", message: "timeout" }, { status: 500 }) : Response.json([]));
  try {
    await supabase("rpc/match_products", { method: "POST", body: {} });
    assert.equal(appels, 2);
    appels = 0;
    await assert.rejects(supabase("products", { method: "POST", body: {} }), /timeout/);
    assert.equal(appels, 1);
  } finally {
    globalThis.fetch = vraiFetch;
  }
});
