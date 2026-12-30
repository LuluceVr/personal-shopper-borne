import test from "node:test";
import assert from "node:assert/strict";
import { nettoyer } from "../netlify/lib/commun.js";
import { lireNumeros, verifierReponse, poppersInterdits, filtrerLubrifiants, produitPublic, rayonsEvoques } from "../netlify/lib/regles.js";
import { alterner } from "../netlify/lib/catalogue.js";
import { champsFiables } from "../netlify/functions/fiche.js";
import "../public/csv.js";
import { existsSync, readFileSync } from "node:fs";
import "../public/textes.js";
import "../public/a2i-textes.js";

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

  const tournures = [
    { sku_base: "T", modele: "PJUR - LUBRIFIANT SILICONE BODYGLIDE", description_courte: "", categorie: "PHARMACIE > Lubrifiants" },
    { sku_base: "C", modele: "PJUR - LUBRIFIANT PREMIUM", description_courte: "", categorie: "PHARMACIE > Lubrifiants > Base en silicone" }
  ];
  assert.deepEqual(filtrerLubrifiants(tournures, [], rayonsEvoques("un lubrifiant pour mon Womanizer")), []);
});

test("bande : listes alternées, sans doublon de taille ni article exclu", () => {
  const p = (sku_base, modele, marque = "M") => ({ sku_base, modele, marque, url_image: "https://x/y.jpg" });
  const lingerie = [p("A1", "M - LUCY TEDDY NOIR L/XL"), p("A2", "M - LUCY TEDDY NOIR XXL/XXXL"), p("A3", "M - DOTTY ENSEMBLE ROUGE S / M")];
  const huiles = [p("B1", "M - HUILE JASMIN 100 ML"), p("B2", "M - HUILE VANILLE 100 ML"), { ...p("B3", "M - SANS PHOTO"), url_image: null }];
  assert.deepEqual(alterner([lingerie, huiles], { max: 10 }).map((x) => x.sku_base), ["A1", "B1", "B2", "A3"]);
  assert.deepEqual(alterner([lingerie, huiles], { max: 2, exclus: ["A1"] }).map((x) => x.sku_base), ["B1", "A2"]);
  const couleurs = [p("C1", "M - STARLET 3 GRIS"), p("C2", "M - STARLET 3 TURQUOISE")];
  assert.equal(alterner([couleurs], { max: 10 }).length, 1);
});

test("les fiches poppers portent toujours l'avertissement", () => {
  assert.ok(produitPublic({ sku_base: "P", marque: "Rush", modele: "Original", categorie: "POPPERS", prix_conseille_eur: 15 }).avertissement);
});

test("fiche : un champ du catalogue contredit par le nom n'est pas transmis à l'IA", () => {
  const p = { modele: "ENSEMBLE DE TROIS ANNEAUX PÉNIS", categorie: "SEXTOYS", mode_stimulation: "Vibration ciblée", profil_et_age: "Femme Solo ou Duo" };
  assert.deepEqual(champsFiables(p), { stimulation: "", profil: "" });
  assert.equal(champsFiables({ ...p, modele: "MINI VIBRATEUR" }).stimulation, "Vibration ciblée");
  assert.equal(champsFiables({ ...p, modele: "WOMANIZER", profil_et_age: "Tous âges, idéal 45+ (sécheresse)" }).profil, "");
});

test("textes : les trois langues ont les mêmes clés et les mêmes variables", () => {
  const plat = (o, base = "") => Object.entries(o).flatMap(([k, v]) =>
    typeof v === "string" ? [`${base}${k} ${(v.match(/\{\w+\}/g) || []).sort().join()}`] : plat(v, `${base}${k}.`));
  assert.deepEqual(plat(TEXTES.en), plat(TEXTES.fr));
  assert.deepEqual(plat(TEXTES.es), plat(TEXTES.fr));
});

test("page A²i : mêmes clés dans les trois langues, français identique au HTML, une image par style", () => {
  const plat = (o, base = "") => Object.entries(o).flatMap(([k, v]) => typeof v === "string" ? [`${base}${k}`] : plat(v, `${base}${k}.`));
  const { fr, en, es } = TEXTES_A2I;
  assert.deepEqual(plat(en), plat(fr));
  assert.deepEqual(plat(es), plat(fr));
  const page = readFileSync(new URL("../public/a2i.html", import.meta.url), "utf8");
  const textes = [...page.matchAll(/data-t="(\w+)">([^<]*)</g)], attributs = [...page.matchAll(/data-t-(?:label|alt)="(\w+)" (?:aria-label|alt)="([^"]*)"/g)];
  assert.equal(textes.length + attributs.length, page.match(/ data-t(-\w+)?="/g).length);
  for (const [, cle, texte] of [...textes, ...attributs]) assert.equal(nettoyer(texte), fr[cle], cle);
  for (const [metier, styles] of Object.entries(fr.essais)) {
    for (const nom of [...Object.keys(styles), "vignettes"]) assert.ok(existsSync(new URL(`../public/images/metiers/${metier}-${nom}.webp`, import.meta.url)), `${metier}-${nom}`);
  }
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
