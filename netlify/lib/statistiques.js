/* Statistiques de la borne : des additions par jour, sans client, sans heure et sans lien entre deux lignes.
   Un profil ou une envie intime relève de la vie privée : rien ici ne permet de reconstituer une visite. */
import { nettoyer, supabase } from "./commun.js";
import { produitsParSku } from "./catalogue.js";
import { AMBIANCES, BUDGET_MAX, BUDGET_MIN, PROFILS } from "./composition.js";
import { jourParis } from "./metier.js";
import { nomLisible } from "./regles.js";
import { conditionMots } from "./univers.js";

/* Pour l'aide au réassort : des noms d'articles, jamais une phrase, une adresse ou un numéro. */
export const lireIntrouvables = (liste, max = 3) => [...new Set((Array.isArray(liste) ? liste : [])
  .map((t) => String(t).replace(/\s+/g, " ").trim().toLowerCase())
  .filter((t) => t.length > 2 && t.length <= 50 && t.split(" ").length <= 6 && !/@|\d{5}|https?:/.test(t)))].slice(0, max);

const listeSku = (valeur, max) => [...new Set((Array.isArray(valeur) ? valeur : []).filter((s) => typeof s === "string" && s && s.length <= 80))].slice(0, max);

export function lireBilan(corps) {
  const c = corps && typeof corps === "object" ? corps : {};
  const lignes = (Array.isArray(c.panier) ? c.panier : []).filter((l) => typeof l?.sku_base === "string" && l.sku_base.length <= 80).slice(0, 50)
    .map((l) => ({ sku_base: l.sku_base, quantite: Math.min(99, Math.max(1, Math.trunc(l.quantite) || 1)) }));
  return {
    profils: listeSku(c.profils, 6).filter((p) => PROFILS.includes(p)),
    ambiances: listeSku(c.ambiances, 5).filter((a) => AMBIANCES.includes(a)),
    budgets: (Array.isArray(c.budgets) ? c.budgets : []).filter((b) => Number.isFinite(b?.budget) && b.budget >= BUDGET_MIN && b.budget <= BUDGET_MAX)
      .slice(0, 5).map((b) => ({ profil: PROFILS.includes(b.profil) ? b.profil : "", budget: Math.round(b.budget) })),
    recommandes: listeSku(c.recommandes, 80),
    ajoutes: listeSku(c.ajoutes, 50),
    absents: lireIntrouvables(c.absents, 8),
    panier: lignes,
    bon: c.bon === true
  };
}

/* Le total est recalculé d'après les prix de la base : la borne n'envoie que des références. */
export function lignesDuBilan(b, produits) {
  const lignes = new Map();
  const ajouter = (type, cle = "", montant = 0) => {
    const id = `${type}|${cle}`;
    const l = lignes.get(id) || { type, cle, nombre: 0, montantCentimes: 0 };
    l.nombre++;
    l.montantCentimes += montant;
    lignes.set(id, l);
  };
  ajouter("session");
  b.profils.forEach((p) => ajouter("profil", p));
  b.ambiances.forEach((a) => ajouter("ambiance", a));
  b.budgets.forEach(({ profil, budget }) => ajouter("budget", profil, budget * 100));
  b.recommandes.filter((s) => produits.has(s)).forEach((s) => ajouter("recommande", s));
  b.ajoutes.filter((s) => produits.has(s)).forEach((s) => ajouter("ajoute", s));
  b.absents.forEach((t) => ajouter("absent", t));
  const total = b.panier.filter((l) => produits.has(l.sku_base))
    .reduce((s, l) => s + Math.round(Number(produits.get(l.sku_base).prix_conseille_eur) * 100) * l.quantite, 0);
  if (total > 0) {
    ajouter("panier", "", total);
    if (b.bon) ajouter("bon", "", total);
  }
  /* Toujours dans le même ordre : deux bornes qui écrivent ensemble ne se bloquent pas. */
  return [...lignes.values()].sort((x, y) => `${x.type}|${x.cle}`.localeCompare(`${y.type}|${y.cle}`));
}

export async function enregistrerBilan(corps) {
  const bilan = lireBilan(corps);
  const produits = await produitsParSku([...bilan.recommandes, ...bilan.ajoutes, ...bilan.panier.map((l) => l.sku_base)]);
  const jour = jourParis();
  const { db, statistiques } = await import("../../db/index.js");
  const { sql } = await import("drizzle-orm");
  await db.insert(statistiques).values(lignesDuBilan(bilan, produits).map((l) => ({ jour, ...l }))).onConflictDoUpdate({
    target: [statistiques.jour, statistiques.type, statistiques.cle],
    set: {
      nombre: sql`${statistiques.nombre} + excluded.nombre`,
      montantCentimes: sql`${statistiques.montantCentimes} + excluded.montant_centimes`
    }
  });
}

