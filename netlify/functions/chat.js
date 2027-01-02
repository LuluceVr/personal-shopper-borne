import { json, supabase, embeddings, nettoyer, ErreurPublique } from "../lib/commun.js";
import { alterner, chercherRayon, produitsParSku, selectionner } from "../lib/catalogue.js";
import { AMBIANCES, BUDGET_MAX, BUDGET_MIN, composerPanier, PROFILS } from "../lib/composition.js";
import { interrogerIA, objet } from "../lib/ia.js";
import { signer } from "../lib/lettre.js";
import { chargerMetier, MODELE_DEFAUT } from "../lib/metier.js";
import { intentionsDe, promptRouteur, promptVendeur, rayonsDe } from "../lib/prompts.js";
import {
  ajouterSecurite, demandePoppers, estPoppers, filtrerLubrifiants, lireLangue, lireNumeros, montantsDans, parleDePoppers,
  poppersInterdits, produitPublic, rappelDejaDonne, sansRappel, texteAjout, texteComposition, texteLimite, texteRefusPoppers, texteRien, texteSelection, verifierReponse
} from "../lib/regles.js";
import { lireIntrouvables } from "../lib/statistiques.js";
import { lireAVoixHaute } from "../lib/voix.js";

/* Le classement de la demande garde toujours le même modèle : seul celui qui rédige se choisit dans l'administration. */
const MODELE_ROUTEUR = MODELE_DEFAUT;
const TEMPERATURE = 0.35;
const SEUIL_GUIDES = 0.3;
const MAX_ARTICLES = 10;
const MAX_SUGGESTIONS = 18;
/* Échange sans recherche d'article : la bande de suggestions suit alors le thème de la conversation. */
const THEMES_BANDE = { univers: "panier", conseil_couple: "couple", scenario: "scenario" };

const texteCourt = { type: "string" };
const texteOuNul = { type: ["string", "null"] };

const schemaRouteur = (metier) => objet({
  intention: { type: "string", enum: intentionsDe(metier) },
  recherches: {
    type: "array",
    items: objet({ rayon: { type: "string", enum: rayonsDe(metier) }, requete: texteCourt, marque: texteOuNul })
  },
  articles_choisis: { type: "array", items: { type: "integer" } },
  quantite: { type: "integer" },
  prix_max: { type: ["number", "null"] },
  budget_panier: { type: ["number", "null"] },
  profil: { type: ["string", "null"], enum: [...PROFILS, null] },
  ambiance: { type: ["string", "null"], enum: [...AMBIANCES, null] },
  requete_guide: texteOuNul,
  langue: texteCourt
});

/* "skus" d'abord : l'IA choisit les articles, puis rédige en accord avec ce choix. */
const SCHEMA_VENDEUR = objet({
  skus: { type: "array", items: texteCourt },
  reply: texteCourt,
  introuvables: { type: "array", items: texteCourt }
});

/* ================= LECTURE DE LA DEMANDE ================= */
const listeSku = (valeur, max) =>
  (Array.isArray(valeur) ? valeur : []).filter((s) => typeof s === "string" && s && s.length <= 80).slice(0, max);

/* Ajout, retrait ou quantité modifiée au doigt : la borne prévient le conseiller, sans message écrit. */
function lireEvenement(liste) {
  const changements = (Array.isArray(liste) ? liste : [])
    .filter((c) => typeof c?.sku_base === "string" && c.sku_base && c.sku_base.length <= 80)
    .slice(0, 20)
    .map((c) => ({
      sku_base: c.sku_base,
      avant: Math.min(99, Math.max(0, Math.trunc(c.avant) || 0)),
      apres: Math.min(99, Math.max(0, Math.trunc(c.apres) || 0))
    }))
    .filter((c) => c.avant !== c.apres);
  return changements.length ? changements : null;
}

