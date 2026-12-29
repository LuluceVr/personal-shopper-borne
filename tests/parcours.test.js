import test from "node:test";
import assert from "node:assert/strict";
import { assembler, centimes, convient } from "../netlify/lib/composition.js";
import { codeValide, decouper, expiree, JOURS_CONSERVES, nouveauCode, pageLettre, signatureValide, signer } from "../netlify/lib/lettre.js";
import { conditionMots, universDe } from "../netlify/lib/univers.js";
import { nettoyer } from "../netlify/lib/commun.js";
import "../public/cadran.js";

const article = (modele, prix, plus = {}) => ({ sku_base: modele, marque: "M", modele, prix_conseille_eur: prix, categorie: "", ...plus });
const serie = (nom, prix) => prix.map((p, i) => article(`${nom}${"abcdefghijklmnopqrstuvwxyz"[i]}`, p));

test("le panier composé approche le plafond sans jamais le dépasser", () => {
  const viviers = {
    phare: serie("phare", [25, 60, 110, 159, 199, 240, 299]), sensoriel: serie("sens", [3, 9, 15, 24, 39, 60]),
    soin: serie("soin", [6, 9, 12, 19]), finale: serie("autre", [70, 90, 129, 149])
  };
  for (const budget of [45, 80, 140, 200, 400]) {
    for (let i = 0; i < 40; i++) {
      const panier = assembler(viviers, budget);
      const total = panier.articles.reduce((s, p) => s + centimes(p), 0);
      assert.equal(total, Math.round(panier.total * 100));
      assert.ok(total <= budget * 100, `${total} > ${budget}`);
      assert.ok(panier.part >= 0.85, `${budget} : ${panier.part}`);
      assert.ok(panier.articles.length >= 2 && panier.articles.length <= 4);
      assert.equal(new Set(panier.articles.map((p) => p.sku_base)).size, panier.articles.length);
    }
  }
});

test("remplacer un article garde les autres", () => {
  const fixes = [article("gardé un", 110, { role: "phare" }), article("gardé deux", 12, { role: "soin" })];
  const panier = assembler({ phare: [], sensoriel: serie("sens", [9, 30, 70]), soin: [] }, 200, { fixes });
  for (const f of fixes) assert.ok(panier.articles.some((p) => p.sku_base === f.sku_base));
  assert.ok(panier.total <= 200);
});

test("ce qui n'entre pas dans un panier automatique", () => {
  const p = (modele, plus) => article(modele, 20, { stock: 1, url_image: "https://x/y.jpg", description_courte: "", ...plus });
  assert.ok(convient(p("BOUGIE DE MASSAGE"), "massage", "duo_hetero"));
  assert.ok(!convient(p("RECHARGE DE REMPLACEMENT"), "vibro", "solo_femme"));
  assert.ok(!convient(p("BODY DENTELLE NOIR S/M"), "parure", "duo_hetero"));
  assert.ok(!convient(p("PARFUM POUR HOMME"), "parfum", "solo_femme"));
  assert.ok(!convient(p("BOUGIE", { stock: 0 }), "massage", "duo_hetero"));
});

test("cadran : repères, butoirs et palier Prestige", () => {
  const { angleVersMontant, montantVersAngle } = globalThis.CADRAN;
  assert.deepEqual([-120, -60, 0, 30, 120, 170].map((a) => angleVersMontant(a, "classique")), [30, 75, 120, 140, 200, 200]);
  assert.deepEqual([-120, 0, 120].map((a) => angleVersMontant(a, "prestige")), [200, 400, 600]);
  for (let m = 30; m <= 200; m += 5) assert.equal(angleVersMontant(montantVersAngle(m, "classique"), "classique"), m);
  for (let m = 200; m <= 600; m += 10) assert.equal(angleVersMontant(montantVersAngle(m, "prestige"), "prestige"), m);
});

test("lettre : signature, adresse et date d'effacement", () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= "cle-de-test";
  const signature = signer("Une histoire.");
  assert.ok(signatureValide("Une histoire.", signature));
  assert.ok(!signatureValide("Une autre histoire.", signature));
  assert.ok(!signatureValide("Une histoire.", undefined));
  const maintenant = Date.UTC(2027, 0, 1), jour = 86400000;
  const code = nouveauCode(maintenant);
  assert.ok(codeValide(code));
  assert.ok(!expiree(code, maintenant + JOURS_CONSERVES * jour));
  assert.ok(expiree(code, maintenant + (JOURS_CONSERVES + 1) * jour));
  for (const faux of ["", "../x", `${code}a`, null]) assert.ok(!codeValide(faux));
});

test("lettre : texte intégral et échappé", () => {
  const texte = `**Un titre**\nPremier <script>alert(1)</script> paragraphe.\n${"Longue phrase. ".repeat(200)}\n\n⚠️ Précautions`;
  const { titre, paragraphes, precautions } = decouper(texte);
  assert.equal(titre, "Un titre");
  assert.deepEqual(precautions, ["Précautions"]);
  assert.equal(paragraphes[1].length, 200 * 15 - 1);
  const lettre = { langue: "fr", genre: "scenario", texte, mot: 0, articles: [{ marque: "<b>", nom: "\"><img>", quantite: 1, image: null }] };
  const pages = [1, 2].map((n) => pageLettre(lettre, "abc0123456789", n));
  assert.ok(!pages[0].includes("<script"));
  assert.ok(pages[0].includes(paragraphes[1]));
  assert.ok(!pages[1].includes("<img>"));
});

test("univers et recherche du catalogue", () => {
  assert.deepEqual(universDe("MODE ET LINGERIE > Lingerie homme > Jockstraps"), ["homme"]);
  assert.deepEqual(universDe("PHARMACIE > Lubrifiants > Base d'eau"), ["hygiene"]);
  assert.deepEqual(universDe(null), []);
  assert.equal(conditionMots("Bougies, massage").length, 2);
  assert.equal(conditionMots("  !? ").length, 0);
  assert.equal(nettoyer("PARFUM\u00c3\u0089E"), "PARFUMÉE");
});
