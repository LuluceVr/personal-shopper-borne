/* Les cinq univers d'origine du catalogue (l'administration peut en définir d'autres), définis par les rayons de la base (orthographe d'origine du fournisseur). */
export const UNIVERS = {
  femme: [
    "SEXTOYS > Jouets pour femmes", "SEXTOYS > Vibrateurs", "SEXTOYS > Godes sans vibration",
    "SEXTOYS > Jouets en métal", "SEXTOYS > Jouets en verre", "MODE ET LINGERIE > Lingerie Femme"
  ],
  homme: [
    "SEXTOYS > Jouets sexuels pour hommes", "MODE ET LINGERIE > Lingerie homme", "SEXTOYS > Poupées", "Spécial Prostatique",
    "Cages à pénis", "Anneaux péniens", "Sangles de pénis"
  ],
  couple: [
    "FÉTICHISME", "JEUX", "SEXTOYS > Harnais", "SEXTOYS > Anal", "SEXTOYS > kit Sex", "SEXTOYS > Électrostimulation",
    "SEXTOYS > Balançoires", "Vibromasseur pour couples", "Double Pénis"
  ],
  hygiene: [
    "PRÉSESRVATIFS", "PHARMACIE > Lubrifiants", "PHARMACIE > Désinfection", "PHARMACIE > Stimulants", "PHARMACIE > Compléments",
    "PHARMACIE > Coupe", "PHARMACIE > Tampon", "PHARMACIE > Lotion", "PHARMACIE > Pour le sexe oral", "PHARMACIE > Éclaircissant",
    "PHARMACIE > Hydratant", "PHARMACIE > Crème pour le visage", "PHARMACIE > Épilation",
    "Douche anale"
  ],
  ambiance: [
    "PHARMACIE > Pour les massages", "PHARMACIE > Parfums", "PHARMACIE > Encens", "PHARMACIE > Désodorisants",
    "PHARMACIE > Pour la salle de bain", "PHARMACIE > Peinture corporelle", "PHARMACIE > Poudres comestibles",
    "ARTICLES ASSORTIS", "Lingerie comestible"
  ]
};

/* « JEUX » ne doit reconnaître que le rayon, pas un mot au milieu d'un autre : on compare en respectant la casse. */
export const dansRayons = (categorie, rayons) => rayons.some((r) => String(categorie || "").includes(r));

const ORIGINE = Object.entries(UNIVERS).map(([cle, rayons]) => ({ cle, rayons }));
export const universDe = (categorie, univers = ORIGINE) => univers.filter((u) => dansRayons(categorie, u.rayons)).map((u) => u.cle);

const citer = (motif) => `"${motif.replace(/["\\]/g, "\\$&")}"`;
export const conditionRayons = (rayons) => `or(${rayons.map((r) => `categorie.like.${citer(`*${r}*`)}`).join(",")})`;

/* « bougies », « Présérvatif » : sans accent ni pluriel, chaque mot doit se trouver dans l'article. */
const VARIANTES = { a: "[aàâä]", c: "[cç]", e: "[eéèêë]", i: "[iîï]", o: "[oôö]", u: "[uùûü]" };
export function motifsRecherche(texte) {
  return String(texte ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/œ/g, "oe")
    .split(/[^a-z0-9]+/).filter((m) => m.length > 1).slice(0, 6)
    .map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m))
    .map((m) => [...m].map((l) => VARIANTES[l] || l).join(""));
}
export const conditionMots = (texte) => motifsRecherche(texte).map((motif) =>
  `or(${["marque", "modele", "categorie", "sku_base"].map((c) => `${c}.imatch.${citer(motif)}`).join(",")})`);