/* Parcours « Composer un panier » : trois réponses touchées à l'écran, aucun message à interpréter. */
const ROLES = ["phare", "sensoriel", "soin", "finale"];
function lireComposition(c) {
  if (!c || !PROFILS.includes(c.profil) || !AMBIANCES.includes(c.ambiance) || !Number.isFinite(c.budget)) return null;
  return {
    profil: c.profil,
    ambiance: c.ambiance,
    budget: Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, Math.round(c.budget))),
    garder: (Array.isArray(c.garder) ? c.garder : [])
      .filter((g) => typeof g?.sku_base === "string" && g.sku_base.length <= 80 && ROLES.includes(g.role)).slice(0, 3),
    exclus: listeSku(c.exclus, 200)
  };
}

function lireDemande(corps) {
  const composition = lireComposition(corps?.composer);
  if (corps?.composer && !composition) throw new ErreurPublique("Profil, ambiance et budget attendus.");
  if (composition) return { composition, langueEcran: lireLangue(corps.langue), voiceRequested: corps.voice === true };
  const message = typeof corps?.message === "string" ? corps.message.trim().slice(0, 2000) : "";
  const evenement = lireEvenement(corps?.event);
  if (!message && !evenement) throw new ErreurPublique("Message vide.");
  const history = (Array.isArray(corps.history) ? corps.history : [])
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
    .slice(-40)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  const panier = (Array.isArray(corps.cart) ? corps.cart : [])
    .filter((l) => typeof l?.sku_base === "string")
    .slice(0, 50)
    .map((l) => ({ sku_base: l.sku_base.slice(0, 80), quantite: Math.min(99, Math.max(1, Math.trunc(l.quantite) || 1)) }));
  return {
    message: evenement ? "" : message,
    evenement,
    history,
    /* lu dans l'échange entier, avant que les messages anciens ou longs ne soient coupés */
    rappelDonne: rappelDejaDonne(Array.isArray(corps.history) ? corps.history : []),
    panier,
    affiches: listeSku(corps.shown, 10),       /* dernière liste à l'écran, dans l'ordre */
    dejaProposes: listeSku(corps.seen, 200),
    /* langue de l'échange ou drapeau choisi : départage les messages trop courts */
    langueEcran: /^[a-z]{2}$/.test(corps.langue) ? corps.langue : "fr",
    voiceRequested: corps.voice === true       /* la voix est payante : uniquement à la demande */
  };
}

/* ================= GUIDES EXPERTS ================= */
/* La base ne fournit pas de fonction de recherche pour les guides : la similarité est calculée ici.
   Les embeddings d'OpenAI sont normalisés, le produit scalaire suffit. */
let cacheGuides = { expire: 0, guides: [] };

async function chargerGuides() {
  if (cacheGuides.expire > Date.now()) return cacheGuides.guides;
  const { data } = await supabase("guides_experts?select=titre,contenu,embedding&embedding=not.is.null&limit=500");
  const guides = data.map((g) => ({ ...g, embedding: Float32Array.from(JSON.parse(g.embedding)) }));
  cacheGuides = { expire: Date.now() + 5 * 60 * 1000, guides };
  return guides;
}

async function chercherGuides(embedding) {
  if (!embedding) return [];
  const guides = await chargerGuides();
  return guides
    .map((g) => ({ g, score: g.embedding.reduce((s, v, i) => s + v * embedding[i], 0) }))
    .filter(({ score }) => score >= SEUIL_GUIDES)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ g }) => ({ titre: nettoyer(g.titre), contenu: nettoyer(g.contenu).slice(0, 2500) }));
}

/* ================= VOIX ================= */
const synthetiserVoix = (reply, voix) => lireAVoixHaute(reply, voix).catch((err) => {
  console.error("Voix indisponible :", err);
  return null;
});

/* ================= CONSTRUCTION DE LA RÉPONSE ================= */
const ficheIA = (p) => ({
  sku_base: p.sku_base, marque: nettoyer(p.marque), modele: nettoyer(p.modele), categorie: nettoyer(p.categorie),
  prix_conseille_eur: p.prix_conseille_eur, sens_associe: nettoyer(p.sens_associe),
  mode_stimulation: nettoyer(p.mode_stimulation), profil_et_age: nettoyer(p.profil_et_age),
  niveau_experience: nettoyer(p.niveau_experience), compatibilite_soin: nettoyer(p.compatibilite_soin),
  description: nettoyer(p.description_courte).slice(0, 600)
});

