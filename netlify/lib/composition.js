/* Panier composé au plafond du budget : une pièce maîtresse, un complément sensoriel, un soin et, si besoin, une
   touche finale. Tout est calculé en centimes, sans IA : le total ne dépasse jamais le budget. */
import { supabase, COLONNES_PRODUIT, nettoyer } from "./commun.js";
import { cleVariante } from "./catalogue.js";
import { conditionRayons, dansRayons } from "./univers.js";
import { estPoppers, filtrerLubrifiants } from "./regles.js";

export const PROFILS = ["solo_femme", "solo_homme", "duo_hetero", "duo_femmes", "duo_hommes", "plusieurs"];
export const AMBIANCES = ["sensuel", "gourmand", "raffine", "ose", "intense"];
export const BUDGET_MIN = 30;
export const BUDGET_MAX = 600;
const PLANCHER = 0.85; /* part du budget à atteindre */
const CIBLE = 0.94;    /* au-delà, on préfère varier les paniers plutôt que gagner quelques centimes */

/* Liste blanche de rayons : rien de cru, de médical ni de technique n'entre dans un panier que le client n'a pas choisi. */
export const RAYONS = {
  ondes: ["Stimulateur à air pas de vibrations", "Stimulateur d'air avec vibration", "Stimulateurs > Pour clitoris"],
  vibro: ["Vibromasseurs Point G", "Vibrateurs de lapin", "Vibrateurs HI-TECH", "Vibromasseurs avec APP", "Mini-vibrateurs"],
  wand: ["Vibromasseur WAND", "Stimulateurs > Masseuses"],
  aDeux: ["Vibromasseur pour couples UD"],
  aDistance: ["Vibrateurs > Télécommande", "ufs vibrants", "Vibromasseurs avec APP"],
  masculin: ["Masturbateur automatique", "Divers masturbateurs"],
  anneau: ["Cockring avec vibration"],
  prostate: ["Spécial Prostatique"],
  harnais: ["Harnais > Harnais sans vibrations", "Harnais > Harnais anti-vibration"],
  massage: ["Bougies de massage", "Kits de massage", "Huiles aromatisées", "Huiles de massage sans saveur"],
  chaleur: ["Massages > Avec effet thermique", "massages > Avec effet thermique"],
  bain: ["Pour la salle de bain"],
  parfum: ["PHARMACIE > Parfums"],
  gourmand: ["Peinture corporelle comestible", "Poudres comestibles", "Huiles aromatisées", "Aux saveurs délicieuses"],
  jeux: ["Jeux de couple", "Jeux de cartes", "Jeux de dés", "Jeux de société"],
  role: ["Masques / masques pour les yeux", "Masques vénitiens", "Esclavage > Plumes", "Ensembles de servitude", "Fouets à coups doux"],
  liens: ["Réparer les menottes", "Ensembles de servitude"],
  parure: ["Lingerie sexy > Chaussettes", "Nuisette", "Lingerie sexy > Bodys", "Bijoux de corps"],
  eau: ["Lubrifiants > Base d'eau"],
  nettoyant: ["Jouets désinfectants"],
  protection: ["PRÉSESRVATIFS > Gamme Naturelle", "PRÉSESRVATIFS > Sensible", "Boîtes de 3"]
};

