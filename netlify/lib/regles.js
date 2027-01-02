/* Garde-fous déterministes : ils s'appliquent quoi que réponde l'IA. */
import { estPoppers, parleDePoppers, nettoyer, AVERTISSEMENT_POPPERS } from "./commun.js";

const CONTRE_INDICATIONS =
  /viagra|sild[ée]nafil|cialis|tadalafil|levitra|vard[ée]nafil|avanafil|spedra|pilule bleue|trouble\w*.{0,12}[ée]rection|(probl[èe]me|maladie|insuffisance|traitement|op[ée]r[ée]|m[ée]dicament|malade|fragile).{0,20}(c(oe|œ)ur|cardia)|c(oe|œ)ur.{0,12}(fragile|malade)|cardiaque|infarctus|\bavc\b|angine de poitrine|hypotension|hypertension|(basse|faible|haute|probl[èe]me\w* de) tension|trinitrine|an[ée]mi|glaucome|enceinte|grossesse|g6pd|favisme|heart (condition|disease|problem)|blood pressure|pregnan|erectile|enfermedad del coraz|embaraz/i;

export function poppersInterdits(messagesClient) {
  return CONTRE_INDICATIONS.test(messagesClient.join("\n"));
}

const SECURITE = {
  fr: `⚠️ ${AVERTISSEMENT_POPPERS}`,
  en: "⚠️ Poppers: inhale only, never swallow, keep away from flames. Never combine with erectile dysfunction medication or heart treatment.",
  es: "⚠️ Poppers: solo para inhalar, nunca ingerir, lejos de cualquier llama. Nunca combinar con medicamentos para la erección ni con tratamientos cardíacos."
};
const REFUS = {
  fr: "Pour votre sécurité, je ne peux pas vous conseiller de poppers : ils sont **dangereux** avec les médicaments de l'érection, les traitements cardiaques, les problèmes de tension ou pendant une grossesse. Parlez-en à un médecin ou à un pharmacien. En revanche, je serais ravi de vous guider vers une bougie de massage ou un gel stimulant : cela vous tente ?",
  en: "For your safety, I can't recommend poppers: they are **dangerous** with erectile dysfunction medication, heart treatment, blood pressure problems or during pregnancy. Please ask a doctor or pharmacist. I'd be happy to suggest a massage candle or a stimulating gel instead: would you like that?",
  es: "Por su seguridad, no puedo recomendarle poppers: son **peligrosos** con medicamentos para la erección, tratamientos cardíacos, problemas de tensión o durante el embarazo. Consulte a un médico o farmacéutico. ¿Le apetece descubrir una vela de masaje o un gel estimulante?"
};
const RIEN = {
  fr: "Je ne trouve pas d'article correspondant en rayon sur la borne pour le moment. Pouvez-vous me préciser votre envie autrement ? Nos vendeurs peuvent aussi vérifier en réserve pour vous.",
  en: "I can't find a matching item on the kiosk right now. Could you describe what you're after in another way? Our staff can also check the stockroom for you.",
  es: "No encuentro ningún artículo correspondiente en este momento. ¿Puede describirme lo que busca de otra manera? Nuestro personal también puede comprobar el almacén."
};
const SELECTION = {
  fr: "Voici une sélection de nos rayons, à découvrir à droite. Laquelle de ces pistes vous attire le plus ?",
  en: "Here is a selection from our shelves, shown on the right. Which one appeals to you most?",
  es: "Aquí tiene una selección de nuestra tienda, a la derecha. ¿Cuál le atrae más?"
};
const LIMITE = {
  fr: "Vous avez déjà dans votre panier tout le stock disponible en rayon pour :",
  en: "Your basket already holds all the available stock for:",
  es: "Su cesta ya contiene todas las existencias disponibles de:"
};
const AJOUT = { fr: "Ajouté à votre panier ✔", en: "Added to your basket ✔", es: "Añadido a su cesta ✔" };
/* Langues de l'écran : celles dans lesquelles les contre-indications et les précautions sont écrites ci-dessus. */
const LANGUES = ["fr", "en", "es"];
export const lireLangue = (valeur) => (LANGUES.includes(valeur) ? valeur : "fr");
const choisir = (textes, langue) => textes[langue] || textes.en;
export const texteSecurite = (langue) => choisir(SECURITE, langue);
export const texteRefusPoppers = (langue) => choisir(REFUS, langue);
export const texteRien = (langue) => choisir(RIEN, langue);
export const texteAjout = (langue, lignes) => `**${choisir(AJOUT, langue)}**\n${lignes.join("\n")}`;
export const texteLimite = (langue, noms) => `${choisir(LIMITE, langue)} ${noms.join(", ")}.`;
export const texteSelection = (langue) => choisir(SELECTION, langue);