const nomCourt = (p) => `${nettoyer(p.marque)} - ${nettoyer(p.modele)}`;

function quotaPour(nbRayons) {
  if (nbRayons === 0) return "aucun article";
  if (nbRayons === 1) return "3 articles différents (jusqu'à 6 si le client demande toute une gamme)";
  if (nbRayons <= 4) return `2 articles différents par rayon, soit ${nbRayons * 2} au total`;
  return "1 article phare par rayon, 10 au maximum";
}

function decrireEvenement(evenement, connus) {
  const lignes = evenement.filter((c) => connus.has(c.sku_base)).map(({ sku_base, avant, apres }) => {
    const nom = nomCourt(connus.get(sku_base));
    if (!avant) return `ajout au panier : ${nom}${apres > 1 ? ` (${apres} exemplaires)` : ""}`;
    if (!apres) return `retrait du panier : ${nom}`;
    return `quantité modifiée : ${nom}, de ${avant} à ${apres}`;
  });
  return lignes.length ? `<evenement_borne>${lignes.join("\n")}</evenement_borne>` : null;
}

/* Le serveur choisit et additionne ; le texte vient d'un modèle fixe. Réponse immédiate, total toujours exact. */
async function repondreComposition({ composition, langueEcran }) {
  const panier = await composerPanier(composition);
  if (!panier) return { reply: texteRien(langueEcran), products: [], composition: null };
  return {
    reply: texteComposition(langueEcran, { ...panier, budget: composition.budget }),
    langue: langueEcran,
    products: [],
    composition: {
      budget: composition.budget, total: panier.total, part: panier.part,
      articles: panier.articles.map((p) => ({ ...produitPublic(p), role: p.role }))
    }
  };
}

async function router(demande, connus, metier) {
  const { message, history, panier, affiches, langueEcran } = demande;
  const contexte = {
    langue_ecran: langueEcran,
    panier: panier.map((l) => connus.get(l.sku_base)).filter(Boolean).map(nomCourt),
    derniere_liste: affiches.map((s, i) => connus.has(s) && `${i + 1}. ${nomCourt(connus.get(s))}`).filter(Boolean)
  };
  try {
    const plan = await interrogerIA({
      model: MODELE_ROUTEUR,
      temperature: 0,
      max_tokens: 700,
      nom: "routage",
      schema: schemaRouteur(metier),
      messages: [
        { role: "system", content: `${promptRouteur(metier)}\n\n<contexte>${JSON.stringify(contexte)}</contexte>` },
        ...history.slice(-8),
        { role: "user", content: message }
      ]
    });
    const vus = new Set();
    plan.recherches = plan.recherches.filter((r) => r.requete.trim() && !vus.has(r.rayon) && vus.add(r.rayon));
    plan.prix_max = plan.prix_max > 0 ? plan.prix_max : null;
    plan.budget_panier = plan.budget_panier >= BUDGET_MIN ? Math.min(BUDGET_MAX, plan.budget_panier) : null;
    plan.langue = plan.langue.toLowerCase().slice(0, 2);
    return plan;
  } catch (err) {
    if (err instanceof ErreurPublique) throw err;
    console.error("Routeur indisponible, recherche directe :", err);
    return {
      intention: "produit", recherches: [{ rayon: null, requete: message, marque: null }], articles_choisis: [], quantite: 1,
      prix_max: null, budget_panier: null, profil: null, ambiance: null, requete_guide: message, langue: langueEcran
    };
  }
}