const PHARES = {
  solo_femme: { base: ["ondes", "vibro"], raffine: ["ondes", "vibro", "wand"], ose: ["aDistance", "vibro"], intense: ["wand", "vibro"] },
  solo_homme: { base: ["masculin"], ose: ["masculin", "prostate"], intense: ["masculin", "prostate"] },
  duo_hetero: { base: ["aDeux", "ondes", "wand"], ose: ["aDeux", "aDistance"], intense: ["aDeux", "wand", "aDistance"] },
  duo_femmes: { base: ["ondes", "wand"], ose: ["aDistance", "harnais"], intense: ["wand", "harnais", "aDistance"] },
  duo_hommes: { base: ["masculin", "anneau"], ose: ["prostate", "masculin"], intense: ["prostate", "masculin", "anneau"] },
  plusieurs: { base: ["wand", "aDistance", "aDeux"] },
  neutre: { base: ["aDeux", "wand", "ondes"] }
};
const COMPLEMENTS = {
  sensuel: ["massage", "bain", "parfum"],
  gourmand: ["gourmand"],
  raffine: ["parfum", "parure", "massage"],
  ose: ["role", "liens", "jeux"],
  intense: ["jeux", "chaleur", "role"]
};
const EN_SOLO = { ose: ["role", "parfum", "massage"], intense: ["chaleur", "massage", "parfum"] }; /* ni jeu à deux ni liens */
const JOUETS = ["ondes", "vibro", "wand", "aDeux", "aDistance", "masculin", "anneau", "prostate", "harnais"];

/* Pièces détachées, échantillons, formats crus et jeux sans version française. */
const ECARTES = new RegExp([
  "remplacement|couvercle|recharge(?!able)|pi[èe]ces? d[ée]tach|chargeur|\\bcaps?\\b|pr[ée]sentoir|testeur|[ée]chantillon|sachet|monodose|support de t|pince de table|adaptateur|t[êe]te de massage|\\b[1-5] ?ml\\b|unidose",
  "r[ée]alis|p[ée]nis|testic|vagin|\\banus|\\banal|\\bcul\\b|baise|porno|salope|slut|pute|sperme|gode|\\bplug|extreme|nettoyage vaginal",
  "poup[ée]e|b[ée]b[ée]|biberon|[ée]coli[èe]re|coll[ée]gi|\\bteen|lolita|petite fille|viol\\b"
].join("|"), "i");
const SANS_FRANCAIS = /(\/|\()\s*(es|en)\b|\b(ES|EN)\)?\s*$/;
const TAILLE_UNIQUE = /taille unique|one ?size|\bo\/s\b|unique/i;
const POUR_LUI = /pour (lui|homme|gar[çc]on)|\bhommes?\b|\bmen\b|\bman\b|\bhim\b|\bm[aâ]le\b|masculin|masturb/i;
const POUR_ELLE = /pour (elle|femme)|\bfemmes?\b|\bwom[ae]n\b|\bher\b|f[ée]minin|clitor/i;

export const centimes = (p) => Math.round(Number(p.prix_conseille_eur) * 100);

export function convient(p, famille, profil) {
  const nom = nettoyer(p.modele);
  const interdit = famille === "prostate" || famille === "anneau" ? /remplacement|couvercle|support de t|pince de table|adaptateur|r[ée]alis|testic|porno|extreme/i : ECARTES;
  if (!p.url_image || !(p.stock > 0) || !(centimes(p) > 0) || estPoppers(p) || interdit.test(nom)) return false;
  if (famille === "jeux" && SANS_FRANCAIS.test(nom) && !/\bfr\b/i.test(nom)) return false;
  /* Une taille ne se devine pas : la lingerie ne vient dans un panier automatique qu'en taille unique. */
  if (famille === "parure" && !TAILLE_UNIQUE.test(`${nom} ${nettoyer(p.description_courte)}`) && !dansRayons(p.categorie, ["Bijoux de corps"])) return false;
  if (["solo_femme", "duo_femmes"].includes(profil) && POUR_LUI.test(nom)) return false;
  if (["solo_homme", "duo_hommes"].includes(profil) && (POUR_ELLE.test(nom) || famille === "parure")) return false;
  return true;
}

export function rolesPour(profil, ambiance) {
  const phares = PHARES[profil] || PHARES.neutre;
  const enSolo = profil.startsWith("solo");
  return {
    phare: phares[ambiance] || phares.base,
    sensoriel: (enSolo && EN_SOLO[ambiance]) || COMPLEMENTS[ambiance],
    soin: profil === "plusieurs" ? ["protection", "eau"] : ["eau", "nettoyant"]
  };
}

