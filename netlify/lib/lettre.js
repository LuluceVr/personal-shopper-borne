/* Lettre du client : le scénario intégral en écriture manuscrite, puis ses articles et le mot tamponné du vendeur.
   La page est composée ici, sans script ; chaque texte est échappé avant d'être affiché. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env, AVERTISSEMENT_POPPERS, nettoyer } from "./commun.js";
import { texteSecurite } from "./regles.js";

export const JOURS_CONSERVES = 30;
export const COFFRE = "lettres";
const JOUR_MS = 86400000;

/* Le texte vient de la borne : la signature prouve que c'est bien le conseiller qui l'a écrit. */
export const signer = (texte) =>
  createHmac("sha256", env("SUPABASE_SERVICE_ROLE_KEY")).update(`lettre:${texte}`).digest("base64url");
export function signatureValide(texte, signature) {
  const [a, b] = [Buffer.from(signer(texte)), Buffer.from(String(signature ?? ""))];
  return a.length === b.length && timingSafeEqual(a, b);
}

/* 3 caractères = jour d'expiration (la purge lit la date dans le nom, sans ouvrir la lettre), 10 = tirage au hasard.
   Assez court pour un QR code peu dense, assez long pour ne pas être deviné. */
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const jourActuel = (maintenant) => Math.floor(maintenant / JOUR_MS);
export function nouveauCode(maintenant = Date.now()) {
  const hasard = [...randomBytes(10)].map((o) => ALPHABET[o % 62]).join("");
  return `${(jourActuel(maintenant) + JOURS_CONSERVES).toString(36)}${hasard}`;
}
export const codeValide = (code) => /^[0-9a-z]{3}[0-9A-Za-z]{10}$/.test(code ?? "");
export const expiree = (code, maintenant = Date.now()) => parseInt(code.slice(0, 3), 36) < jourActuel(maintenant);
export const dateExpiration = (code) => new Date(parseInt(code.slice(0, 3), 36) * JOUR_MS);

const TEXTES = {
  fr: {
    titre: "Une lettre pour vous", idees: "Vos idées complices", articles: "Vos articles complices", vers: "Tournez la page", retour: "Relire la lettre",
    page: "Page {i} sur 2", sansArticle: "Votre panier était vide au moment d'écrire cette lettre. Passez nous voir : je vous montrerai de quoi l'accompagner.",
    signature: "Votre Personal Shopper", sceau: "VOTRE PERSONAL SHOPPER", devise: "AVEC TOUTE MA COMPLICITÉ",
    garde: "Cette lettre s'efface d'elle-même le {date}.", effacer: "L'effacer maintenant", confirmer: "Oui, l'effacer pour de bon",
    absente: "Cette lettre s'est envolée", absenteAide: "Elle a été effacée ou sa date est passée. Demandez-en une nouvelle à la borne, je l'écrirai avec plaisir.",
    effacee: "La lettre est effacée", effaceeAide: "Il n'en reste aucune trace chez nous. À très bientôt en boutique.",
    mots: [
      "Prenez votre temps, éteignez les téléphones et laissez la soirée faire le reste. Je n'ai rien vu, rien entendu… mais je suis ravi pour vous !",
      "Le plus beau des accessoires reste votre sourire. Les autres ne sont là que pour lui tenir compagnie.",
      "Une bougie, un peu d'audace et beaucoup de tendresse : vous avez déjà tout ce qu'il faut. Amusez-vous bien !",
      "Rien ne presse et rien n'est obligatoire. Gardez ce qui vous plaît, inventez le reste, et revenez me raconter… ou pas !",
      "Je vous confie cette petite histoire. À vous d'en écrire la plus belle page."
    ]
  },
  en: {
    titre: "A letter for you", idees: "Your playful ideas", articles: "Your chosen treasures", vers: "Turn the page", retour: "Read the letter again",
    page: "Page {i} of 2", sansArticle: "Your basket was empty when this letter was written. Come and see us: I'll show you what goes with it.",
    signature: "Your Personal Shopper", sceau: "YOUR PERSONAL SHOPPER", devise: "WITH ALL MY COMPLICITY",
    garde: "This letter erases itself on {date}.", effacer: "Erase it now", confirmer: "Yes, erase it for good",
    absente: "This letter has flown away", absenteAide: "It was erased or its date has passed. Ask for a new one at the kiosk, I'll gladly write it.",
    effacee: "The letter is erased", effaceeAide: "We keep no trace of it. See you soon in the shop.",
    mots: [
      "Take your time, switch off your phones and let the evening do the rest. I saw nothing, heard nothing… but I'm delighted for you!",
      "Your smile is still the finest accessory. The others are only here to keep it company.",
      "A candle, a little daring and a lot of tenderness: you already have everything you need. Enjoy!",
      "No rush, and nothing is compulsory. Keep what you like, invent the rest, and come back to tell me… or not!",
      "I'm entrusting you with this little story. The best page is yours to write."
    ]
  },
  es: {
    titre: "Una carta para usted", idees: "Sus ideas cómplices", articles: "Sus artículos cómplices", vers: "Pase la página", retour: "Releer la carta",
    page: "Página {i} de 2", sansArticle: "Su cesta estaba vacía al escribir esta carta. Venga a vernos: le enseñaré con qué acompañarla.",
    signature: "Su Personal Shopper", sceau: "SU PERSONAL SHOPPER", devise: "CON TODA MI COMPLICIDAD",
    garde: "Esta carta se borra sola el {date}.", effacer: "Borrarla ahora", confirmer: "Sí, borrarla para siempre",
    absente: "Esta carta ha volado", absenteAide: "Se ha borrado o su fecha ha pasado. Pida otra en el quiosco, la escribiré con gusto.",
    effacee: "La carta está borrada", effaceeAide: "No conservamos ningún rastro. Hasta pronto en la tienda.",
    mots: [
      "Tómense su tiempo, apaguen los teléfonos y dejen que la noche haga el resto. No he visto ni oído nada… ¡pero me alegro mucho!",
      "Su sonrisa sigue siendo el mejor accesorio. Los demás solo están aquí para hacerle compañía.",
      "Una vela, un poco de audacia y mucha ternura: ya tienen todo lo necesario. ¡Que lo disfruten!",
      "Sin prisa y sin obligación. Quédense con lo que les guste, inventen el resto y vuelvan a contármelo… ¡o no!",
      "Les confío esta pequeña historia. La página más bonita la escriben ustedes."
    ]
  }
};
const LOCALES = { fr: "fr-FR", en: "en-GB", es: "es-ES" };
export const nombreMots = TEXTES.fr.mots.length;