async function repondre(demande, metier) {
  if (demande.composition) return repondreComposition(demande);
  const { evenement, history, panier, affiches, dejaProposes } = demande;
  const messagesClient = [...history.filter((m) => m.role === "user").map((m) => m.content), demande.message];
  const interdits = poppersInterdits(messagesClient);

  const connus = await produitsParSku([
    ...affiches, ...panier.map((l) => l.sku_base), ...(evenement || []).map((c) => c.sku_base)
  ]);
  const message = evenement ? decrireEvenement(evenement, connus) : demande.message;
  if (!message) throw new ErreurPublique("Article introuvable.", 404);
  const plan = await router({ ...demande, message }, connus, metier);
  if (evenement) {
    /* L'événement est rédigé en français par la borne : la langue vient de l'échange, et rien n'est à ajouter. */
    Object.assign(plan, { intention: "panier_modifie", langue: demande.langueEcran, prix_max: null });
    plan.recherches = plan.recherches.filter((r) => r.rayon && r.rayon !== "poppers");
  }
  const { langue } = plan;
  let { intention } = plan;

  /* Protocole poppers, temps 2 : les molécules ont déjà été expliquées, la réponse du client ouvre le rayon. */
  if (intention === "poppers_general" && history.some((m) => m.role === "assistant" && /hexyle?/i.test(m.content))) {
    intention = "produit";
    plan.recherches = [{ rayon: "poppers", requete: `poppers nitrite flacon ${message}`, marque: null }];
  }

  /* Au panier, seul l'ajout d'un flacon compte : ni son retrait, ni un autre article touché à côté de lui. */
  const flaconAjoute = !!evenement?.some((c) => c.apres > c.avant && connus.has(c.sku_base) && estPoppers(connus.get(c.sku_base)));
  const sujetPoppers = evenement ? flaconAjoute
    : parleDePoppers(message) || intention === "poppers_general" || plan.recherches.some((r) => r.rayon === "poppers");
  const clientConcerne = evenement ? flaconAjoute : demandePoppers(message, { intention, recherches: plan.recherches });

  /* « Composez-moi un panier à 200 € » : le serveur compose au plus près du plafond, l'IA ne fait que présenter. */
  const compose = metier.origine && plan.budget_panier && !evenement && !sujetPoppers && ["produit", "univers"].includes(intention)
    ? await composerPanier({
      profil: plan.profil || "neutre", ambiance: plan.ambiance || "sensuel", budget: plan.budget_panier, exclus: dejaProposes
    }).catch((err) => {
      console.error("Composition indisponible, recherche habituelle :", err);
      return null;
    })
    : null;
  if (compose) intention = "produit";

  /* Garde-fou 1 : contre-indication connue → aucun conseil poppers, sans passer par l'IA. */
  if (interdits && sujetPoppers) {
    return { reply: texteRefusPoppers(langue), products: [], poppersInterdits: true };
  }

  /* « le 2 », « 1, 3 » : lecture exacte des positions. « le rouge », « le Satisfyer » : position donnée par le routeur.
     L'IA qui rédige ne décide jamais d'un ajout, elle confirme ce qui est fait. */
  const listeAffichee = affiches.map((s) => connus.get(s));
  const numerosLus = !evenement && listeAffichee.length ? lireNumeros(message) : null;
  if (numerosLus) intention = "ajout_panier";
  const numeros = numerosLus || (intention === "ajout_panier" ? [...new Set(plan.articles_choisis)] : []);
  const horsListe = numeros.filter((n) => n < 1 || n > listeAffichee.length);
  const choisis = numeros.map((n) => listeAffichee[n - 1]).filter((p) => p && !(interdits && estPoppers(p)));
  /* « trois Rush » : quantité réellement ajoutable, plafonnée au stock restant. */
  const voulue = !numerosLus && choisis.length === 1 ? Math.min(99, Math.max(1, plan.quantite)) : 1;
  const dejaAuPanier = new Map(panier.map((l) => [l.sku_base, l.quantite]));
  const ajouts = choisis
    .map((p) => ({ ...p, quantite: Math.min(voulue, p.stock - (dejaAuPanier.get(p.sku_base) || 0)) }))
    .filter((p) => p.quantite > 0);
  const limites = choisis.filter((p) => (ajouts.find((a) => a.id === p.id)?.quantite || 0) < voulue);

  /* Protocole poppers, temps 1 : une question générale n'affiche aucun flacon. */
  const sansArticle = ["univers", "conseil_couple", "poppers_general", "scenario", "test", "panier", "salutation"];
  const recherches = compose || sansArticle.includes(intention) ? [] : plan.recherches.slice(0, MAX_ARTICLES);

  const requetes = [...recherches.map((r) => r.requete), ...(plan.requete_guide ? [plan.requete_guide] : [])];
  const vecteurs = await embeddings(requetes);
  const [resultats, guides] = await Promise.all([
    Promise.all(recherches.map((r, i) => chercherRayon(r, vecteurs[i], plan.prix_max))),
    chercherGuides(plan.requete_guide ? vecteurs.at(-1) : null).catch((err) => {
      console.error("Guides indisponibles :", err);
      return [];
    })
  ]);

  const lignesPanier = panier.filter((l) => connus.has(l.sku_base)).map((l) => ({ ...connus.get(l.sku_base), quantite: l.quantite }));
  const parRayon = recherches.length <= 1 ? 9 : recherches.length <= 4 ? 6 : 4;
  const candidats = new Map((compose?.articles || []).map((p) => [p.sku_base, p]));
  const listesBande = [];
  resultats.forEach((produits, i) => {
    let liste = filtrerLubrifiants(produits, [...lignesPanier, ...ajouts], recherches.map((r) => r.rayon));
    /* Le rayon poppers ne contient que des poppers, et aucun autre rayon n'en propose. */
    const { rayon } = recherches[i];
    if (rayon === "poppers") liste = liste.filter(estPoppers);
    if (interdits || (rayon && rayon !== "poppers")) liste = liste.filter((p) => !estPoppers(p));
    listesBande.push(liste);
    for (const p of selectionner(liste, dejaProposes, parRayon)) candidats.set(p.sku_base, p);
  });

  /* Garde-fou 2 : aucune fiche trouvée → réponse fixe, l'IA n'a pas l'occasion d'inventer un article. */
  if (intention === "produit" && !candidats.size) {
    return { reply: texteRien(langue), products: [], introuvables: lireIntrouvables(recherches.map((r) => r.marque || r.requete)) };
  }

  const totalPanier = lignesPanier.reduce((s, p) => s + Math.round(p.prix_conseille_eur * 100) * p.quantite, 0) / 100;
  const contexte = [
    `<intention>${intention}</intention>`,
    `<langue>${langue}</langue>`,
    `<quota>${evenement ? "2 à 4 articles complémentaires"
      : compose ? `ce panier est déjà composé pour ${compose.total} € : présente exactement les ${candidats.size} articles de <fiches>, tous dans "skus"`
      : quotaPour(recherches.length)}</quota>`,
    `<panier>${JSON.stringify(lignesPanier.map((p) => ({ quantite: p.quantite, ...ficheIA(p) })))}</panier>`,
    `<derniere_liste>${JSON.stringify((ajouts.length ? [] : listeAffichee).map((p, i) => p && { numero: i + 1, sku_base: p.sku_base, article: nomCourt(p) }).filter(Boolean))}</derniere_liste>`,
    `<ajout_confirme>${JSON.stringify(ajouts.map((p) => ({ quantite: p.quantite, ...ficheIA(p) })))}</ajout_confirme>`,
    horsListe.length ? `<hors_liste>Les numéros ${horsListe.join(", ")} n'existent pas dans la liste affichée (1 à ${listeAffichee.length}) : signale-le et demande de préciser.</hors_liste>` : "",
    `<guides>${JSON.stringify(guides)}</guides>`,
    `<fiches>${JSON.stringify([...candidats.values()].map(ficheIA))}</fiches>`,
    `Rédige "reply" dans la langue « ${langue} », quelle que soit la langue des fiches.`
  ].join("\n");

  let ia;
  try {
    ia = await interrogerIA({
      model: metier.modele,
      temperature: TEMPERATURE,
      max_tokens: 1400,
      nom: "conseil",
      schema: SCHEMA_VENDEUR,
      messages: [
        { role: "system", content: `${promptVendeur(metier)}\n\n${contexte}` },
        ...history.slice(-12).map((m) => (m.role === "assistant" ? { ...m, content: sansRappel(m.content) } : m)),
        /* Le choix est déjà résolu : on nomme l'article plutôt que de laisser l'IA réinterpréter « le 2 ». */
        { role: "user", content: ajouts.length ? `${message}\n(→ ${ajouts.map(nomCourt).join(" ; ")})` : message }
      ]
    });
  } catch (err) {
    if (!candidats.size && !ajouts.length) throw err;
    console.error("Vendeur indisponible, sélection directe :", err);
    ia = { reply: ajouts.length || evenement ? "" : texteSelection(langue), skus: [...candidats.keys()].slice(0, 3) };
  }

  /* Garde-fou 3 : seuls des articles réellement lus dans la base, et en stock, sortent d'ici. */
  const produits = compose ? compose.articles : [...new Set(ia.skus)].map((s) => candidats.get(s)).filter(Boolean).slice(0, MAX_ARTICLES);

  /* Garde-fou 4 : les montants cités doivent exister. */
  let reply = verifierReponse(ia.reply, [
    ...[...produits, ...lignesPanier, ...ajouts].map((p) => Number(p.prix_conseille_eur)),
    produits.reduce((s, p) => s + Number(p.prix_conseille_eur), 0),
    totalPanier,
    ...(compose ? [compose.total] : []),
    ...messagesClient.flatMap(montantsDans)
  ]);
  /* La confirmation d'ajout vient du serveur : elle nomme exactement ce qui entre dans le panier. */
  if (ajouts.length) reply = [texteAjout(langue, ajouts.map((p) => `${p.quantite} x ${nomCourt(p)}`)), reply].filter(Boolean).join("\n\n");
  if (limites.length) reply = [texteLimite(langue, limites.map(nomCourt)), reply].filter(Boolean).join("\n\n");
  if (!evenement) reply ||= texteSelection(langue);

  /* Garde-fou 5 : précautions poppers ajoutées automatiquement, une seule fois par échange, quand le client
     pose une question sur les poppers ou met un flacon au panier. */
  if (!demande.rappelDonne && (clientConcerne || ajouts.some(estPoppers))) {
    reply = ajouterSecurite(reply, langue);
  }

  /* Le reste des articles trouvés alimente la bande défilante : mêmes filtres de sécurité, aucun appel de plus. */
  const suggestions = alterner(listesBande, {
    max: MAX_SUGGESTIONS,
    exclus: [...produits, ...ajouts, ...lignesPanier].map((p) => p.sku_base)
  });

  /* Panier modifié : la liste que le client regarde reste en place, les idées passent en tête de la bande. */
  if (evenement) {
    return { reply, langue, products: [], suggestions: [...produits, ...suggestions].slice(0, MAX_SUGGESTIONS).map(produitPublic) };
  }

  return {
    reply,
    langue,
    products: produits.map(produitPublic),
    ...(intention === "produit" && { introuvables: lireIntrouvables(ia.introuvables) }),
    /* Pour les statistiques : le profil et le budget que le client a donnés pour un panier */
    ...(compose && { demande: { profil: plan.profil, budget: plan.budget_panier } }),
    ...(suggestions.length && { suggestions: suggestions.map(produitPublic) }),
    ...(THEMES_BANDE[intention] && { themeBande: THEMES_BANDE[intention] }),
    ...(ajouts.length && { cartAdd: ajouts.map((p) => ({ ...produitPublic(p), quantite: p.quantite })) }),
    ...(intention === "test" && { tab: "test" }),
    ...(intention === "panier" && { tab: "panier" }),
    ...(intention === "scenario" && lignesPanier.length && { scenario: true, signature: signer(reply) })
  };
}

export default async (req) => {
  try {
    const demande = lireDemande(await req.json().catch(() => null));
    const metier = await chargerMetier();
    const reponse = await repondre(demande, metier);
    const audioBase64 = demande.voiceRequested && reponse.reply ? await synthetiserVoix(reponse.reply, metier.voix) : null;
    return json({ ...reponse, audioBase64 });
  } catch (err) {
    if (err instanceof ErreurPublique) return json({ error: err.message }, err.status);
    console.error("chat :", err);
    return json({ error: "Le conseiller est momentanément indisponible." }, 502);
  }
};

export const config = {
  path: "/api/chat",
  method: "POST",
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