async function lireRayons(familles, plafond) {
  const params = new URLSearchParams({
    select: COLONNES_PRODUIT, stock: "gt.0", prix_conseille_eur: `lte.${plafond / 100}`, limit: "1000",
    order: "prix_conseille_eur.desc,id", and: `(${conditionRayons(familles.flatMap((f) => RAYONS[f]))})`
  });
  return (await supabase(`products?${params}`)).data;
}

const melanger = (liste, hasard) => {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
};

/* Un article par modèle (pas deux couleurs), réparti sur toute l'échelle des prix. */
function echantillon(liste, max, hasard) {
  const vus = new Set();
  const uniques = melanger(liste, hasard).filter((p) => !vus.has(cleVariante(p)) && vus.add(cleVariante(p)))
    .sort((a, b) => centimes(a) - centimes(b));
  if (uniques.length <= max) return uniques;
  return Array.from({ length: max }, (_, i) => uniques[Math.floor(((i + hasard()) * uniques.length) / max)]);
}

/* Cœur du calcul, sans base de données : testé seul. viviers = { phare, sensoriel, soin } ; fixes = articles gardés. */
export function assembler(viviers, budget, { fixes = [], hasard = Math.random } = {}) {
  const plafond = Math.round(budget * 100);
  const acquis = fixes.reduce((s, p) => s + centimes(p), 0);
  const roles = ["phare", "sensoriel", "soin"].filter((r) => !fixes.some((p) => p.role === r) && viviers[r]?.length);
  const pris = new Set(fixes.map(cleVariante));
  const max = { phare: 60, sensoriel: 45, soin: 16 };
  /* Prix et modèle calculés une fois : la boucle ci-dessous passe des dizaines de milliers de fois dessus. */
  const preparer = (p, role) => ({ p: { ...p, role }, prix: centimes(p), cle: cleVariante(p) });
  const listes = roles.map((r) => echantillon(viviers[r].filter((p) => !pris.has(cleVariante(p))), max[r], hasard).map((p) => preparer(p, r)));
  /* Touche finale : un second complément, choisi pour s'approcher du plafond. */
  const finale = fixes.some((p) => p.role === "finale") || fixes.length + roles.length > 3 ? [] :
    echantillon([...(viviers.sensoriel || []), ...(viviers.finale || [])].filter((p) => !pris.has(cleVariante(p))), 160, hasard)
      .map((p) => preparer(p, "finale"));

  const seuil = plafond * CIBLE;
  const bons = [];
  let meilleur = null, trouves = 0;
  const choisis = fixes.map((p) => preparer(p, p.role));
  const retenir = (total, dernier) => {
    if (total < seuil && meilleur && total <= meilleur.total) return;
    const panier = { articles: (dernier ? [...choisis, dernier] : choisis).map((x) => x.p), total };
    if (!meilleur || total > meilleur.total) meilleur = panier;
    if (total < seuil) return;
    /* Échantillon uniforme de 3 000 paniers parmi tous ceux qui conviennent, pour ne pas favoriser les premiers. */
    if (++trouves <= 3000) bons.push(panier);
    else { const i = Math.floor(hasard() * trouves); if (i < 3000) bons[i] = panier; }
  };
  const parcourir = (rang, total) => {
    if (total > plafond) return;
    if (rang < listes.length) {
      for (const x of listes[rang]) {
        if (total + x.prix > plafond) break; /* listes triées par prix */
        if (choisis.some((c) => c.cle === x.cle)) continue;
        choisis.push(x);
        parcourir(rang + 1, total + x.prix);
        choisis.pop();
      }
      return;
    }
    if (choisis.length >= 2) retenir(total);
    if (total >= seuil || !finale.length) return;
    let bas = 0, haut = finale.length;
    while (bas < haut) { const m = (bas + haut) >> 1; if (finale[m].prix <= plafond - total) bas = m + 1; else haut = m; }
    for (let i = bas - 1; i >= Math.max(0, bas - 6); i--) {
      if (choisis.some((c) => c.cle === finale[i].cle)) continue;
      retenir(total + finale[i].prix, finale[i]);
      break;
    }
  };
  parcourir(0, acquis);
  if (!meilleur) return null;

  /* La pièce maîtresse doit l'être vraiment : elle est l'article le plus cher et pèse entre 35 et 88 % du total. */
  const equilibre = ({ articles, total }) => {
    const phare = articles.find((p) => p.role === "phare");
    if (!phare) return true;
    const part = centimes(phare) / total;
    return part >= 0.35 && part <= 0.88 && articles.every((p) => centimes(p) <= centimes(phare));
  };
  const equilibres = bons.filter(equilibre);
  const choix = equilibres.length ? equilibres : bons;
  const retenu = choix.length ? choix[Math.floor(hasard() * choix.length)] : meilleur;
  const ordre = ["phare", "sensoriel", "soin", "finale"];
  return {
    articles: [...retenu.articles].sort((a, b) => ordre.indexOf(a.role) - ordre.indexOf(b.role)),
    total: retenu.total / 100,
    part: retenu.total / plafond,
    atteint: retenu.total >= plafond * PLANCHER
  };
}