const echapper = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const enGras = (t) => echapper(t).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*\*/g, "");

/* Texte intégral : titre en tête s'il est en gras, un paragraphe par ligne, précautions poppers à part. */
export function decouper(texte) {
  const lignes = String(texte).split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const premiere = lignes[0]?.match(/^\*\*([^*]+)\*\*[.:]?\s*(.*)$/s);
  if (premiere) {
    lignes.shift();
    if (premiere[2]) lignes.unshift(premiere[2]);
  }
  return {
    titre: premiere ? premiere[1].trim() : null,
    paragraphes: lignes.filter((l) => !l.startsWith("⚠️")),
    precautions: lignes.filter((l) => l.startsWith("⚠️")).map((l) => l.replace(/^⚠️\s*/u, ""))
  };
}

const COIN = '<svg class="coin" viewBox="0 0 100 100" aria-hidden="true"><path d="M4 96V34C4 16 16 4 34 4h62M12 88V38c0-16 10-26 26-26h50"/><path d="M12 60c10-2 14-10 8-15s-12 2-7 6M60 12c-2 10-10 14-15 8s2-12 6-7"/><circle cx="25" cy="25" r="7"/><path d="M29 19a7 7 0 1 0 2 9 6 6 0 0 1-2-9Z" class="plein"/><path d="m44 40 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" class="plein"/></svg>';
const cadre = '<div class="cadre" aria-hidden="true">' + COIN.repeat(4) + "</div>";

function document_({ langue, titre, classe, corps }) {
  return `<!DOCTYPE html>
<html lang="${langue}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#120c26">
<title>${echapper(titre)}</title>
<link rel="stylesheet" href="/lettre.css">
</head>
<body class="${classe}">
${corps}
</body>
</html>`;
}

/* Pièce de monnaie : couronne perlée, légende sur le pourtour, profil gravé du vendeur. */
function sceau(t) {
  const perles = Array.from({ length: 60 }, (_, i) => {
    const a = (i * Math.PI) / 30;
    return `<circle cx="${(150 + 141 * Math.cos(a)).toFixed(1)}" cy="${(150 + 141 * Math.sin(a)).toFixed(1)}" r="2.6"/>`;
  }).join("");
  return `<svg class="sceau" viewBox="0 0 300 300" role="img" aria-label="${echapper(t.signature)}">
<defs>
<radialGradient id="metal" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff3c9"/><stop offset=".35" stop-color="#ecc873"/><stop offset=".72" stop-color="#c4933a"/><stop offset="1" stop-color="#8b5f1c"/></radialGradient>
<linearGradient id="bord" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9ae"/><stop offset=".5" stop-color="#a87527"/><stop offset="1" stop-color="#f3d387"/></linearGradient>
<path id="haut" d="M150 150m-114 0a114 114 0 0 1 228 0"/><path id="bas" d="M150 150m-126 0a126 126 0 0 0 252 0"/>
</defs>
<circle cx="150" cy="150" r="149" fill="url(#bord)"/><circle cx="150" cy="150" r="145" fill="url(#metal)"/>
<g fill="#7c5316">${perles}</g>
<circle cx="150" cy="150" r="134" class="filet"/><circle cx="150" cy="150" r="103" class="filet"/>
<image href="/images/profil-piece.svg" x="80" y="51" width="138" height="198"/>
<text class="legende"><textPath href="#haut" startOffset="50%">${echapper(t.sceau)}</textPath></text>
<text class="legende petite"><textPath href="#bas" startOffset="50%">${echapper(t.devise)}</textPath></text>
</svg>`;
}