/* ================= LECTURE POUR L'ADMINISTRATION ================= */
const reculer = (jour, n) => new Date(Date.parse(`${jour}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10);

/* Un article demandé et introuvable : jamais référencé, en rupture, ou revenu en rayon depuis ? */
async function situer(terme) {
  const mots = conditionMots(terme);
  if (!mots.length) return {};
  const compter = async (stock) => (await supabase(
    `products?${new URLSearchParams({ select: "id", limit: "1", stock, and: `(${mots.join(",")})` })}`, { headers: { Prefer: "count=exact" } })).total;
  const [rupture, enRayon] = await Promise.all([compter("lte.0"), compter("gt.0")]);
  return { rupture, enRayon };
}

export async function resumer(jours) {
  const { db, statistiques: t } = await import("../../db/index.js");
  const { and, desc, eq, gte, inArray, notInArray, sql } = await import("drizzle-orm");
  const fin = jourParis(), debut = reculer(fin, jours - 1), avant = reculer(debut, jours);
  const nombre = sql`sum(${t.nombre})::int`.as("nombre"), montant = sql`sum(${t.montantCentimes})::bigint`.as("montant");
  const recommandes = sql`coalesce(sum(${t.nombre}) filter (where ${t.type} = 'recommande'), 0)::int`.as("recommandes");
  const ajoutes = sql`coalesce(sum(${t.nombre}) filter (where ${t.type} = 'ajoute'), 0)::int`.as("ajoutes");
  const [parJour, groupes, articles, absents] = await Promise.all([
    db.select({ jour: t.jour, type: t.type, nombre: t.nombre, montant: t.montantCentimes }).from(t)
      .where(and(gte(t.jour, avant), inArray(t.type, ["session", "panier", "bon"]))),
    db.select({ type: t.type, cle: t.cle, nombre, montant }).from(t)
      .where(and(gte(t.jour, debut), notInArray(t.type, ["session", "panier", "bon", "recommande", "ajoute", "absent"]))).groupBy(t.type, t.cle),
    db.select({ cle: t.cle, recommandes, ajoutes }).from(t)
      .where(and(gte(t.jour, debut), inArray(t.type, ["recommande", "ajoute"]))).groupBy(t.cle)
      .orderBy(desc(sql`ajoutes`), desc(sql`recommandes`), t.cle).limit(15),
    db.select({ cle: t.cle, nombre }).from(t).where(and(gte(t.jour, debut), eq(t.type, "absent")))
      .groupBy(t.cle).orderBy(desc(sql`nombre`), t.cle).limit(15)
  ]);

  const totaux = (depuis, jusque) => {
    const de = (type) => parJour.filter((l) => l.type === type && l.jour >= depuis && l.jour <= jusque);
    const somme = (liste, champ) => liste.reduce((s, l) => s + Number(l[champ]), 0);
    const bons = somme(de("bon"), "nombre");
    return {
      sessions: somme(de("session"), "nombre"), paniers: somme(de("panier"), "nombre"), bons,
      panierMoyen: bons ? Math.round(somme(de("bon"), "montant") / bons) / 100 : null
    };
  };
  const produits = await produitsParSku(articles.map((a) => a.cle));
  const situations = await Promise.all(absents.map((a) => situer(a.cle).catch(() => ({}))));
  const parType = (type) => groupes.filter((g) => g.type === type).map((g) => ({ cle: g.cle, nombre: g.nombre, montant: Number(g.montant) / 100 }));
  return {
    debut, fin, jours,
    periode: totaux(debut, fin), precedente: totaux(avant, reculer(debut, 1)),
    parJour: Array.from({ length: jours }, (_, i) => {
      const jour = reculer(fin, jours - 1 - i);
      const lire = (type) => parJour.find((l) => l.jour === jour && l.type === type)?.nombre || 0;
      return { jour, sessions: lire("session"), bons: lire("bon") };
    }),
    profils: parType("profil"), ambiances: parType("ambiance"), budgets: parType("budget"),
    articles: articles.map((a) => {
      const p = produits.get(a.cle);
      return { sku_base: a.cle, marque: p ? nettoyer(p.marque) : "", nom: p ? nomLisible(p) : a.cle, stock: p?.stock ?? null, recommandes: a.recommandes, ajoutes: a.ajoutes };
    }),
    absents: absents.map((a, i) => ({ terme: a.cle, nombre: a.nombre, ...situations[i] }))
  };
}