/* garder : articles conservés quand le client n'en remplace qu'un ({ sku_base, role }). exclus : déjà proposés. */
export async function composerPanier({ profil, ambiance, budget, garder = [], exclus = [] }, lire = lireRayons) {
  const roles = rolesPour(profil, ambiance);
  const plafond = Math.round(budget * 100);
  /* Gros budget : un second article de la famille phare peut servir de touche finale. */
  const [phares, sensoriels, soins] = await Promise.all([
    lire(roles.phare, Math.round(plafond * 0.88)),
    lire(roles.sensoriel, Math.round(plafond * 0.5)),
    lire(roles.soin, Math.round(Math.max(1500, plafond * 0.2)))
  ]);
  const filtrer = (liste, familles) => liste.filter((p) =>
    familles.some((f) => dansRayons(p.categorie, RAYONS[f]) && convient(p, f, profil)));
  const tous = {
    phare: filtrer(phares, roles.phare),
    sensoriel: filtrer(sensoriels, roles.sensoriel),
    soin: filtrerLubrifiants(filtrer(soins, roles.soin), [], ["toys_femmes"])
  };
  tous.sensoriel = filtrerLubrifiants(tous.sensoriel, [], ["toys_femmes"]);
  if (budget >= 150) tous.finale = tous.phare.filter((p) => centimes(p) <= plafond * 0.4);

  const connus = new Map([...phares, ...sensoriels, ...soins].map((p) => [p.sku_base, p]));
  const fixes = garder.filter((g) => connus.has(g.sku_base)).map((g) => ({ ...connus.get(g.sku_base), role: g.role }));
  const evites = new Set(exclus);
  const viviers = Object.fromEntries(Object.entries(tous).map(([role, liste]) => [role, liste.filter((p) => !evites.has(p.sku_base))]));

  let panier = assembler(viviers, budget, { fixes });
  /* Le tirage n'a pas trouvé 85 % : deux autres essais, avec une touche finale plus généreuse. */
  for (let essai = 0; essai < 2 && !panier?.atteint; essai++) {
    const large = assembler({ ...viviers, finale: viviers.phare.filter((p) => centimes(p) <= plafond * 0.5) }, budget, { fixes });
    if (large && (!panier || large.total > panier.total)) panier = large;
  }
  /* Tout a déjà été montré, ou il ne reste rien d'assez proche du plafond : on rouvre le choix. */
  if (!panier?.atteint && exclus.length) {
    const large = assembler(tous, budget, { fixes });
    if (large && (!panier || large.total > panier.total)) panier = large;
  }
  return panier;
}

export const estJouet = (p) => JOUETS.some((f) => dansRayons(p.categorie, RAYONS[f]));