const vignette = (url) => `/.netlify/images?url=${encodeURIComponent(url)}&w=240&h=240&fit=contain&q=80`;

export function pageLettre(lettre, code, page) {
  const { langue } = lettre;
  const t = TEXTES[langue] || TEXTES.fr;
  /* La mention de précaution dépend du seul panier : sans flacon, elle n'apparaît nulle part, même citée dans le texte. */
  const avecFlacon = lettre.articles.some((a) => a.poppers);
  const numero = `<p class="folio">${t.page.replace("{i}", page)}</p>`;
  if (page === 1) {
    const { titre, paragraphes, precautions } = decouper(lettre.texte);
    const grand = titre || (lettre.genre === "idees" ? t.idees : t.titre);
    const corps = lettre.genre === "idees"
      ? `<ol class="idees">${paragraphes.map((p) => `<li>${enGras(p)}</li>`).join("")}</ol>`
      : paragraphes.map((p) => `<p>${enGras(p)}</p>`).join("\n");
    return document_({
      langue, titre: t.titre, classe: "lettre",
      corps: `<main class="feuille">${cadre}
<h1>${echapper(grand)}</h1>
<div class="manuscrit">${corps}</div>
${(avecFlacon ? precautions : []).map((p) => `<p class="precautions">${echapper(p)}</p>`).join("")}
<p class="paraphe">${echapper(t.signature)}</p>
${numero}</main>
<nav><a class="tourner" href="/s/${code}/articles">${t.vers}<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 24h33M28 11.500 40.500 24 28 36.500"/></svg></a></nav>`
    });
  }
  const date = dateExpiration(code).toLocaleDateString(LOCALES[langue] || "fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const articles = lettre.articles.map((a) => `<li>
<span class="medaillon">${a.image ? `<img src="${echapper(vignette(a.image))}" alt="" width="96" height="96">` : `<b>${echapper(a.marque.slice(0, 1))}</b>`}</span>
<span><strong>${echapper(a.nom)}</strong><small>${echapper(a.marque)}${a.quantite > 1 ? ` × ${a.quantite}` : ""}</small></span></li>`).join("");
  return document_({
    langue, titre: t.titre, classe: "articles",
    corps: `<main class="feuille">${cadre}
<h1>${t.articles}</h1>
${articles ? `<ul class="objets">${articles}</ul>` : `<p class="vide">${t.sansArticle}</p>`}
${avecFlacon ? `<p class="precautions">${echapper(langue === "fr" ? AVERTISSEMENT_POPPERS : texteSecurite(langue).replace(/^⚠️\s*/u, ""))}</p>` : ""}
<section class="mot"><blockquote>${echapper(t.mots[lettre.mot % t.mots.length])}</blockquote>${sceau(t)}</section>
${numero}</main>
<nav><a class="tourner" href="/s/${code}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M41 24H8M20 11.500 7.500 24 20 36.500"/></svg>${t.retour}</a></nav>
<footer><p>${t.garde.replace("{date}", date)}</p><details><summary>${t.effacer}</summary><form method="post" action="/s/${code}/effacer"><button>${t.confirmer}</button></form></details></footer>`
  });
}

export function pageAbsente(langue = "fr", effacee = false) {
  const t = TEXTES[langue] || TEXTES.fr;
  return document_({
    langue, titre: t.titre, classe: "absente",
    corps: `<main class="feuille">${cadre}<h1>${effacee ? t.effacee : t.absente}</h1><div class="manuscrit"><p>${effacee ? t.effaceeAide : t.absenteAide}</p></div>${sceau(t)}</main>`
  });
}

export const articleLettre = (p, quantite, nom, poppers) => ({
  marque: nettoyer(p.marque), nom, quantite, poppers,
  image: /^https?:\/\//i.test(p.url_image || "") ? p.url_image : null
});