const COMPOSITION = {
  fr: "Votre panier est prêt : {n} articles pour **{total}**, sur un budget de {budget}. La pièce maîtresse est signée {marque} ; le reste a été choisi pour l'accompagner. Un article ne vous dit rien ? Touchez « Remplacer », je recalcule le total.",
  en: "Your basket is ready: {n} items for **{total}**, on a budget of {budget}. The centrepiece is by {marque}, and the rest was chosen to go with it. Not sure about one? Touch “Replace” and I'll rework the total.",
  es: "Su cesta está lista: {n} artículos por **{total}**, con un presupuesto de {budget}. La pieza central es de {marque} y el resto se ha elegido para acompañarla. ¿Alguno no le convence? Toque «Cambiar» y recalculo el total."
};
export function texteComposition(langue, { articles, total, budget }) {
  const prix = (n) => n.toLocaleString({ en: "en-GB", es: "es-ES" }[langue] || "fr-FR", { style: "currency", currency: "EUR" });
  const phare = articles.find((p) => p.role === "phare") || articles[0];
  const valeurs = { n: articles.length, total: prix(total), budget: prix(budget), marque: `**${nettoyer(phare.marque)}**` };
  return choisir(COMPOSITION, langue).replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle]);
}

/* « le 2 », « 1, 3 », « 1 - 3 » (deux numéros), « 1 à 3 » (plage). null si le message contient autre chose. */
export function lireNumeros(message) {
  const texte = message.toLowerCase().replace(/[.!?]+$/, "").trim();
  if (!/^(?:(?:je prends|je veux|ajoute[zr]?|mets|mettez|ok|oui|svp|le|la|les|l'|et|puis|num[ée]ros?|n°|à|\d{1,2})|[\s,;&+\-/])+$/.test(texte)) return null;
  if (!/\d/.test(texte)) return null;
  const numeros = new Set();
  const reste = texte.replace(/(\d{1,2})\s*à\s*(\d{1,2})/g, (_, a, b) => {
    for (let n = Number(a); n <= Number(b); n++) numeros.add(n);
    return " ";
  });
  for (const n of reste.match(/\d{1,2}/g) || []) numeros.add(Number(n));
  return [...numeros].sort((a, b) => a - b);
}

const SEXTOY = /womanizer|satisfyer|stimulateur|vibromasseur|vibrant|gode|plug|masturbateur|rabbit|we-vibe|lelo|sextoy/i;
const RAYONS_SEXTOY = ["toys_femmes", "godes_couples", "anal", "toys_hommes"];

/* Texte libre (sans routeur) : assez pour savoir si les règles « sextoy » et « anal » s'appliquent. */
export const rayonsEvoques = (texte) =>
  [SEXTOY.test(texte) && "toys_femmes", /\banal|plug|prostat/i.test(texte) && "anal"].filter(Boolean);

/* Un lubrifiant silicone, hybride ou de fisting n'est jamais proposé avec un sextoy. */
export function filtrerLubrifiants(produits, panier, rayons) {
  const avecSextoy = rayons.some((r) => RAYONS_SEXTOY.includes(r)) ||
    panier.some((p) => SEXTOY.test(`${p.modele} ${p.marque}`) && !/lubrif|nettoy/i.test(p.modele));
  if (!avecSextoy) return produits;
  const demandeAnale = rayons.includes("anal") || panier.some((p) => /plug|anal/i.test(p.modele));
  return produits.filter((p) => {
    const texte = `${p.modele} ${p.description_courte}`.toLowerCase();
    if (!/lubrif/.test(`${texte} ${p.categorie}`.toLowerCase())) return true;
    if (/base (en |de )?silicone|de silicone|lubrifiant (au |en )?silicone|hybrid|fisting/.test(texte)) return false;
    if (/base (en |de )?silicone/i.test(p.categorie)) return false;
    return demandeAnale || !/lubrifiant anal|gel anal/.test(texte);
  });
}

/* Supprime liens, SKU et toute phrase citant un montant qui ne vient ni du catalogue ni du client. */
export function verifierReponse(reponse, montantsAutorises) {
  const autorises = new Set(montantsAutorises.map((m) => Math.round(m * 100)));
  const montant = /(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)|€\s*(\d+(?:[.,]\d{1,2})?)/gi;
  return String(reponse ?? "")
    .replace(/!?\[([^\]]*)\]\(https?:[^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s*\[SKU[^\]]*\]/gi, "")
    .split("\n")
    .map((ligne) => ligne.split(/(?<=[.!?…])\s+/).filter((phrase) =>
      [...phrase.matchAll(montant)].every((m) =>
        autorises.has(Math.round(Number((m[1] || m[2]).replace(",", ".")) * 100)))
    ).join(" "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function montantsDans(texte) {
  return (String(texte).match(/\d+(?:[.,]\d{1,2})?/g) || []).map((n) => Number(n.replace(",", ".")));
}

export function ajouterSecurite(reponse, langue) {
  const texte = texteSecurite(langue);
  return reponse.includes(texte) ? reponse : [reponse, texte].filter(Boolean).join("\n\n");
}

/* Le rappel n'est donné qu'une fois par échange, même si le client change de langue entre-temps. */
const RAPPELS = Object.values(SECURITE);
export const rappelDejaDonne = (history) => history.some((m) =>
  m?.role === "assistant" && typeof m.content === "string" && RAPPELS.some((r) => m.content.includes(r)));
/* L'IA ne relit pas le rappel dans l'historique : elle serait tentée de le recopier. */
export const sansRappel = (texte) => RAPPELS.reduce((t, r) => t.replace(r, ""), texte).trim() || texte;

/* Le client parle lui-même de poppers : le mot, une molécule, une marque du rayon, ou une recherche qui ne porte que sur lui.
   Une demande large (« une soirée coquine ») dont le routeur tire aussi ce rayon n'en est pas une. */
export const demandePoppers = (message, { intention, recherches }) =>
  parleDePoppers(message) || /\b(hex|prop|pent|am)yle?\b/i.test(message) || intention === "poppers_general" ||
  recherches.some((r) => r.rayon === "poppers" && (r.marque || recherches.length === 1));

export function produitPublic(p) {
  return {
    sku_base: p.sku_base,
    marque: nettoyer(p.marque),
    modele: nettoyer(p.modele),
    prix_conseille_eur: Number(p.prix_conseille_eur) || 0,
    description_courte: nettoyer(p.description_courte),
    sens_associe: nettoyer(p.sens_associe),
    url_image: /^https?:\/\//i.test(p.url_image || "") ? nettoyer(p.url_image) : null,
    stock: p.stock,
    ...(estPoppers(p) && { avertissement: AVERTISSEMENT_POPPERS })
  };
}

/* « SATISFYER - PRO 2 VIBRATION » → « Pro 2 vibration » : la marque est affichée à part. */
export function nomLisible(p) {
  const nom = nettoyer(p.modele).replace(/^.*?\s-\s*/, "").replace(/^(\d{5,}|CR\s?\d+)\s+/i, "").toLowerCase();
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

export { estPoppers, parleDePoppers };
