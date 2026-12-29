/* Lecture du catalogue, commune au conseiller et à la bande de suggestions. */
import { supabase, nettoyer, COLONNES_PRODUIT } from "./commun.js";

const SEUIL_SIMILARITE = 0.25;

export async function produitsParSku(skus) {
  if (!skus.length) return new Map();
  const liste = [...new Set(skus)].map((s) => `"${s.replace(/["\\]/g, "\\$&")}"`).join(",");
  const { data } = await supabase(`products?select=${COLONNES_PRODUIT}&sku_base=in.(${encodeURIComponent(liste)})`);
  return new Map(data.map((p) => [p.sku_base, p]));
}

export async function chercherRayon({ marque }, embedding, prixMax) {
  const vectorielle = supabase("rpc/match_products", {
    method: "POST",
    body: {
      query_embedding: JSON.stringify(embedding),
      match_threshold: SEUIL_SIMILARITE,
      match_count: 14,
      filter_categorie: null,
      max_price: prixMax
    }
  });
  /* Une marque nommée est aussi cherchée à la lettre : la similarité seule peut la manquer. */
  const nom = marque?.replace(/[^\p{L}\p{N} '-]/gu, "").trim();
  const parMarque = nom
    ? supabase(`products?select=${COLONNES_PRODUIT}&stock=gt.0&marque=ilike.${encodeURIComponent(`*${nom}*`)}` +
        `${prixMax ? `&prix_conseille_eur=lte.${prixMax}` : ""}&limit=40`)
    : { data: [] };
  const [proches, exacts] = await Promise.all([vectorielle, parMarque]);
  const idsMarque = new Set(exacts.data.map((p) => p.sku_base));
  /* Marque + besoin d'abord, puis le reste de la marque, puis les alternatives. */
  return [
    ...proches.data.filter((p) => idsMarque.has(p.sku_base)),
    ...exacts.data.filter((p) => !proches.data.some((q) => q.sku_base === p.sku_base)),
    ...proches.data.filter((p) => !idsMarque.has(p.sku_base))
  ].filter((p) => p.stock > 0);
}

/* Comme le « mélangeur » du DSL : les nouveautés d'abord, dans un ordre qui varie. */
export function selectionner(produits, dejaProposes, max) {
  const vus = new Set(dejaProposes);
  const tri = [...produits.filter((p) => !vus.has(p.sku_base)), ...produits.filter((p) => vus.has(p.sku_base))].slice(0, max);
  for (let i = tri.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tri[i], tri[j]] = [tri[j], tri[i]];
  }
  return tri;
}

/* Articles dont la marque, le nom ou le rayon contient chacun des mots (« menottes », « plug rose »). */
export async function chercherMots(texte) {
  const mots = texte.replace(/[^\p{L}\p{N} -]/gu, " ").split(/\s+/).filter((m) => m.length >= 4).map((m) => m.replace(/s$/i, ""));
  if (!mots.length) return [];
  const conditions = mots.map((m) => `or(${["marque", "modele", "categorie"].map((c) => `${c}.ilike.*${m}*`).join(",")})`);
  const params = new URLSearchParams({ select: COLONNES_PRODUIT, stock: "gt.0", and: `(${conditions.join(",")})`, limit: "60" });
  const { data } = await supabase(`products?${params}`);
  return data;
}

/* Une même référence existe en plusieurs tailles et couleurs : la bande n'en montre qu'une. */
const TAILLE = /^(\d.*|x{0,4}[sml]|cm|ml|gr?|taille|unique)$/;
const COULEUR = /^(noire?|blanc|blanche|rouge|rose|bleue?|violet|violette|lilas|mauve|turquoise|indigo|grise?|verte?|or|argent|fuchsia|bordeaux|aubergine|corail|menthe|fonc[ée]e?|claire?)$/;
export const cleVariante = (p) => {
  const marque = nettoyer(p.marque).toLowerCase();
  const mots = nettoyer(p.modele).toLowerCase().replace(/^.*?\s-\s*/, "").split(/[\s/]+/)
    .filter((m) => !TAILLE.test(m) && !COULEUR.test(m)).slice(0, 4);
  return `${marque}|${mots.join(" ")}`;
};

/* Alterne les listes (1er de chacune, puis 2e…) pour que la bande passe d'un rayon à l'autre. */
export function alterner(listes, { max, exclus = [] }) {
  const vus = new Set(exclus);
  const variantes = new Set();
  const choix = [];
  const longueur = Math.max(0, ...listes.map((l) => l.length));
  for (let rang = 0; rang < longueur; rang++) {
    for (const liste of listes) {
      const p = liste[rang];
      if (!p || !p.url_image || vus.has(p.sku_base) || variantes.has(cleVariante(p))) continue;
      vus.add(p.sku_base);
      variantes.add(cleVariante(p));
      choix.push(p);
      if (choix.length === max) return choix;
    }
  }
  return choix;
}
