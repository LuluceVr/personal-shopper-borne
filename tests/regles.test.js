import test from "node:test";
import assert from "node:assert/strict";
import { nettoyer } from "../netlify/lib/commun.js";
import { lireNumeros, verifierReponse, poppersInterdits, filtrerLubrifiants, produitPublic } from "../netlify/lib/regles.js";
import "../public/csv.js";

test("numéros : séparateurs, plages et messages ordinaires", () => {
  assert.deepEqual(lireNumeros("le 2"), [2]);
  assert.deepEqual(lireNumeros("1 - 3"), [1, 3]);
  assert.deepEqual(lireNumeros("je prends le 1 et le 4."), [1, 4]);
  assert.deepEqual(lireNumeros("1 à 3"), [1, 2, 3]);
  for (const m of ["oui", "2 sextoys", "40 euros", "4 duo", "autre"]) assert.equal(lireNumeros(m), null, m);
});

test("entités HTML, y compris encodées deux fois", () => {
  assert.equal(nettoyer("L&#39;huile &amp; l&amp;#39;eau &eacute;t&eacute;"), "L'huile & l'eau été");
  assert.equal(nettoyer("a & b &inconnue;"), "a & b &inconnue;");
});

test("un prix absent du catalogue fait disparaître la phrase", () => {
  assert.equal(verifierReponse("Très doux. Il coûte 49,90 €. Une envie ?", [159]), "Très doux. Une envie ?");
  assert.equal(verifierReponse("Il coûte 159 €.", [159]), "Il coûte 159 €.");
  assert.equal(verifierReponse("Voir ![x](https://example.com/a.jpg) [SKU: A-1] ici", []), "Voir x ici");
});

test("contre-indications poppers", () => {
  for (const m of ["je prends du Viagra", "j'ai un problème de coeur", "je suis enceinte", "traitement cardiaque", "I take heart medication for a heart condition"]) {
    assert.ok(poppersInterdits([m]), m);
  }
  for (const m of ["un coup de cœur pour ce rush", "la tension sensuelle monte", "quel poppers choisir ?"]) {
    assert.ok(!poppersInterdits([m]), m);
  }
});

test("pas de lubrifiant silicone avec un sextoy", () => {
  const l = [
    { sku_base: "S", modele: "LUBRIFIANT", description_courte: "à base de silicone", categorie: "Lubrifiants" },
    { sku_base: "E", modele: "LUBRIFIANT", description_courte: "base eau, compatible sextoys en silicone", categorie: "Lubrifiants" }
  ];
  const toy = [{ marque: "X", modele: "Plug" }];
  assert.deepEqual(filtrerLubrifiants(l, toy, ["lubrifiants"]).map((p) => p.sku_base), ["E"]);
  assert.equal(filtrerLubrifiants(l, [], ["lubrifiants"]).length, 2);
});

test("les fiches poppers portent toujours l'avertissement", () => {
  assert.ok(produitPublic({ sku_base: "P", marque: "Rush", modele: "Original", categorie: "POPPERS", prix_conseille_eur: 15 }).avertissement);
});

test("CSV : guillemets, virgules, retours à la ligne, BOM", () => {
  const f = { colonnes: ["sku_base", "modele"], obligatoires: ["sku_base"], alias: { sku: "sku_base" } };
  const r = CSV.csvVersObjets('\uFEFF"SKU","Modèle"\r\n"A-1","Huile, ""douce""\r\n100 ml"\r\nA-2,Simple\r\nA-3\r\n', f);
  assert.deepEqual(r.rows, [
    { ligne: 2, sku_base: "A-1", modele: 'Huile, "douce"\n100 ml' },
    { ligne: 4, sku_base: "A-2", modele: "Simple" }
  ]);
  assert.equal(r.erreurs[0].ligne, 5);
  assert.throws(() => CSV.csvVersObjets("a,b\n1,2", f), /introuvable/);
});
