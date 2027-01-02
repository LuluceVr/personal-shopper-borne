/* Borne « Conseiller Sensoriel & Personal Shopper » : socle Djinn Fizz (avatar, voix, lip-sync) + catalogue. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const VOICE_KEY = "personal_shopper_voice_v1";
  const MAX_IDEES = 5;
  const INACTIVITE_MS = 180000; /* laisse le temps de scanner un QR code */
  const DELAI_EFFACEMENT_S = 30;

  const DELAI_REACTION_MS = 1500; /* plusieurs touches rapprochées dans le panier = une seule réaction */

  let boutique = null; /* identité saisie dans l'administration ; null = réglages d'origine */

  /* ================= LANGUE DE L'ÉCRAN ================= */
  const LOCALES = { fr: "fr-FR", en: "en-GB", es: "es-ES" };
  let langue = "fr";
  const txt = (cle, valeurs = {}) => TEXTES[langue][cle].replace(/\{(\w+)\}/g, (_, nom) => valeurs[nom]);

  /* Dessins des icônes : 48 × 48, trait doré, un accent rose. Contenu fixe, jamais issu de la base. */
  const ICONES = {
    test: '<g class="voile"><rect x="4.5" y="36" width="6" height="7" rx="1.5"/><rect x="12.8" y="31" width="6" height="12" rx="1.5"/><rect x="21" y="25" width="6" height="18" rx="1.5"/><rect x="29.3" y="18" width="6" height="25" rx="1.5"/><rect x="37.5" y="10" width="6" height="33" rx="1.5"/></g><path class="rose" d="M14 22C4.5 15.5 6 7 10.6 7 12.6 7 14 8.7 14 10.2 14 8.7 15.4 7 17.4 7 22 7 23.5 15.5 14 22Z"/>',
    panier: '<path d="M13 19.5 20 7M35 19.5 28 7"/><path class="voile" d="M5 19.500h38l-4.2 19.800a3.5 3.5 0 0 1-3.4 2.700H12.600a3.5 3.5 0 0 1-3.4-2.700Z"/><path class="rose" d="M24 37.500C15 31.5 16.4 24 20.8 24 22.7 24 24 25.5 24 27 24 25.5 25.3 24 27.2 24 31.6 24 33 31.5 24 37.500Z"/>',
    plume: '<path class="rose" d="M43 4C44 9.5 42.8 14.5 40 18.5l-5.5.5 3.5 2.300C35.5 25 32.5 27.600 29 29.5l-5.5-.7 3 2.200C22.5 32.800 18.5 33.5 14.5 33 13.5 28.800 14.300 24.700 16.5 21l3.200 2.5-.9-5.800C21.200 14.700 24.200 12 27.5 9.800l2.300 2.900.3-4.5C34 6 38.300 4.600 43 4Z"/><path d="M4.5 44C12 33.5 22 21.5 36.5 10M4.5 44l4.5-1"/>',
    bougie: '<path class="rose" d="M24 4.500C29.5 10 30.5 13 30.5 15.500a6.5 6.5 0 0 1-13 0C17.5 12 21.5 10.5 24 4.500Z"/><path d="M24 26v-7"/><path class="voile" d="M11 26h26v14a3.5 3.5 0 0 1-3.5 3.500h-19A3.5 3.5 0 0 1 11 40Z"/><path d="M11 32c4.3 2.6 8.7-1.6 13 0s8.7 2.6 13 0"/>',
    piment: '<path class="rose" d="M23.5 16.500C27.5 13 33.5 14 35.5 18.5 38.5 27 33 36 24 40 17.5 42.8 10 43 4.5 40.5 13 38.5 18.5 33 20.3 25.5 21.2 21.8 21.5 18.5 23.5 16.500Z"/><path class="voile" d="M21.5 19C22 13.5 26 10.8 30.3 11.5 34.8 12.2 37.5 15.5 37 20.5 34.5 17.5 32.5 19.5 30.5 18 27.5 16 25 20 21.5 19Z"/><path d="M30.3 11.500C30.3 8 32.5 5.5 36.5 5M30.5 24.500C29.5 29.5 26.5 33 22.5 35.2"/>',
    souffle: '<path d="M4 16h19.500a5.5 5.5 0 1 0-5.5-5.500M4 24h15.500M4 32h11a5.5 5.5 0 1 1-5.5 5.5"/><g class="rose"><circle cx="34" cy="23.2" r="4.6"/><circle cx="40.2" cy="27.7" r="4.6"/><circle cx="37.8" cy="35" r="4.6"/><circle cx="30.2" cy="35" r="4.6"/><circle cx="27.8" cy="27.7" r="4.6"/></g><circle cx="34" cy="30" r="3.2" fill="#ffe082"/>',
    flacon: '<path d="M20.5 9C18.5 7 22.5 5.5 20.5 3M27.5 9C25.5 7 29.5 5.5 27.5 3"/><rect class="voile" x="17" y="12.5" width="14" height="7" rx="1.8"/><path class="voile" d="M19 19.500v2.500c-4.5 1.5-6.5 4.5-6.5 8.500v10a3.5 3.5 0 0 0 3.5 3.500h16a3.5 3.5 0 0 0 3.5-3.500v-10c0-4-2-7-6.5-8.500v-2.5"/><path class="rose" d="M12.5 29.500h23v9h-23Z"/>',
    masque: '<path class="rose" d="M24 17C20 11.5 22 5.5 28.5 3.5 32 8.5 30 14.5 24 17Z"/><path class="voile" d="M4 18.500C11 14.5 18 15 24 19 30 15 37 14.5 44 18.5 45 29 40 37 32.5 37 28 37 26.5 32 24 32 21.5 32 20 37 15.5 37 8 37 3 29 4 18.500Z"/><path d="M10 25.500C13 22.3 17.5 23 20 26.5 16.5 29.3 12.5 29 10 25.500ZM38 25.500C35 22.3 30.5 23 28 26.5 31.5 29.3 35.5 29 38 25.500Z" fill="#0b0714"/>'
  };

  /* theme : sélection affichée dans la bande défilante dès que l'envie est touchée */
  const ENVIES_ORIGINE = [
    { icone: "test", action: () => ouvrirTest() },
    { icone: "panier", action: () => ouvrirComposer() },
    { icone: "plume", theme: "decouverte" },
    { icone: "bougie", theme: "massage" },
    { icone: "piment", theme: "couple" },
    { icone: "souffle", theme: "womanizer" },
    { icone: "flacon" },
    { icone: "masque", theme: "scenario" }
  ];
  let envies = ENVIES_ORIGINE;
  const NIVEAUX = TEXTES.fr.niveaux;

  const SPRITES_ORIGINE = {
    repos: "images/professeur-repos.webp",
    parole: "images/professeur-parole.webp",
    reflexion: "images/professeur-reflexion.webp",
    clindoeil: "images/professeur-clindoeil.webp"
  };
  const SPRITES = { ...SPRITES_ORIGINE };
  /* Références conservées : sinon le navigateur peut libérer les images et la bouche prend du retard */
  const precharger = () => Object.values(SPRITES).map((src) => Object.assign(new Image(), { src }));
  let spritesPrecharges = precharger();

  /* ================= ÉTAT ================= */
  /* Tout reste en mémoire vive : rien du client n'est enregistré sur la tablette. */
  const etatInitial = () => ({
    historique: [],
    produits: [],          /* dernière liste affichée */
    proposes: new Set(),   /* SKU déjà vus, pour varier les propositions */
    panier: new Map(),     /* sku_base → { produit, quantite } */
    idees: [],             /* panier de scénarios */
    scenario: null,        /* { texte, signature } : dernière histoire écrite par le conseiller */
    lettre: null,          /* adresse de la dernière lettre mise en ligne */
    composer: null,        /* { etape, profil, ambiance, budget, resultat } */
    composes: new Set(),   /* SKU déjà proposés dans un panier composé */
    aNavigue: false,
    bilan: { profils: new Set(), ambiances: new Set(), budgets: [], recommandes: new Set(), ajoutes: new Set(), absents: new Set(), bon: false },
    langueEchange: null,   /* langue de la dernière réponse du conseiller */
    fiches: new Map(),     /* textes improvisés pour ce client : langue + SKU → fiche */
    panierVu: new Map(),   /* sku_base → quantité connue du conseiller */
    test: null             /* { mode, parNiveau, niveau, atteint, tirage, dejaTires } */
  });
  let etat = etatInitial();
  let session = new AbortController(); /* annulé au changement de client : aucune réponse ne fuit vers le suivant */
  let occupe = false;

  /* ================= OUTILS ================= */
  const el = (balise, classe, texte) => {
    const n = document.createElement(balise);
    if (classe) n.className = classe;
    if (texte !== undefined) n.textContent = texte;
    return n;
  };
  /* Petite icône dessinée dans index.html (<symbol id="ico-…">) */
  const icone = (nom) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ico");
    svg.setAttribute("aria-hidden", "true");
    svg.append(document.createElementNS(svg.namespaceURI, "use"));
    svg.firstChild.setAttribute("href", `#ico-${nom}`);
    return svg;
  };
  const icone48 = (nom) => { const svg = icone(nom); svg.removeAttribute("class"); return svg; };
  const enCentimes = (prix) => Math.round(Number(prix) * 100);
  const euros = (centimes) => (centimes / 100).toLocaleString(LOCALES[langue], { style: "currency", currency: "EUR" });
  const eurosRonds = (montant) => montant.toLocaleString(LOCALES[langue], { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  /* Photo réduite par le CDN d'images ; si la réduction échoue, la photo d'origine prend le relais. */
  const reduite = (url, cote) => `/.netlify/images?url=${encodeURIComponent(url)}&w=${cote}&h=${cote}&fit=contain&q=78`;

  /* Une seule tentative de secours : une photo introuvable ne doit pas être redemandée sans fin. */
  function photoReduite(img, url, cote, surEchec) {
    let secours = false;
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (secours) { surEchec(); return; }
      secours = true;
      img.src = url;
    });
    img.src = reduite(url, cote);
  }

  let minuterieToast;
  function toast(message, nomIcone) {
    $("toast").replaceChildren(message, ...(nomIcone ? [icone(nomIcone)] : []));
    $("toast").classList.add("show");
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => $("toast").classList.remove("show"), 2400);
  }

  /* Le test et la composition s'ouvrent depuis les envies : leur section reste « Conseils ». */
  const SECTIONS = { test: "conseils", composer: "conseils" };
  let ongletCourant = "conseils";
  function ouvrirOnglet(nom) {
    ongletCourant = nom;
    const section = SECTIONS[nom] || nom;
    $("borne").dataset.onglet = nom;
    document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === section)));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${nom}`));
    if (nom === "catalogue") ouvrirCatalogue();
    if (nom === "panier" && etat.panier.size) afficherQrBon();
  }
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => ouvrirOnglet(t.dataset.tab)));

  /* ================= AVATAR ================= */
  const avatar = $("avatar-wrapper");
  const image = $("shopper-img");
  let expressionTimer = null, mouthTimer = null, mouthStopTimer = null, mouthFrame = null;
  let audioEnCours = null, clinDoeilPrevu = false;

  /* Image personnalisée introuvable : retour au repos, puis au conseiller d'origine, sans boucle. */
  image.addEventListener("error", () => {
    if (!image.src.endsWith(SPRITES.repos)) image.src = SPRITES.repos;
    else if (SPRITES.repos !== SPRITES_ORIGINE.repos) { Object.assign(SPRITES, SPRITES_ORIGINE); image.src = SPRITES.repos; }
  });

  function setAvatarState(state) {
    avatar.classList.remove("state-idle", "state-listening", "state-bounce");
    avatar.classList.add(state);
  }
  function rebond() {
    setAvatarState("state-bounce");
    setTimeout(() => avatar.classList.contains("state-bounce") && setAvatarState("state-idle"), 600);
  }
  function clearExpression() {
    clearTimeout(expressionTimer);
    expressionTimer = null;
    image.src = SPRITES.repos;
  }
  function clinDoeil() {
    clearExpression();
    image.src = SPRITES.clindoeil;
    rebond();
    expressionTimer = setTimeout(clearExpression, 1500);
  }

  /* ================= VOIX ET LIP-SYNC ================= */
  const MOUTH_STEP = 0.02; /* analyse de la voix par pas de 20 ms */
  const MOUTH_LEAD = 0.03; /* légère avance, pour compenser l'affichage de l'image */

  function haltMouth() {
    clearInterval(mouthTimer);
    clearTimeout(mouthStopTimer);
    cancelAnimationFrame(mouthFrame);
    mouthTimer = mouthStopTimer = mouthFrame = null;
    image.classList.remove("speaking");
  }

  function startMouthAnimation() {
    haltMouth();
    clearExpression();
    image.classList.add("speaking");
    let ouverte = false;
    mouthTimer = setInterval(() => {
      ouverte = !ouverte;
      image.src = ouverte ? SPRITES.parole : SPRITES.repos;
    }, 170);
  }

  /* Bouche ouverte sur les syllabes, fermée entre elles et pendant les pauses */
  async function buildMouthCues(audioBase64) {
    const bytes = Uint8Array.from(atob(audioBase64), (c) => c.charCodeAt(0));
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const buffer = await new OfflineCtx(1, 1, 24000).decodeAudioData(bytes.buffer);
    const samples = buffer.getChannelData(0);
    const size = Math.round(buffer.sampleRate * MOUTH_STEP);

    const levels = [];
    for (let i = 0; i < samples.length; i += size) {
      const end = Math.min(i + size, samples.length);
      let sum = 0;
      for (let j = i; j < end; j++) sum += samples[j] * samples[j];
      levels.push(Math.sqrt(sum / (end - i)));
    }
    const average = (list, center, radius) => {
      const part = list.slice(Math.max(0, center - radius), center + radius + 1);
      return part.reduce((total, v) => total + v, 0) / part.length;
    };
    const smooth = levels.map((_, i) => average(levels, i, 1));
    const loud = [...levels].sort((x, y) => x - y)[Math.floor(levels.length * 0.95)] || 0;
    const cues = smooth.map((v, i) => v > loud * 0.12 && v >= average(smooth, i, 7) * 0.95);

    /* Supprime les battements de moins de 60 ms, qui feraient clignoter l'image */
    for (let start = 0; start < cues.length;) {
      let end = start + 1;
      while (end < cues.length && cues[end] === cues[start]) end++;
      if (start > 0 && end - start < 3) cues.fill(cues[start - 1], start, end);
      start = end;
    }
    return cues;
  }

  /* Suit la position réelle de lecture : la bouche reste calée même si le son démarre en retard */
  function followVoice(audio, cues) {
    haltMouth();
    clearExpression();
    image.classList.add("speaking");
    let etaitOuverte = false;
    const tick = () => {
      const ouverte = !audio.paused && !!cues[Math.floor((audio.currentTime + MOUTH_LEAD) / MOUTH_STEP)];
      if (ouverte !== etaitOuverte) {
        image.src = ouverte ? SPRITES.parole : SPRITES.repos;
        etaitOuverte = ouverte;
      }
      mouthFrame = requestAnimationFrame(tick);
    };
    tick();
  }

  function stopMouthAnimation() {
    haltMouth();
    clearExpression();
    if (clinDoeilPrevu) {
      clinDoeilPrevu = false;
      clinDoeil();
    }
  }

  function couperVoix() {
    audioEnCours?.pause();
    audioEnCours = null;
  }

  /* La voix est payante : désactivée par défaut, le choix est mémorisé sur cette tablette */
  let voixActive = false;
  try { voixActive = localStorage.getItem(VOICE_KEY) === "on"; } catch { /* stockage bloqué */ }

  function afficherBoutonVoix() {
    $("btn-voice").setAttribute("aria-checked", String(voixActive));
    $("btn-voice").replaceChildren(icone48(voixActive ? "voix-oui" : "voix-non"), el("span", "", txt(voixActive ? "voixOui" : "voixNon")));
  }
  $("btn-voice").addEventListener("click", () => {
    voixActive = !voixActive;
    afficherBoutonVoix();
    try { localStorage.setItem(VOICE_KEY, voixActive ? "on" : "off"); } catch { /* vaut jusqu'au rechargement */ }
    if (!voixActive && audioEnCours) {
      couperVoix();
      stopMouthAnimation();
    }
  });
  afficherBoutonVoix();

  /* Texte seul + gras : aucune balise venant de l'IA ou de la base n'est interprétée */
  const ICONES_BULLE = { "⚠️": "attention", "✔": "coche" };
  const avecIcones = (texte) => texte.split(/(⚠️|✔)/).map((bout) => ICONES_BULLE[bout] ? icone(ICONES_BULLE[bout]) : bout);

  function ecrireBulle(texte) {
    const bulle = $("speech-text");
    bulle.replaceChildren(...texte.split(/(\*\*[^*]+\*\*)/).flatMap((bout) => {
      if (!(bout.startsWith("**") && bout.endsWith("**") && bout.length > 4)) return avecIcones(bout);
      const gras = el("strong");
      gras.append(...avecIcones(bout.slice(2, -2)));
      return [gras];
    }));
    bulle.scrollTop = 0;
    signalerSuite();
    $("speech-bubble").classList.toggle("bienvenue", texte === txt("accueil"));
    document.querySelector(".shopper-pane").classList.toggle("long-reply", texte.length > 300);
  }

  /* Voile et flèche en bas de la bulle tant qu'il reste du texte plus bas */
  function signalerSuite() {
    const b = $("speech-text");
    $("lecture").classList.toggle("suite", b.scrollHeight - b.clientHeight - b.scrollTop > 6);
  }
  $("speech-text").addEventListener("scroll", signalerSuite, { passive: true });
  new ResizeObserver(signalerSuite).observe($("speech-text"));
  $("lire-suite").addEventListener("click", () => {
    const b = $("speech-text");
    b.scrollBy({ top: Math.max(40, b.clientHeight - 52), behavior: mouvementReduit.matches ? "auto" : "smooth" });
  });

  async function parler(texte, audioBase64 = null) {
    ecrireBulle(texte);
    couperVoix();
    if (!audioBase64 || !voixActive) {
      startMouthAnimation();
      mouthStopTimer = setTimeout(stopMouthAnimation, Math.min(3500, Math.max(1200, texte.length * 45)));
      return;
    }
    const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
    audioEnCours = audio;
    let cues = null;
    try {
      cues = await buildMouthCues(audioBase64);
    } catch (err) {
      console.warn("Analyse de la voix impossible, animation simple :", err);
    }
    if (audioEnCours !== audio) return; /* une autre action a pris le relais */
    const fin = () => {
      if (audioEnCours !== audio) return;
      audioEnCours = null;
      stopMouthAnimation();
    };
    audio.onplaying = () => {
      if (audioEnCours !== audio) return;
      if (cues) followVoice(audio, cues);
      else startMouthAnimation();
    };
    audio.onended = fin;
    audio.onerror = fin;
    audio.play().catch(fin);
  }

  /* ================= TCHAT ================= */
  function setOccupe(oui) {
    occupe = oui;
    $("chat-send").disabled = oui;
    $("btn-autre").disabled = oui;
    $("btn-basket-products").disabled = oui || !etat.idees.length;
    avatar.classList.toggle("state-thinking", oui);
  }

  /* bande : ce que la bande défilante cherche pendant la réflexion (null = la garder telle quelle) */
  async function envoyer(message, bande = { message }) {
    if (occupe || !message.trim()) return;
    const { signal } = session;
    const ongletDepart = ongletCourant; /* un client parti ailleurs entre-temps n'est pas ramené de force */
    annulerReaction(); /* le message part avec le panier à jour : une seule réponse suffit */
    noterPanierVu();
    setOccupe(true);
    clearTimeout(minuterieSaisie);
    if (bande) chargerBande(bande);
    clinDoeilPrevu = false;
    couperVoix();
    haltMouth();
    clearExpression();
    image.src = SPRITES.reflexion;
    ecrireBulle(txt("reflexion"));
    const debut = Date.now();

    let data = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          message,
          history: etat.historique,
          voice: voixActive,
          langue: etat.langueEchange || langue,
          shown: etat.produits.map((p) => p.sku_base),
          seen: [...etat.proposes],
          cart: [...etat.panier.values()].map((l) => ({ sku_base: l.produit.sku_base, quantite: l.quantite }))
        })
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    } catch (err) {
      if (signal.aborted) return;
      console.error("Conseil indisponible :", err);
      data = null;
    }
    /* Réflexion visible au moins 1,5 s, pour éviter un clignotement */
    await new Promise((r) => setTimeout(r, Math.max(0, 1500 - (Date.now() - debut))));
    if (signal.aborted) return;
    setOccupe(false);

    if (!data) {
      parler(txt("chatPanne"));
      return;
    }

    etat.historique.push({ role: "user", content: message }, { role: "assistant", content: data.reply });
    if (data.langue) etat.langueEchange = data.langue;
    (data.introuvables || []).forEach((t) => etat.bilan.absents.add(t));
    if (data.demande) noterDemande(data.demande);
    if (data.poppersInterdits) {
      etat.produits = etat.produits.filter((p) => !p.avertissement);
      afficherProduits();
      retirerPoppersDeLaBande();
    }
    if (data.products.length) {
      etat.produits = data.products;
      data.products.forEach((p) => { etat.proposes.add(p.sku_base); etat.bilan.recommandes.add(p.sku_base); });
      afficherProduits();
      if (ongletCourant === ongletDepart) ouvrirOnglet("conseils");
    }
    if (data.suggestions) afficherBande(data.suggestions, "demande");
    else if (data.themeBande && data.themeBande !== bandeTheme && !bande?.theme) chargerBande({ theme: data.themeBande });
    (data.cartAdd || []).forEach((p) => ajouterAuPanier(p, { quantite: p.quantite, depuis: $("speech-bubble") }));
    /* sa réponse commente déjà ces ajouts-là */
    (data.cartAdd || []).forEach((p) => { if (etat.panier.has(p.sku_base)) etat.panierVu.set(p.sku_base, etat.panier.get(p.sku_base).quantite); });
    if (data.scenario) etat.scenario = { texte: data.reply, signature: data.signature };
    $("scenario-bar").classList.toggle("hidden", !data.scenario);
    if (ongletCourant === ongletDepart) {
      if (data.scenario) ouvrirOnglet("conseils");
      if (data.tab === "test") ouvrirTest();
      else if (data.tab) ouvrirOnglet(data.tab);
    }

    clinDoeilPrevu = true;
    parler(data.reply, data.audioBase64);
    if (panierAChange()) signalerPanier(); /* article touché pendant que le conseiller réfléchissait */
  }

  $("chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const message = $("chat-input").value.trim();
    if (!message || occupe) return;
    $("chat-input").value = "";
    $("chat-input").blur(); /* referme le clavier de la tablette */
    envoyer(message);
  });
  $("chat-input").addEventListener("focus", () => setAvatarState("state-listening"));
  $("chat-input").addEventListener("blur", () => setAvatarState("state-idle"));

  function afficherEnvies() {
    $("chips").replaceChildren(...envies.map((envie, i) => {
      const [titre, detail, message] = envie.message ? [boutique.textes[langue].envies[i].titre, boutique.textes[langue].envies[i].detail, envie.message]
        : TEXTES[langue].envies[envie.icone];
      const b = el("button", "chip-btn");
      b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONES[envie.icone]}</svg>`;
      b.append(el("span", "", titre), el("small", "", detail));
      b.addEventListener("click", () => {
        if (envie.action) envie.action();
        else envoyer(message, envie.theme ? { theme: envie.theme } : envie.message ? { message } : null);
      });
      return b;
    }));
  }

  /* ================= CARTES PRODUITS ================= */
  function afficherProduits() {
    const vide = !etat.produits.length;
    $("view-envies").classList.toggle("hidden", !vide);
    $("view-products").classList.toggle("hidden", vide);
    $("products-title").textContent = txt("selection", { n: etat.produits.length });
    $("products-grid").replaceChildren(...etat.produits.map((p, i) => carteProduit(p, { numero: i + 1 })));
    $("products-scroll").scrollTop = 0;
  }

  function poserPhoto(cadre, p, cote = 480) {
    cadre.classList.remove("no-photo");
    const sansPhoto = () => {
      cadre.classList.add("no-photo");
      cadre.querySelector("img")?.remove();
      cadre.prepend(el("span", "", p.marque));
    };
    if (!p.url_image) { sansPhoto(); return; }
    const img = el("img");
    img.alt = `${p.marque} ${p.modele}`;
    img.referrerPolicy = "no-referrer";
    if (cote < 480) img.loading = "lazy";
    photoReduite(img, p.url_image, cote, () => { if (img.isConnected) sansPhoto(); });
    cadre.prepend(img);
  }

  /* silencieux : article touché en navigation libre (catalogue, marque). Ni IA pour la fiche, ni commentaire du vendeur. */
  function boutonMarque(p) {
    const b = el("button", "product-brand", p.marque);
    b.type = "button";
    b.append(icone("suite"));
    b.setAttribute("aria-label", txt("voirMarque", { marque: p.marque }));
    b.addEventListener("click", () => ouvrirMarque(p.marque));
    return b;
  }

  function carteProduit(p, { numero, silencieux = false, role, remplacer } = {}) {
    const carte = el("article", "product-card");
    /* Seules la photo et la marque ouvrent une fenêtre : le reste de la carte ne réagit pas au toucher. */
    const photo = el("button", "product-photo");
    photo.type = "button";
    photo.setAttribute("aria-label", `${txt("voirFiche")} : ${p.marque} ${p.modele}`);
    poserPhoto(photo, p, 360);
    photo.append(el("span", "voir-fiche", txt("voirFiche")));
    photo.addEventListener("click", () => ouvrirFiche(p, { silencieux }));

    const infos = el("div", "product-info");
    if (role) infos.append(el("div", "product-role", TEXTES[langue].roles[role]));
    infos.append(boutonMarque(p), el("div", "product-model", nomCourt(p)));
    if (!silencieux && p.description_courte && p.description_courte !== p.modele) infos.append(el("p", "product-desc", p.description_courte));
    if (p.avertissement) {
      const alerte = el("p", "product-warning");
      alerte.append(icone("attention"), txt("poppers"));
      infos.append(alerte);
    }
    const prix = el("div", "product-price", `${euros(enCentimes(p.prix_conseille_eur))} `);
    prix.append(el("small", "", txt("ttc")));
    const bouton = el("button", remplacer ? "btn" : "btn btn-primary");
    bouton.append(icone(remplacer ? "recommencer" : "plus"), txt(remplacer ? "remplacer" : "ajouter"));
    bouton.addEventListener("click", remplacer || (() => {
      if (ajouterAuPanier(p, { silencieux, depuis: photo }) && !silencieux) rebond();
    }));
    infos.append(prix, bouton);
    carte.append(photo, ...(numero && !role ? [el("span", "product-num", String(numero))] : []), infos);
    return carte;
  }

  $("btn-envies").addEventListener("click", () => {
    $("view-envies").classList.remove("hidden");
    $("view-products").classList.add("hidden");
  });
  $("btn-autre").addEventListener("click", () => envoyer(txt("autreMessage"), null));

  /* ================= BANDE DE SUGGESTIONS ================= */
  /* Elle suit le client pas à pas : accueil, envie touchée, texte en cours de frappe, réponse du conseiller,
     mode et idées du Test Express. Sans résultat pertinent, la sélection en place reste affichée. */
  const VITESSE_BANDE = 26; /* pixels par seconde : lisible sans attraper le regard */
  const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
  const fenetre = $("bande-fenetre");
  const piste = $("bande-piste");
  let bandeDemande = 0, bandeTheme = null, bandeTitre = "accueil", bandeProduits = [];
  let largeurLot = 0, decalage = 0, elan = 0, glisse = null, aGlisse = false, survol = false;
  let minuterieSaisie, minuterieFondu;

  async function chargerBande({ theme, message }) {
    const numero = ++bandeDemande; /* seule la dernière demande a le droit de changer la bande */
    const { signal } = session;
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          theme, message,
          history: etat.historique.filter((m) => m.role === "user").map((m) => m.content),
          exclude: etat.produits.map((p) => p.sku_base),
          cart: [...etat.panier.keys()]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (numero !== bandeDemande || signal.aborted) return;
      if (data.products.length) afficherBande(data.products, theme || "demande", theme);
    } catch (err) {
      if (signal.aborted || numero !== bandeDemande) return;
      console.warn("Suggestions indisponibles :", err);
      if (!bandeProduits.length) $("bande").classList.add("hidden");
    }
  }

  function afficherBande(produits, titre, theme = null) {
    bandeDemande++;
    bandeTheme = theme;
    bandeTitre = titre;
    bandeProduits = produits;
    $("bande").classList.remove("hidden");
    piste.classList.add("change");
    clearTimeout(minuterieFondu);
    minuterieFondu = setTimeout(() => {
      $("bande-titre").textContent = TEXTES[langue].bande[bandeTitre];
      decalage = elan = 0;
      remplirPiste();
      piste.classList.remove("change");
    }, 250);
  }

  function retirerPoppersDeLaBande() {
    if (!bandeProduits.some((p) => p.avertissement)) return;
    bandeProduits = bandeProduits.filter((p) => !p.avertissement);
    if (bandeProduits.length) remplirPiste();
    else chargerBande({ theme: "accueil" });
  }

  /* « SATISFYER - PRO 2 VIBRATION » → « Pro 2 vibration » : la marque est lisible sur la fiche */
  function nomCourt(p) {
    const nom = p.modele.replace(/^.*?\s-\s*/, "").replace(/^(\d{5,}|CR\s?\d+)\s+/i, "").toLowerCase();
    return nom.charAt(0).toUpperCase() + nom.slice(1);
  }

  function vignette(p, copie) {
    const b = el("button", "vignette");
    b.type = "button";
    const prix = euros(enCentimes(p.prix_conseille_eur));
    b.setAttribute("aria-label", `${p.marque}, ${nomCourt(p)}, ${prix}`);
    if (copie) b.tabIndex = -1;
    const photo = el("span", "vignette-photo");
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.referrerPolicy = "no-referrer";
    photoReduite(img, p.url_image, 240, () => {
      if (!bandeProduits.includes(p)) return;
      bandeProduits = bandeProduits.filter((x) => x !== p); /* photo introuvable : l'article quitte la bande */
      if (bandeProduits.length) remplirPiste();
      else $("bande").classList.add("hidden");
    });
    photo.append(img);
    b.append(photo, el("span", "vignette-nom", nomCourt(p)), el("span", "vignette-prix", prix));
    b.addEventListener("click", () => { if (!aGlisse) ouvrirFiche(p); });
    return b;
  }

  /* La sélection est répétée assez de fois pour que la boucle ne laisse jamais de vide. */
  function remplirPiste() {
    const lot = (copie) => {
      const n = el("div", "bande-lot");
      if (copie) n.setAttribute("aria-hidden", "true");
      n.append(...bandeProduits.map((p) => vignette(p, copie)));
      return n;
    };
    const premier = lot(false);
    piste.replaceChildren(premier);
    largeurLot = premier.getBoundingClientRect().width;
    const copies = largeurLot ? Math.ceil(fenetre.clientWidth / largeurLot) : 1;
    for (let i = 0; i < copies; i++) piste.append(lot(true));
  }

  function mesurerBande() {
    const lots = piste.querySelectorAll(".bande-lot");
    if (!lots.length) return;
    const largeur = lots[0].getBoundingClientRect().width;
    if (largeurLot && largeur) decalage *= largeur / largeurLot;
    largeurLot = largeur;
    if (largeur * (lots.length - 1) < fenetre.clientWidth) remplirPiste();
  }
  new ResizeObserver(mesurerBande).observe(fenetre);

  /* Un seul métronome pour la bande et le flottement du vendeur, à 30 images par seconde : l'œil n'y perd rien
     et la tablette travaille deux fois moins. Sous le doigt, la bande suit à pleine vitesse. */
  const PAS_IMAGE_MS = 32;
  let derniereImage = 0, posee = null; /* posee : position déjà appliquée à la bande */
  function animer(maintenant) {
    requestAnimationFrame(animer);
    const auDoigt = glisse || Math.abs(elan) > 1;
    if (!auDoigt && maintenant - derniereImage < PAS_IMAGE_MS) return;
    const dt = Math.min(0.05, (maintenant - derniereImage) / 1000);
    derniereImage = maintenant;
    const fige = mouvementReduit.matches || document.querySelector("dialog[open]");
    if (!fige && avatar.classList.contains("state-idle")) {
      avatar.style.translate = `0 ${(3.5 * (Math.cos((maintenant * 2 * Math.PI) / 3600) - 1)).toFixed(1)}px`;
    }
    if (!largeurLot) return; /* bande masquée */
    if (!glisse) {
      elan *= Math.exp(-3.5 * dt);
      const enPause = fige || survol || piste.querySelector(":focus-visible");
      decalage += (elan + (enPause ? 0 : VITESSE_BANDE)) * dt;
    }
    decalage = ((decalage % largeurLot) + largeurLot) % largeurLot;
    if (decalage !== posee) piste.style.transform = `translate3d(${-(posee = decalage)}px, 0, 0)`;
  }
  requestAnimationFrame(animer);

  /* Au doigt : on attrape la bande, elle garde un peu d'élan, puis reprend son défilement */
  fenetre.addEventListener("pointerdown", (e) => {
    glisse = { id: e.pointerId, x: e.clientX, t: e.timeStamp, depart: e.clientX };
    aGlisse = false;
    elan = 0;
  });
  fenetre.addEventListener("pointermove", (e) => {
    if (glisse?.id !== e.pointerId) return;
    if (!aGlisse && Math.abs(e.clientX - glisse.depart) > 8) {
      aGlisse = true;
      fenetre.setPointerCapture(e.pointerId);
    }
    if (!aGlisse) return;
    const dx = glisse.x - e.clientX;
    decalage += dx;
    elan = Math.max(-1500, Math.min(1500, dx / Math.max(0.008, (e.timeStamp - glisse.t) / 1000)));
    Object.assign(glisse, { x: e.clientX, t: e.timeStamp });
  });
  const lacher = (e) => {
    if (glisse?.id !== e.pointerId) return;
    if (e.timeStamp - glisse.t > 80) elan = 0; /* doigt immobile avant de lâcher */
    glisse = null;
  };
  window.addEventListener("pointerup", lacher);
  window.addEventListener("pointercancel", lacher);
  fenetre.addEventListener("pointerenter", (e) => { survol = e.pointerType === "mouse"; });
  fenetre.addEventListener("pointerleave", () => { survol = false; });
  /* Au clavier, le navigateur fait défiler la fenêtre pour montrer l'article : on reporte ce décalage sur la piste */
  fenetre.addEventListener("scroll", () => {
    if (!fenetre.scrollLeft) return;
    decalage += fenetre.scrollLeft;
    fenetre.scrollLeft = 0;
  });

  /* ================= FICHE D'UN ARTICLE ================= */
  /* La fenêtre s'ouvre tout de suite ; l'accroche improvisée arrive ensuite. */
  let ficheOuverte = null;

  /* Une fenêtre ouverte = le vendeur se tait : la réaction en attente est abandonnée, il garde le panier en mémoire. */
  function faireSilence() {
    annulerReaction();
    noterPanierVu();
  }

  function ouvrirFiche(p, { silencieux = false } = {}) {
    faireSilence();
    ficheOuverte = p;
    $("fiche-photo").replaceChildren();
    poserPhoto($("fiche-photo"), p);
    $("fiche-marque").replaceChildren(p.marque, icone("suite"));
    $("fiche-marque").setAttribute("aria-label", txt("voirMarque", { marque: p.marque }));
    $("fiche-nom").textContent = nomCourt(p);
    $("fiche-alerte").replaceChildren(...(p.avertissement ? [icone("attention"), txt("poppers")] : []));
    $("fiche-alerte").classList.toggle("hidden", !p.avertissement);
    $("fiche-prix").replaceChildren(`${euros(enCentimes(p.prix_conseille_eur))} `, el("small", "", txt("ttc")));
    const complet = (etat.panier.get(p.sku_base)?.quantite || 0) >= p.stock;
    $("fiche-ajouter").disabled = complet;
    $("fiche-ajouter").replaceChildren(icone(complet ? "coche" : "plus"), txt(complet ? "dejaAuPanier" : "ajouter"));
    raconterFiche(p, silencieux);
    if ($("fiche-dialog").open) $("fiche-dialog").close(); /* rouverte depuis une marque : elle repasse au-dessus */
    $("fiche-dialog").showModal();
    $("fiche-texte").scrollTop = 0;
  }

  async function raconterFiche(p, sansIA) {
    const { signal } = session;
    const { fiches } = etat;
    const parle = langue;
    const cle = `${parle}|${p.sku_base}|${sansIA}`;
    if (!fiches.has(cle)) {
      const attente = el("div", "fiche-attente");
      attente.append(...Array.from({ length: 5 }, () => el("span")));
      $("fiche-recit").replaceChildren(attente);
      const demande = fetch("/api/fiche", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ sku_base: p.sku_base, langue: parle, sansIA })
      }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
      });
      fiches.set(cle, demande);
      demande.catch(() => fiches.delete(cle));
    }
    let recit;
    try {
      recit = await fiches.get(cle);
    } catch (err) {
      if (signal.aborted) return;
      console.warn("Texte de la fiche indisponible :", err);
      recit = { accroche: "", descriptif: p.description_courte, points: [] };
    }
    if (ficheOuverte !== p || signal.aborted) return;
    const contenu = [];
    if (recit.accroche) contenu.push(el("p", "fiche-accroche", recit.accroche));
    const descriptif = recit.descriptif || (p.description_courte !== p.modele ? p.description_courte : "");
    if (descriptif) contenu.push(el("p", "fiche-descriptif", descriptif));
    if (recit.points.length) {
      const liste = el("ul", "fiche-points");
      liste.append(...recit.points.map((point) => el("li", "", point)));
      contenu.push(liste);
    }
    $("fiche-recit").replaceChildren(...contenu);
  }

  $("fiche-ajouter").addEventListener("click", () => {
    ajouterAuPanier(ficheOuverte, { silencieux: true, depuis: $("fiche-photo") });
    $("fiche-dialog").close();
  });
  $("fiche-fermer").addEventListener("click", () => $("fiche-dialog").close());
  $("fiche-dialog").addEventListener("click", (e) => { if (e.target === $("fiche-dialog")) $("fiche-dialog").close(); });
  $("fiche-dialog").addEventListener("close", () => { if (!$("fiche-dialog").open) ficheOuverte = null; });
  $("fiche-marque").addEventListener("click", () => ouvrirMarque(ficheOuverte.marque));

  /* ================= CATALOGUE ET MARQUES (SQL SEUL) ================= */
  const reponses = new Map(); /* pages déjà lues : revenir en arrière est immédiat */
  function lireCatalogue(filtres) {
    const cle = new URLSearchParams(Object.entries({ ...filtres, v: boutique?.version }).filter(([, v]) => v)).toString();
    if (!reponses.has(cle)) {
      if (reponses.size > 60) reponses.delete(reponses.keys().next().value);
      const demande = fetch(`/api/catalogue?${cle}`).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
      });
      reponses.set(cle, demande);
      demande.catch(() => reponses.delete(cle));
    }
    return reponses.get(cle);
  }

  function creerRayonnage({ grille, pages, surTotal, effacer }) {
    let demande = 0, filtres = {};
    const message = (texte, action, surAction) => {
      const vide = el("div", "empty");
      const b = el("button", "btn", action);
      b.addEventListener("click", surAction);
      vide.append(el("p", "", texte), b);
      grille.replaceChildren(vide);
      pages.replaceChildren();
    };
    async function charger(page = 1) {
      const numero = ++demande;
      const attente = setTimeout(() => {
        grille.replaceChildren(...Array.from({ length: 6 }, () => el("div", "carte-attente")));
        pages.replaceChildren(el("span", "", "…"));
      }, 120);
      let data;
      try {
        data = await lireCatalogue({ ...filtres, page });
      } catch (err) {
        console.warn("Catalogue indisponible :", err);
        if (numero === demande) message(txt("cataloguePanne"), txt("reessayer"), () => charger(page));
        return;
      } finally {
        clearTimeout(attente);
      }
      if (numero !== demande) return;
      surTotal(data.total);
      if (!data.total && filtres.q && !filtres.univers && !filtres.marque) noterAbsent(filtres.q);
      if (!data.products.length) { message(txt("aucunArticle"), txt("effacerFiltres"), effacer); return; }
      grille.replaceChildren(...data.products.map((p) => carteProduit(p, { silencieux: true })));
      grille.parentElement.scrollTop = 0;
      const saut = (nom, cible, label) => {
        const b = el("button", "icon-btn");
        b.append(icone(nom));
        b.setAttribute("aria-label", label);
        b.disabled = cible < 1 || cible > data.pages;
        b.addEventListener("click", () => charger(cible));
        return b;
      };
      pages.replaceChildren(saut("retour", page - 1, txt("pagePrec")), el("span", "", txt("page", { i: page, n: data.pages })), saut("suite", page + 1, txt("pageSuiv")));
      if (page < data.pages) lireCatalogue({ ...filtres, page: page + 1 }).catch(() => {}); /* page suivante déjà prête */
    }
    return { filtrer: (nouveaux) => { filtres = nouveaux; return charger(); } };
  }

  const filtresVides = () => ({ univers: "", marque: "", q: "", tri: "" });
  let filtres = filtresVides(), marques = null;
  const rayonnage = creerRayonnage({
    grille: $("catalogue-grille"), pages: $("catalogue-pages"), effacer: () => majFiltres(filtresVides()),
    surTotal: (total) => { $("recherche-mots").placeholder = `${txt("chercher")} (${txt("articlesTrouves", { n: total.toLocaleString(LOCALES[langue]) })})`; }
  });
  const UNIVERS_ORIGINE = { tous: "catalogue", femme: ["solo_femme"], homme: ["solo_homme"], couple: ["duo_hetero"], hygiene: "flacon", ambiance: "bougie" };
  let universAffiches = UNIVERS_ORIGINE;

  function afficherFiltres() {
    $("univers").replaceChildren(...Object.entries(universAffiches).map(([cle, dessin]) => {
      const b = el("button", "univers-btn");
      if (Array.isArray(dessin)) b.innerHTML = ORNEMENTS.medaillon(dessin[0]);
      else if (ICONES[dessin]) b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONES[dessin]}</svg>`;
      else b.append(icone48(dessin));
      b.append(el("span", "", TEXTES[langue].univers[cle]));
      const valeur = cle === "tous" ? "" : cle;
      b.setAttribute("aria-pressed", String(filtres.univers === valeur));
      b.addEventListener("click", () => majFiltres({ univers: valeur }));
      return b;
    }));
    $("btn-marques").replaceChildren(icone("etiquette"), el("span", "", filtres.marque || txt("toutesMarques")));
    $("btn-marques").classList.toggle("actif", !!filtres.marque);
    $("tri").replaceChildren(...["prix_asc", "prix_desc"].map((tri) => {
      const b = el("button", "", tri === "prix_asc" ? "€ ↑" : "€ ↓");
      b.title = txt(tri === "prix_asc" ? "prixAsc" : "prixDesc");
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-pressed", String(filtres.tri === tri));
      b.addEventListener("click", () => majFiltres({ tri: filtres.tri === tri ? "" : tri }));
      return b;
    }));
    $("recherche-vider").classList.toggle("hidden", !filtres.q);
  }
  function majFiltres(changement) {
    filtres = { ...filtres, ...changement };
    if (changement.q === "") $("recherche-mots").value = "";
    afficherFiltres();
    rayonnage.filtrer({ ...filtres });
  }

  /* Le vendeur se tait pendant la visite : la réaction en attente est abandonnée, le panier reste connu de lui. */
  function ouvrirCatalogue() {
    faireSilence();
    if (etat.aNavigue) return;
    etat.aNavigue = true;
    majFiltres(filtresVides());
  }

  let minuterieRecherche;
  const chercher = () => {
    clearTimeout(minuterieRecherche);
    const q = $("recherche-mots").value.trim();
    if (q !== filtres.q) majFiltres({ q });
  };
  $("recherche-mots").addEventListener("input", () => { clearTimeout(minuterieRecherche); minuterieRecherche = setTimeout(chercher, 450); });
  $("recherche").addEventListener("submit", (e) => { e.preventDefault(); chercher(); $("recherche-mots").blur(); });
  $("recherche-vider").addEventListener("click", () => majFiltres({ q: "" }));

  /* Liste des marques, réduite à l'univers choisi */
  const simplifier = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  function afficherMarques() {
    const cherche = simplifier($("marques-mots").value.trim());
    const { univers } = filtres;
    const visibles = marques.filter((m) => (univers ? m[univers] : m.total) && simplifier(m.nom).includes(cherche));
    const pastille = (nom, nombre, marque) => {
      const b = el("button", "marque-btn", nom);
      if (nombre) b.append(el("small", "", String(nombre)));
      b.setAttribute("aria-pressed", String(filtres.marque === marque));
      b.addEventListener("click", () => { $("marques-dialog").close(); majFiltres({ marque }); });
      return b;
    };
    $("marques-liste").replaceChildren(
      ...(cherche ? [] : [pastille(txt("toutesMarques"), 0, "")]),
      ...visibles.map((m) => pastille(m.nom, univers ? m[univers] : m.total, m.marque)),
      ...(visibles.length ? [] : [el("p", "muted", txt("aucuneMarque"))]));
  }
  $("btn-marques").addEventListener("click", async () => {
    $("marques-mots").value = "";
    $("marques-mots").placeholder = txt("chercherMarque");
    $("marques-liste").replaceChildren(...Array.from({ length: 24 }, () => el("div", "marque-attente")));
    $("marques-dialog").showModal();
    try {
      marques = (await lireCatalogue({ vue: "marques" })).marques;
      afficherMarques();
      $("marques-liste").scrollTop = 0;
    } catch (err) {
      console.warn("Marques indisponibles :", err);
      $("marques-liste").replaceChildren(el("p", "muted", txt("cataloguePanne")));
    }
  });
  $("marques-mots").addEventListener("input", () => marques && afficherMarques());
  $("marques-fermer").addEventListener("click", () => $("marques-dialog").close());

  const vitrine = creerRayonnage({
    grille: $("marque-grille"), pages: $("marque-pages"), effacer: () => $("marque-dialog").close(),
    surTotal: (total) => { $("marque-total").textContent = txt("articlesTrouves", { n: total.toLocaleString(LOCALES[langue]) }); }
  });
  function ouvrirMarque(marque) {
    faireSilence();
    $("marque-nom").textContent = marque;
    $("marque-total").textContent = "";
    $("marque-grille").replaceChildren();
    $("marque-pages").replaceChildren();
    if ($("fiche-dialog").open) $("fiche-dialog").close();
    if (!$("marque-dialog").open) $("marque-dialog").showModal();
    vitrine.filtrer({ marque });
  }
  $("marque-fermer").addEventListener("click", () => $("marque-dialog").close());
  for (const id of ["marque-dialog", "marques-dialog", "a2i-dialog"]) $(id).addEventListener("click", (e) => { if (e.target === $(id)) $(id).close(); });

  /* ================= COMPOSER UN PANIER ================= */
  const ETAPES = ["profil", "ambiance", "budget"];
  let demandeComposition = 0;

  function ouvrirComposer() {
    demandeComposition++;
    etat.composer = { etape: 0, profil: null, ambiance: null, budget: 120, resultat: null, attente: false, erreur: null };
    ouvrirOnglet("composer");
    afficherComposer();
    chargerBande({ theme: "panier" });
    parler(txt("composerIntro"));
  }
  $("btn-composer-restart").addEventListener("click", ouvrirComposer);

  function allerEtape(etape) {
    demandeComposition++;
    Object.assign(etat.composer, { etape, resultat: null, attente: false, erreur: null });
    afficherComposer();
  }

  function medailles(cles, noms, choisi, surChoix) {
    const grille = el("div", `medailles medailles-${cles.length}`);
    grille.append(...cles.map((cle) => {
      const b = el("button", "medaille");
      b.setAttribute("aria-pressed", String(choisi === cle));
      const dessin = el("span", "medaillon");
      dessin.innerHTML = ORNEMENTS.medaillon(cle);
      b.append(dessin, el("span", "", noms[cle]));
      b.addEventListener("click", () => surChoix(cle));
      return b;
    }));
    return grille;
  }

  function afficherComposer() {
    const c = etat.composer;
    if (!c) return;
    const T = TEXTES[langue];
    $("etapes").replaceChildren(...T.etapes.map((nom, i) => {
      const li = el("li");
      const choix = [T.profils[c.profil], T.ambiances[c.ambiance], c.etape > 2 ? eurosRonds(c.budget) : null][i];
      const b = el("button");
      b.append(el("b", "", String(i + 1)), el("span", "", (i < c.etape && choix) || nom));
      b.disabled = i > c.etape;
      if (i === c.etape) b.setAttribute("aria-current", "step");
      b.addEventListener("click", () => allerEtape(i));
      li.append(b);
      return li;
    }));
    const scene = $("composer-scene");
    scene.scrollTop = 0;
    scene.dataset.etape = ETAPES[c.etape] || "resultat";
    if (c.etape === 0) {
      scene.replaceChildren(el("h2", "", txt("questionProfil")),
        medailles(Object.keys(T.profils), T.profils, c.profil, (profil) => { c.profil = profil; allerEtape(1); }));
    } else if (c.etape === 1) {
      scene.replaceChildren(el("h2", "", txt("questionAmbiance")),
        medailles(Object.keys(T.ambiances), T.ambiances, c.ambiance, (ambiance) => { c.ambiance = ambiance; allerEtape(2); }));
    } else if (c.etape === 2) {
      const hote = el("div", "cadran-hote");
      hote.tabIndex = 0;
      hote.setAttribute("role", "slider");
      const palier = el("button", "btn-small");
      const cadran = CADRAN.creerCadran(hote, {
        montant: c.budget,
        textes: { legende: txt("legendeBudget") },
        surChangement: (montant, echelle) => {
          c.budget = montant;
          palier.textContent = txt(echelle === "classique" ? "palierPrestige" : "palierClassique");
        }
      });
      palier.addEventListener("click", cadran.basculer);
      const valider = el("button", "btn btn-primary valider");
      valider.append(icone("conseils"), txt("validerBudget"));
      valider.addEventListener("click", () => composer());
      const actions = el("div", "row centre");
      actions.append(palier, valider);
      scene.replaceChildren(hote, actions);
    } else afficherComposition(scene, c);
  }

  function afficherComposition(scene, c) {
    if (c.attente && !c.resultat) {
      const attente = el("div", "products-grid composee");
      attente.append(...Array.from({ length: 4 }, () => el("div", "carte-attente")));
      scene.replaceChildren(el("h2", "", txt("composerAttente")), attente);
      return;
    }
    if (c.erreur || !c.resultat) {
      const vide = el("div", "empty");
      const b = el("button", "btn btn-primary", txt(c.erreur ? "reessayer" : "recommencer"));
      b.addEventListener("click", () => (c.erreur ? composer() : allerEtape(1)));
      vide.append(el("p", "", txt(c.erreur ? "composerPanne" : "composerVide")), b);
      scene.replaceChildren(vide);
      return;
    }
    const { articles, total, budget } = c.resultat;
    const jauge = el("div", "jauge");
    const barre = el("i");
    barre.style.setProperty("--part", Math.min(1, total / budget));
    const reste = Math.round((budget - total) * 100);
    jauge.append(barre);
    const entete = el("div", "composee-entete");
    entete.append(el("h2", "", txt("votrePanier")), el("strong", "", txt("surBudget", { total: euros(enCentimes(total)), budget: eurosRonds(budget) })), jauge);
    if (reste > 0) entete.append(el("p", "muted", txt("budgetReste", { reste: euros(reste) })));
    const grille = el("div", `products-grid composee${c.attente ? " en-attente" : ""}`);
    grille.append(...articles.map((p, i) => carteProduit(p, { numero: i + 1, silencieux: true, role: p.role, remplacer: () => composer(p) })));
    const tout = el("button", "btn btn-primary");
    tout.append(icone("sac"), txt("toutAjouter"));
    tout.addEventListener("click", () => {
      const source = grille.querySelector(".product-photo");
      const ajoutes = articles.filter((p, i) => ajouterAuPanier(p, { silencieux: true, depuis: i ? false : source }));
      if (!ajoutes.length) return;
      /* Il s'en souviendra dans la suite de l'échange, sans le commenter maintenant. */
      etat.historique.push(
        { role: "user", content: `(panier composé et ajouté, budget ${budget} € : ${ajoutes.map((p) => p.modele).join(", ")})` },
        { role: "assistant", content: c.resultat.reply });
      setTimeout(() => { if (ongletCourant === "composer") ouvrirOnglet("panier"); }, DUREE_VOL + 350);
    });
    const autre = el("button", "btn");
    autre.append(icone("recommencer"), txt("autrePanier"));
    autre.addEventListener("click", () => composer());
    for (const b of [tout, autre, ...grille.querySelectorAll(".btn")]) b.disabled = c.attente;
    const actions = el("div", "row centre");
    actions.append(autre, tout);
    scene.replaceChildren(entete, grille, actions);
  }

  /* remplace : un seul article change, les autres restent et le total est recalculé sous le même plafond. */
  async function composer(remplace = null) {
    const c = etat.composer;
    const { signal } = session;
    const numero = ++demandeComposition;
    const garder = remplace ? c.resultat.articles.filter((p) => p !== remplace).map((p) => ({ sku_base: p.sku_base, role: p.role })) : [];
    if (!remplace) c.resultat = null;
    Object.assign(c, { etape: 3, attente: true, erreur: null });
    afficherComposer();
    let data = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          composer: { profil: c.profil, ambiance: c.ambiance, budget: c.budget, garder, exclus: [...etat.composes].slice(-200) },
          langue, voice: voixActive && !remplace
        })
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    } catch (err) {
      if (signal.aborted) return;
      console.error("Composition indisponible :", err);
      data = null;
    }
    if (signal.aborted || numero !== demandeComposition) return;
    c.attente = false;
    if (data?.composition) {
      c.resultat = { ...data.composition, reply: data.reply };
      data.composition.articles.forEach((p) => { etat.composes.add(p.sku_base); etat.proposes.add(p.sku_base); etat.bilan.recommandes.add(p.sku_base); });
      if (!remplace) noterDemande(c);
      if (!remplace && ongletCourant === "composer") { clinDoeilPrevu = true; parler(data.reply, data.audioBase64); }
    } else {
      c.resultat = null;
      c.erreur = !data;
    }
    afficherComposer();
  }

  /* La bande s'ajuste pendant la frappe, dès que le client marque une courte pause */
  $("chat-input").addEventListener("input", () => {
    clearTimeout(minuterieSaisie);
    const message = $("chat-input").value.trim();
    if (occupe || message.length < 4) return;
    minuterieSaisie = setTimeout(() => chargerBande({ message }), 600);
  });

  function accueillirBande() {
    clearTimeout(minuterieSaisie);
    if (!bandeProduits.length) {
      $("bande-titre").textContent = TEXTES[langue].bande.accueil;
      piste.replaceChildren(...Array.from({ length: 12 }, () => {
        const n = el("div", "vignette-attente");
        n.append(el("span"));
        return n;
      }));
    }
    chargerBande({ theme: "accueil" });
  }
  /* Borne au repos : la sélection d'accueil se renouvelle toutes les dix minutes */
  setInterval(() => { if (!aDesTraces()) { chargerBoutique(); accueillirBande(); } }, 600000);

  /* ================= PANIER ================= */
  const nomsPanier = new Map(); /* un article retiré garde son nom pour la réaction du conseiller */

  /* depuis : élément dont l'image s'envole vers le panier. silencieux : le vendeur note l'ajout sans le commenter. */
  function ajouterAuPanier(p, { quantite = 1, depuis = null, silencieux = false } = {}) {
    const ligne = etat.panier.get(p.sku_base) || { produit: p, quantite: 0 };
    if (ligne.quantite >= p.stock) {
      toast(txt("stockMax", { n: p.stock }));
      return false;
    }
    ligne.quantite = Math.min(p.stock, ligne.quantite + quantite);
    etat.panier.set(p.sku_base, ligne);
    etat.bilan.ajoutes.add(p.sku_base);
    nomsPanier.set(p.sku_base, p.modele);
    afficherPanier();
    if (silencieux) etat.panierVu.set(p.sku_base, ligne.quantite);
    else signalerPanier();
    if (depuis) envoler(depuis, p);
    else if (depuis === null) afficherCompteur(); /* false : un autre article de l'envoi s'envole déjà */
    return true;
  }

  /* ================= CUPIDON ET SON PARCHEMIN ================= */
  /* La photo s'enroule, le Cupidon l'emporte en arc jusqu'au panier. Seuls transform et opacity sont animés. */
  const DUREE_VOL = 850;
  const cupidon = Object.assign(new Image(), { src: "images/cupidon.webp" });

  function accueillirAuPanier() {
    afficherCompteur();
    const onglet = $("tab-panier");
    onglet.classList.remove("recoit");
    void onglet.offsetWidth; /* relance l'animation si deux articles arrivent coup sur coup */
    onglet.classList.add("recoit");
  }

  function envoler(depuis, p) {
    if (mouvementReduit.matches) { accueillirAuPanier(); toast(txt("ajoute"), "coche"); return; }
    const a = depuis.getBoundingClientRect();
    const b = $("tab-panier").querySelector(".tab-icone").getBoundingClientRect();
    const depart = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
    const arrivee = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const sommet = { x: (depart.x + arrivee.x) / 2 + (arrivee.x < depart.x ? -60 : 60), y: Math.max(40, Math.min(depart.y, arrivee.y) - 40) };
    const point = (t) => {
      const u = 1 - t;
      return { x: u * u * depart.x + 2 * u * t * sommet.x + t * t * arrivee.x, y: u * u * depart.y + 2 * u * t * sommet.y + t * t * arrivee.y };
    };
    const vol = $("vol");
    if (vol.matches(":popover-open") && !vol.childElementCount) vol.hidePopover();
    if (!vol.matches(":popover-open")) vol.showPopover(); /* au-dessus d'une fenêtre ouverte */
    const scene = el("div");
    const cote = Math.min(150, a.width, a.height);
    const place = ({ x, y }, taille) => `translate3d(${(x - taille / 2).toFixed(1)}px, ${(y - taille / 2).toFixed(1)}px, 0)`;

    const rouleau = el("div", "rouleau");
    rouleau.style.width = rouleau.style.height = `${cote}px`;
    if (p.url_image) rouleau.append(Object.assign(el("img"), { src: depuis.querySelector("img")?.src || p.url_image, alt: "", referrerPolicy: "no-referrer" }));
    const ici = place(depart, cote);
    rouleau.animate([
      { transform: `${ici} scale(1) rotate(0deg)`, opacity: 1 },
      { transform: `${ici} scale(.2, .8) rotate(24deg)`, opacity: 1, offset: 0.75 },
      { transform: `${ici} scale(.12, .5) rotate(30deg)`, opacity: 0 }
    ], { duration: 270, easing: "ease-in", fill: "forwards" });

    const T = 120, sens = arrivee.x < depart.x ? -1 : 1;
    const porteur = el("div", "cupidon");
    porteur.append(cupidon.cloneNode());
    const pas = Array.from({ length: 13 }, (_, i) => i / 12);
    porteur.animate(pas.map((t) => {
      const e = t * t * (3 - 2 * t);
      const taille = e < 0.12 ? 0.45 + e * 4.6 : e > 0.8 ? 1 - (e - 0.8) * 3.2 : 1;
      return { transform: `${place(point(e), T)} scale(${(sens * taille).toFixed(3)}, ${taille.toFixed(3)}) rotate(${(-12 + 16 * e).toFixed(1)}deg)`, opacity: t === 0 ? 0 : t === 1 ? 0.2 : 1 };
    }), { duration: DUREE_VOL - 190, delay: 190, fill: "both" });

    const trainee = Array.from({ length: vol.childElementCount ? 0 : 7 }, (_, i) => { /* une seule traînée à la fois */
      const t = (i + 1) / 8, { x, y } = point(t * t * (3 - 2 * t));
      const etoile = el("i");
      const ecart = (i % 3 - 1) * 13, taille = 0.5 + (i % 4) * 0.22;
      const pose = `translate3d(${(x - 9).toFixed(1)}px, ${(y - 9 + ecart).toFixed(1)}px, 0)`;
      etoile.animate([
        { transform: `${pose} scale(0)`, opacity: 0 },
        { transform: `${pose} scale(${taille}) rotate(40deg)`, opacity: 1, offset: 0.3 },
        { transform: `${pose} translateY(16px) scale(0) rotate(90deg)`, opacity: 0 }
      ], { duration: 480, delay: 200 + t * (DUREE_VOL - 200), fill: "both" });
      return etoile;
    });
    scene.append(rouleau, ...trainee, porteur);
    vol.append(scene);
    setTimeout(accueillirAuPanier, DUREE_VOL - 30);
    setTimeout(() => { scene.remove(); if (!vol.childElementCount && vol.matches(":popover-open")) vol.hidePopover(); }, DUREE_VOL + 480);
  }

  const totalPanier = () =>
    [...etat.panier.values()].reduce((s, l) => s + enCentimes(l.produit.prix_conseille_eur) * l.quantite, 0);

  const flaconAuPanier = () => [...etat.panier.values()].some((l) => l.produit.avertissement);

  /* SKU exacts, quantités, libellés et total : lisible par n'importe quel lecteur, sans réseau. */
  function pagesBon() {
    const sansAccent = (t) => t.normalize("NFD").replace(/\p{M}/gu, "");
    const prix = (centimes) => (centimes / 100).toFixed(2);
    const lignes = [...etat.panier.values()].map((l) =>
      `${l.quantite} x ${l.produit.sku_base} ${sansAccent(nomCourt(l.produit)).slice(0, 26).trim()} = ${prix(enCentimes(l.produit.prix_conseille_eur) * l.quantite)}`);
    /* Coordonnées de la boutique en tête de la première page seulement : les suivantes restent aérées. */
    const { enseigne, adresse, telephone } = boutique || {};
    const entete = [enseigne, adresse, telephone && `Tel. ${telephone}`].filter(Boolean).map(sansAccent);
    return QR.paginer("BON DE CAISSE", [...entete, ...(entete.length ? ["---"] : []), ...lignes].join("\n"), { pied: `TOTAL TTC = ${prix(totalPanier())} EUR` });
  }

  function afficherCompteur() {
    const nombre = [...etat.panier.values()].reduce((s, l) => s + l.quantite, 0);
    $("cart-count").textContent = nombre;
    $("cart-count").classList.toggle("hidden", !nombre);
    $("cart-apercu").textContent = nombre ? euros(totalPanier()) : "";
  }

  /* Deux QR codes indépendants : chacun a sa vue et son dessin, changer de vue ne touche pas à l'autre. */
  let pageBon = 0;
  function afficherQrBon() {
    const pages = pagesBon();
    pageBon = Math.min(pageBon, pages.length - 1);
    QR.dessiner($("cart-qr"), pages[pageBon]);
    etat.bilan.bon = true;
    const bouton = (nom, sens, label) => {
      const b = el("button", "icon-btn");
      b.append(icone(nom));
      b.setAttribute("aria-label", label);
      b.disabled = pageBon + sens < 0 || pageBon + sens >= pages.length;
      b.addEventListener("click", () => { pageBon += sens; afficherQrBon(); });
      return b;
    };
    $("cart-qr-pages").classList.toggle("hidden", pages.length < 2);
    $("cart-qr-pages").replaceChildren(bouton("retour", -1, txt("precedent")), el("span", "", `Page ${pageBon + 1}/${pages.length}`), bouton("suite", 1, txt("qrSuivant")));
  }
  function choisirQr(nom) {
    $("qr-choix").classList.toggle("hidden", !etat.lettre);
    for (const vue of ["caisse", "lettre"]) {
      $(`qr-vue-${vue}`).classList.toggle("hidden", vue !== nom);
      $("qr-choix").querySelector(`[data-qr="${vue}"]`).setAttribute("aria-pressed", String(vue === nom));
    }
  }
  $("qr-choix").addEventListener("click", (e) => { const nom = e.target.closest("[data-qr]")?.dataset.qr; if (nom) choisirQr(nom); });

  function afficherPanier() {
    const lignes = [...etat.panier.values()];
    $("cart-empty").classList.toggle("hidden", !!lignes.length);
    $("cart-full").classList.toggle("hidden", !lignes.length);
    if (!lignes.length) { pageBon = 0; return; }

    $("cart-lines").replaceChildren(...lignes.map((l) => {
      const { produit: p } = l;
      const li = el("li", "ligne");
      const qte = el("div", "qty");
      const bouton = (nomIcone, label, action) => {
        const b = el("button", "icon-btn");
        b.append(icone(nomIcone));
        b.setAttribute("aria-label", `${label} : ${p.modele}`);
        b.addEventListener("click", () => { action(); afficherPanier(); afficherCompteur(); signalerPanier(); });
        return b;
      };
      const moins = bouton("moins", txt("moins"), () => l.quantite--);
      const plus = bouton("plus", txt("plus"), () => l.quantite++);
      moins.disabled = l.quantite <= 1;
      plus.disabled = l.quantite >= p.stock;
      qte.append(moins, el("b", "", String(l.quantite)), plus);

      const lien = el("button", "lien-fiche");
      lien.type = "button";
      lien.setAttribute("aria-label", `${txt("voirFiche")} : ${p.modele}`);
      if (p.url_image) {
        const img = el("img");
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        photoReduite(img, p.url_image, 120, () => img.remove());
        lien.append(img);
      }
      const nom = el("span", "");
      nom.append(el("span", "marque", p.marque), nomCourt(p), el("span", "sku", p.sku_base));
      lien.append(nom);
      lien.addEventListener("click", () => ouvrirFiche(p));
      li.append(lien, bouton("croix", txt("supprimer"), () => etat.panier.delete(p.sku_base)), qte,
        el("span", "num", euros(enCentimes(p.prix_conseille_eur) * l.quantite)));
      return li;
    }));
    const avertissement = flaconAuPanier();
    $("cart-warning").replaceChildren(...(avertissement ? [icone("attention"), txt("poppers")] : []));
    $("cart-warning").classList.toggle("hidden", !avertissement);
    $("cart-total").textContent = euros(totalPanier());
    if (ongletCourant === "panier") afficherQrBon(); /* ailleurs, il est dessiné à l'ouverture du panier */
  }

  /* ================= LE CONSEILLER RÉAGIT AU PANIER ================= */
  /* Un ajout, un retrait ou une quantité changée au doigt lui est signalé : il commente et renouvelle la bande. */
  let minuterieReaction, reaction = null;

  const noterPanierVu = () => { etat.panierVu = new Map([...etat.panier].map(([sku, l]) => [sku, l.quantite])); };

  const panierAChange = () => etat.panier.size !== etat.panierVu.size ||
    [...etat.panier].some(([sku, l]) => etat.panierVu.get(sku) !== l.quantite);

  function annulerReaction() {
    clearTimeout(minuterieReaction);
    if (!reaction) return;
    reaction.abort();
    reaction = null;
    avatar.classList.remove("state-thinking");
  }

  function signalerPanier() {
    annulerReaction();
    minuterieReaction = setTimeout(reagirAuPanier, DELAI_REACTION_MS);
  }

  async function reagirAuPanier() {
    if (occupe) return; /* la réponse en cours remet le panier à jour, puis relance si besoin */
    const skus = new Set([...etat.panierVu.keys(), ...etat.panier.keys()]);
    const changements = [...skus]
      .map((sku) => ({ sku_base: sku, avant: etat.panierVu.get(sku) || 0, apres: etat.panier.get(sku)?.quantite || 0 }))
      .filter((c) => c.avant !== c.apres);
    if (!changements.length) return; /* ajouté puis retiré aussitôt */

    const controle = reaction = new AbortController();
    const ajout = changements.some((c) => !c.avant);
    const retrait = changements.some((c) => !c.apres);
    clinDoeilPrevu = true;
    avatar.classList.add("state-thinking");
    parler(txt(ajout ? "ajoutVu" : retrait ? "retraitVu" : "quantiteVue"));

    let data = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controle.signal,
        body: JSON.stringify({
          event: changements,
          history: etat.historique,
          voice: voixActive,
          langue: etat.langueEchange || langue,
          shown: etat.produits.map((p) => p.sku_base),
          seen: [...etat.proposes],
          cart: [...etat.panier.values()].map((l) => ({ sku_base: l.produit.sku_base, quantite: l.quantite }))
        })
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    } catch (err) {
      if (controle.signal.aborted) return;
      console.warn("Réaction au panier indisponible :", err);
      data = null;
    }
    if (controle.signal.aborted) return;
    reaction = null;
    avatar.classList.remove("state-thinking");
    noterPanierVu();
    if (!data) { parler(txt("reactionPanne")); return; }

    if (data.poppersInterdits) {
      etat.produits = etat.produits.filter((p) => !p.avertissement);
      afficherProduits();
      retirerPoppersDeLaBande();
    }
    if (data.suggestions?.length) {
      data.suggestions.slice(0, 4).forEach((p) => etat.proposes.add(p.sku_base));
      afficherBande(data.suggestions, "completer");
    }
    if (!data.reply) { parler(txt("reactionPanne")); return; }
    /* Gardé dans l'échange : la suite de la conversation tient compte de ce geste */
    const noms = (tri) => changements.filter(tri).map((c) => nomsPanier.get(c.sku_base)).join(", ");
    const geste = [
      ajout && `ajouté au panier : ${noms((c) => !c.avant)}`,
      retrait && `retiré du panier : ${noms((c) => !c.apres)}`,
      changements.some((c) => c.avant && c.apres) && `quantité changée : ${noms((c) => c.avant && c.apres)}`
    ].filter(Boolean).join(" ; ");
    etat.historique.push({ role: "user", content: `(${geste})` }, { role: "assistant", content: data.reply });
    clinDoeilPrevu = true;
    parler(data.reply, data.audioBase64);
  }

  $("btn-cart-start").addEventListener("click", () => ouvrirOnglet("conseils"));

  /* ================= LETTRE À EMPORTER ================= */
  let qr = { titre: "", pages: [], aide: "", index: 0 };
  /* autre : { libelle, ouvrir } = second format du même texte (lettre en ligne ou texte entier dans les QR codes) */
  function ouvrirQr(titre, pages, aide, autre = null) {
    qr = { titre, pages, aide, index: 0, autre };
    $("qr-autre").classList.toggle("hidden", !autre);
    if (autre) $("qr-autre").textContent = autre.libelle;
    afficherPageQr();
    if (!$("qr-dialog").open) $("qr-dialog").showModal();
  }
  function afficherPageQr() {
    const { titre, pages, aide, index } = qr;
    $("qr-title").textContent = pages.length > 1 ? txt("pageSur", { titre, i: index + 1, n: pages.length }) : titre;
    $("qr-help").textContent = aide;
    QR.dessiner($("qr-large"), pages[index]);
    $("qr-prev").classList.toggle("hidden", index === 0);
    $("qr-next").classList.toggle("hidden", index >= pages.length - 1);
  }
  $("qr-prev").addEventListener("click", () => { qr.index--; afficherPageQr(); });
  $("qr-next").addEventListener("click", () => { qr.index++; afficherPageQr(); });
  $("qr-close").addEventListener("click", () => $("qr-dialog").close());
  $("qr-autre").addEventListener("click", () => qr.autre?.ouvrir());

  /* L'intégralité du texte, sans réseau : pages numérotées d'environ 600 caractères. */
  const pagesTexte = (texte) => QR.paginer(txt("mesScenarios").toUpperCase(), texte, { max: QR.OCTETS_TEXTE });
  function ouvrirLettre(url, texte) {
    ouvrirQr(txt("lettreTitre"), [url], txt("qrLettreAide"), {
      libelle: txt("qrSansReseau"),
      ouvrir: () => ouvrirQr(txt("mesScenarios"), pagesTexte(texte), txt("qrTexteAide"), { libelle: txt("qrEnLigne"), ouvrir: () => ouvrirLettre(url, texte) })
    });
  }

  /* Le serveur garde la lettre 30 jours et rend une adresse courte : le QR code reste aéré, le texte est intégral.
     Sans réseau, le texte complet part dans des QR codes numérotés. */
  async function emporter(bouton, contenu, brut) {
    const { signal } = session;
    /* Comme sur la lettre en ligne : la mention de précaution suit le panier, pas le texte. */
    const texte = [brut.split("\n").filter((l) => !l.startsWith("⚠️")).join("\n").trim(), ...(flaconAuPanier() ? [`⚠️ ${txt("poppers")}`] : [])].join("\n\n");
    bouton.disabled = true;
    toast(txt("lettreAttente"));
    try {
      const res = await fetch("/api/lettre", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          ...contenu, langue: contenu.scenario ? etat.langueEchange || langue : langue,
          articles: [...etat.panier.values()].map((l) => ({ sku_base: l.produit.sku_base, quantite: l.quantite }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (signal.aborted) return;
      etat.lettre = data.url;
      QR.dessiner($("lettre-qr"), data.url);
      choisirQr("caisse"); /* le bon reste en vue ; l'onglet « Ma lettre » apparaît à côté */
      ouvrirLettre(data.url, texte);
    } catch (err) {
      if (signal.aborted) return;
      console.warn("Lettre non mise en ligne :", err);
      ouvrirQr(txt("mesScenarios"), pagesTexte(texte), txt("qrSecours"));
    } finally {
      bouton.disabled = false;
      $("toast").classList.remove("show");
    }
  }

  /* ================= TEST EXPRESS SOLO / DUO ================= */
  const melanger = (liste) => {
    const t = [...liste];
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  };

  /* Chaque ouverture repart de zéro : plus de parcours figé à l'étape d'un essai précédent. */
  let demandeTest = 0;
  function ouvrirTest() {
    demandeTest++;
    etat.test = null;
    etat.idees = [];
    ouvrirOnglet("test");
    afficherTest();
  }

  async function demarrerTest(mode) {
    const numero = ++demandeTest;
    const { signal } = session;
    let inspirations;
    try {
      const res = await fetch(`/api/inspirations?mode=${mode}`, { signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      inspirations = data.inspirations;
    } catch (err) {
      if (signal.aborted || numero !== demandeTest) return;
      console.error("Test express :", err);
      parler(txt("testPanne"));
      return;
    }
    if (signal.aborted || numero !== demandeTest) return;
    if (!inspirations.length) {
      parler(txt("testVide"));
      return;
    }
    const parNiveau = NIVEAUX.map((_, i) => inspirations.filter((x) => x.niveau === i + 1));
    const premier = parNiveau.findIndex((l) => l.length);
    etat.test = { mode, parNiveau, niveau: premier, atteint: premier, tirages: {}, dejaTires: new Set() };
    tirer();
    ajusterBandeAuTest();
    parler(txt(mode === "duo" ? "testDuo" : "testSolo"));
  }

  function tirer() {
    const t = etat.test;
    const disponibles = t.parNiveau[t.niveau].filter((x) => !etat.idees.some((i) => i.id === x.id));
    let choix = melanger(disponibles.filter((x) => !t.dejaTires.has(x.id))).slice(0, 4);
    if (choix.length < Math.min(4, disponibles.length)) {
      choix = [...choix, ...melanger(disponibles.filter((x) => !choix.includes(x)))].slice(0, 4);
    }
    choix.forEach((x) => t.dejaTires.add(x.id));
    t.tirages[t.niveau] = choix;
    afficherTest();
  }

  function allerNiveau(niveau) {
    const t = etat.test;
    t.niveau = niveau;
    t.atteint = Math.max(t.atteint, niveau);
    if (t.tirages[niveau]) afficherTest();
    else tirer();
  }
  const niveauSuivant = () => etat.test.parNiveau.findIndex((l, i) => i > etat.test.niveau && l.length);

  function basculerIdee(idee) {
    const i = etat.idees.findIndex((x) => x.id === idee.id);
    if (i >= 0) etat.idees.splice(i, 1);
    else if (etat.idees.length >= MAX_IDEES) {
      toast(txt("ideesMax", { n: MAX_IDEES }));
      return false;
    } else etat.idees.push(idee);
    afficherTest();
    ajusterBandeAuTest();
    return true;
  }

  /* Les idées gardées, complétées par le mode choisi */
  function ajusterBandeAuTest() {
    const theme = etat.test?.mode;
    if (etat.idees.length) chargerBande({ theme, message: etat.idees.map((i) => i.texte.slice(0, 300)).join("\n") });
    else if (theme) chargerBande({ theme });
  }

  function afficherTest() {
    const t = etat.test;
    const nombre = etat.idees.length;
    $("test-start").classList.toggle("hidden", !!t);
    $("test-run").classList.toggle("hidden", !t);
    $("basket-title").textContent = `${txt("mesScenarios")} (${nombre}/${MAX_IDEES})`;
    $("btn-basket-qr").disabled = !nombre;
    $("btn-basket-products").disabled = occupe || !nombre;

    $("basket-list").replaceChildren(...(nombre ? etat.idees.map((idee, i) => {
      const li = el("li");
      const retirer = el("button", "icon-btn");
      retirer.append(icone("croix"));
      retirer.setAttribute("aria-label", txt("retirerIdee", { n: i + 1 }));
      retirer.addEventListener("click", () => basculerIdee(idee));
      li.append(el("p", "", `${i + 1}. ${idee.texte}`), retirer);
      return li;
    }) : [el("p", "muted", txt("ideesVides"))]));

    if (!t) return;
    $("levels").replaceChildren(...TEXTES[langue].niveaux.map((nom, i) => {
      const b = el("button", `level${i <= t.atteint ? " reached" : ""}`, `${i + 1}. ${nom}`);
      b.disabled = i > t.atteint || !t.parNiveau[i].length;
      if (i === t.niveau) b.setAttribute("aria-current", "step");
      b.addEventListener("click", () => allerNiveau(i));
      return b;
    }));
    $("ideas").replaceChildren(...t.tirages[t.niveau].map((idee, i) => {
      const gardee = etat.idees.some((x) => x.id === idee.id);
      const carte = el("div", `idea${gardee ? " kept" : ""}`);
      const p = el("p", "", idee.texte);
      if (idee.avertissement) {
        const alerte = el("small");
        alerte.append(icone("attention"), txt("poppers"));
        p.append(alerte);
      }
      const b = el("button", gardee ? "btn" : "btn btn-primary");
      b.append(icone(gardee ? "croix" : "plus"), txt(gardee ? "retirer" : "garder"));
      b.addEventListener("click", () => basculerIdee(idee));
      carte.append(p, b);
      return carte;
    }));
    $("btn-next-level").disabled = niveauSuivant() < 0;
  }

  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => demarrerTest(b.dataset.mode)));
  $("btn-redraw").addEventListener("click", tirer);
  $("btn-next-level").addEventListener("click", () => { rebond(); allerNiveau(niveauSuivant()); });
  $("btn-test-restart").addEventListener("click", ouvrirTest);
  $("btn-basket-qr").addEventListener("click", () => {
    emporter($("btn-basket-qr"), { idees: etat.idees.map((i) => i.id) },
      etat.idees.map((idee, i) => `${i + 1}. ${idee.texte}`).join("\n"));
  });
  $("btn-basket-products").addEventListener("click", () => envoyer(
    `${txt("ideesMessage")}\n${etat.idees.map((i) => `- ${i.texte.slice(0, 300)}`).join("\n")}`));
  $("btn-keep-scenario").addEventListener("click", () =>
    emporter($("btn-keep-scenario"), { scenario: etat.scenario }, etat.scenario.texte.replace(/\*\*/g, "")));

  /* ================= DICTÉE AU MICRO ================= */
  const microPossible = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const DICTEE_MAX_MS = 15000, SILENCE_MS = 1600;
  let dictee = null;

  function etatMicro(nom) {
    $("btn-micro").classList.toggle("ecoute", nom === "ecoute");
    $("btn-micro").disabled = nom === "transcrit";
    $("chat-input").disabled = !!nom;
    afficherAmorce(nom === "ecoute" ? txt("ecoute") : nom === "transcrit" ? txt("ecoutePrete") : null);
  }
  function afficherAmorce(message = null) {
    $("chat-form").classList.toggle("sans-micro", !microPossible);
    const modele = message || TEXTES[langue][microPossible ? "amorce" : "amorceSansMicro"];
    $("amorce").replaceChildren(...modele.split(/(\{\w+\})/).filter((m) => m.trim()).map((bout) =>
      /^\{/.test(bout) ? icone48(bout.slice(1, -1)) : el("span", "", bout.trim())));
  }

  function annulerDictee() {
    if (!dictee) return;
    dictee.annulee = true;
    dictee.arreter();
  }

  async function dicter() {
    if (dictee) { dictee.arreter(); return; }
    if (occupe) return;
    const { signal } = session;
    const courante = dictee = { annulee: false, arreter: () => { courante.annulee = true; } };
    let flux;
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      console.warn("Micro refusé :", err);
      dictee = null;
      toast(txt("ecouteRefus"));
      return;
    }
    const finir = () => flux.getTracks().forEach((piste) => piste.stop());
    if (courante.annulee) { finir(); dictee = null; return; }
    if (audioEnCours) { couperVoix(); stopMouthAnimation(); }
    setAvatarState("state-listening");
    $("chat-input").value = "";
    etatMicro("ecoute");

    const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
    const enregistreur = new MediaRecorder(flux, type ? { mimeType: type } : {});
    const morceaux = [];
    enregistreur.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
    const termine = new Promise((r) => { enregistreur.onstop = r; });
    courante.arreter = () => { if (enregistreur.state !== "inactive") enregistreur.stop(); };

    /* Fin automatique après un silence, une fois que le client a parlé */
    const contexte = new AudioContext();
    const analyse = contexte.createAnalyser();
    contexte.createMediaStreamSource(flux).connect(analyse);
    const onde = new Float32Array(analyse.fftSize);
    let aParle = false, dernierSon = Date.now();
    const debut = Date.now();
    const veille = setInterval(() => {
      analyse.getFloatTimeDomainData(onde);
      if (Math.sqrt(onde.reduce((s, v) => s + v * v, 0) / onde.length) > 0.018) { aParle = true; dernierSon = Date.now(); }
      if (Date.now() - debut > DICTEE_MAX_MS || Date.now() - dernierSon > (aParle ? SILENCE_MS : 6000)) courante.arreter();
    }, 100);
    enregistreur.start();
    await termine;
    clearInterval(veille);
    contexte.close();
    finir();
    setAvatarState("state-idle");
    if (courante.annulee || signal.aborted) { dictee = null; etatMicro(null); return; }

    etatMicro("transcrit");
    let texte = null;
    try {
      const son = new Blob(morceaux, { type: enregistreur.mimeType });
      const res = await fetch(`/api/ecoute?langue=${langue}`, { method: "POST", headers: { "Content-Type": son.type }, body: son, signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      texte = data.texte;
    } catch (err) {
      if (!signal.aborted) { console.warn("Dictée indisponible :", err); toast(txt("ecoutePanne")); }
    }
    dictee = null;
    etatMicro(null);
    if (signal.aborted || texte === null) return;
    if (!texte) toast(txt("ecouteVide"));
    else envoyer(texte);
  }
  $("btn-micro").classList.toggle("hidden", !microPossible);
  $("btn-micro").addEventListener("click", dicter);
  $("btn-clavier").addEventListener("click", () => {
    $("chat-input").focus();
    navigator.virtualKeyboard?.show(); /* sans effet là où le navigateur l'ouvre déjà */
  });

  /* ================= CHANGEMENT DE LANGUE ================= */
  function appliquerLangue(nouvelle) {
    langue = nouvelle;
    document.documentElement.lang = langue;
    document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = txt(n.dataset.t); });
    document.querySelectorAll("[data-t-label]").forEach((n) => n.setAttribute("aria-label", txt(n.dataset.tLabel)));
    document.querySelectorAll("[data-langue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langue === langue)));
    document.querySelectorAll("[data-t-titre]").forEach((n) => { n.title = txt(n.dataset.tTitre); });
    if (!dictee) afficherAmorce();
    $("bande-titre").textContent = TEXTES[langue].bande[bandeTitre];
    const surLesEnvies = !$("view-envies").classList.contains("hidden");
    afficherBoutonVoix();
    afficherEnvies();
    afficherProduits();
    if (surLesEnvies && etat.produits.length) $("btn-envies").click();
    afficherPanier();
    afficherCompteur();
    afficherTest();
    afficherComposer();
    if (etat.aNavigue) majFiltres({});
  }
  $("drapeaux").addEventListener("click", (e) => {
    const choix = e.target.closest("[data-langue]")?.dataset.langue;
    if (!choix || choix === langue) return;
    const surAccueil = $("speech-bubble").classList.contains("bienvenue");
    etat.langueEchange = null; /* le drapeau l'emporte sur la langue des messages précédents */
    appliquerLangue(choix);
    if (surAccueil) parler(txt("accueil"));
  });

  /* ================= CLIENT SUIVANT ET CONFIDENTIALITÉ ================= */
  function clientSuivant() {
    envoyerBilan();
    chargerBoutique();
    session.abort();
    session = new AbortController();
    annulerReaction();
    annulerDictee();
    demandeTest++;
    demandeComposition++;
    pageBon = 0;
    filtres = filtresVides();
    $("recherche-mots").value = "";
    $("vol").replaceChildren();
    nomsPanier.clear();
    etat = etatInitial();
    couperVoix();
    clinDoeilPrevu = false;
    setOccupe(false);
    setAvatarState("state-idle");
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    $("chat-input").value = "";
    $("scenario-bar").classList.add("hidden");
    $("toast").classList.remove("show");
    choisirQr("caisse");
    appliquerLangue("fr");
    ouvrirOnglet("conseils");
    accueillirBande();
    parler(txt("accueil"));
  }
  $("btn-next-client").addEventListener("click", clientSuivant);

  let minuterieInactivite, compteur;
  const aDesTraces = () => etat.historique.length || etat.panier.size || etat.idees.length || etat.test || etat.composer || etat.aNavigue || etat.lettre || etat.fiches.size || langue !== "fr" || $("chat-input").value;

  function surveillerInactivite() {
    clearTimeout(minuterieInactivite);
    minuterieInactivite = setTimeout(() => {
      if (!aDesTraces()) return;
      if (occupe || audioEnCours || dictee) { surveillerInactivite(); return; }
      let reste = DELAI_EFFACEMENT_S;
      $("idle-count").textContent = reste;
      $("idle-dialog").showModal();
      clearInterval(compteur);
      compteur = setInterval(() => {
        $("idle-count").textContent = --reste;
        if (reste <= 0) clientSuivant();
      }, 1000);
    }, INACTIVITE_MS);
  }
  $("idle-dialog").addEventListener("close", () => { clearInterval(compteur); surveillerInactivite(); });
  $("idle-stay").addEventListener("click", () => $("idle-dialog").close());
  ["pointerdown", "keydown", "input"].forEach((e) => document.addEventListener(e, () => {
    if (!$("idle-dialog").open) surveillerInactivite();
  }, { passive: true }));

  /* ================= IDENTITÉ DE LA BOUTIQUE ================= */
  /* Saisie dans l'administration. La dernière connue s'affiche tout de suite ; aucune donnée de client n'y figure. */
  const BOUTIQUE_KEY = "personal_shopper_boutique_v1";
  const TEXTES_ORIGINE = Object.fromEntries(Object.entries(TEXTES).map(([l, { accueil, titre, univers }]) => [l, { accueil, titre, univers }]));

  function appliquerBoutique(b) {
    if (JSON.stringify(b) === JSON.stringify(boutique)) return;
    const surAccueil = $("speech-bubble").classList.contains("bienvenue");
    boutique = b;
    for (const l of Object.keys(TEXTES)) {
      const perso = b.textes[l], origine = TEXTES_ORIGINE[l];
      TEXTES[l].accueil = perso.accueil || origine.accueil;
      TEXTES[l].titre = perso.role || origine.titre;
      TEXTES[l].univers = b.univers ? { tous: origine.univers.tous, ...Object.fromEntries(b.univers.map((cle, i) => [cle, perso.univers[i]])) } : origine.univers;
    }
    universAffiches = b.univers ? { tous: "catalogue", ...Object.fromEntries(b.univers.map((cle) => [cle, UNIVERS_ORIGINE[cle] || "etiquette"])) } : UNIVERS_ORIGINE;
    const actions = { "@test": () => ouvrirTest(), "@composer": () => ouvrirComposer() };
    envies = b.envies ? b.envies.map((e) => ({ ...e, action: actions[e.message] })) : ENVIES_ORIGINE;

    const avant = JSON.stringify(SPRITES);
    for (const nom of Object.keys(SPRITES)) SPRITES[nom] = b.sprites[nom] || (b.sprites.repos ? b.sprites.repos : SPRITES_ORIGINE[nom]);
    if (JSON.stringify(SPRITES) !== avant) {
      spritesPrecharges = precharger();
      if (!occupe && !image.classList.contains("speaking")) image.src = SPRITES.repos;
    }
    QR.choisirPortrait(b.sprites.repos);

    $("enseigne-nom").textContent = b.enseigne;
    $("enseigne-nom").classList.toggle("hidden", !b.enseigne);
    const site = b.siteWeb.replace(/^https?:\/\/(www\.)?|\/$/g, "");
    const infos = [b.adresse, b.telephone, b.horaires, site].filter(Boolean);
    $("coordonnees").replaceChildren(...infos.map((i) => el("span", "", i)));
    $("coordonnees").classList.toggle("hidden", !infos.length);
    $("pied-boutique").textContent = [b.enseigne, b.telephone].filter(Boolean).join(" · ");
    $("ticket-boutique").replaceChildren(...(b.enseigne ? [el("strong", "", b.enseigne)] : []), ...[b.adresse, b.telephone, b.horaires, site].filter(Boolean).map((i) => el("span", "", i)));
    $("ticket-boutique").classList.toggle("hidden", !b.enseigne && !infos.length);
    document.title = [b.enseigne, TEXTES.fr.titre].filter(Boolean).join(" — ");

    appliquerLangue(langue);
    if (surAccueil) ecrireBulle(txt("accueil"));
  }

  async function chargerBoutique() {
    try {
      const res = await fetch("/api/identite");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const b = await res.json();
      appliquerBoutique(b);
      try { localStorage.setItem(BOUTIQUE_KEY, JSON.stringify(b)); } catch { /* stockage bloqué */ }
    } catch (err) {
      console.warn("Identité de la boutique indisponible, dernière version conservée :", err);
    }
  }

  /* ================= BILAN ANONYME DE LA VISITE ================= */
  /* Envoyé une fois, quand l'écran s'efface : des choix et des références, jamais un message ni une dictée. */
  function noterDemande({ profil, ambiance, budget }) {
    if (profil) etat.bilan.profils.add(profil);
    if (ambiance) etat.bilan.ambiances.add(ambiance);
    const dernier = etat.bilan.budgets.at(-1);
    if (budget && (dernier?.budget !== budget || dernier.profil !== (profil || ""))) etat.bilan.budgets.push({ profil: profil || "", budget });
  }
  /* « men », « meno », « menotte titane » : seule la recherche aboutie compte. */
  function noterAbsent(q) {
    const terme = q.trim().toLowerCase();
    for (const t of etat.bilan.absents) if (terme.startsWith(t)) etat.bilan.absents.delete(t);
    if (![...etat.bilan.absents].some((t) => t.startsWith(terme))) etat.bilan.absents.add(terme);
  }
  function envoyerBilan() {
    if (!aDesTraces() || etat.bilan.envoye) return;
    etat.bilan.envoye = true;
    const { bilan: b, panier } = etat;
    const corps = {
      profils: [...b.profils], ambiances: [...b.ambiances], budgets: b.budgets.slice(-5), recommandes: [...b.recommandes].slice(-80),
      ajoutes: [...b.ajoutes].slice(-50), absents: [...b.absents].slice(-8), bon: b.bon,
      panier: [...panier.values()].map((l) => ({ sku_base: l.produit.sku_base, quantite: l.quantite }))
    };
    navigator.sendBeacon?.("/api/bilan", new Blob([JSON.stringify(corps)], { type: "application/json" }));
  }
  window.addEventListener("pagehide", envoyerBilan);

  /* ================= SIGNATURE DES CONCEPTEURS ================= */
  QR.signer($("a2i-qr-mini"));
  document.querySelectorAll("[data-a2i]").forEach((lien) => lien.addEventListener("click", (e) => {
    e.preventDefault(); /* quitter la page effacerait le panier du client */
    QR.dessiner($("a2i-qr"), QR.ADRESSE_A2I, { centre: "a2i" });
    $("a2i-dialog").showModal();
  }));
  $("a2i-ouvrir").addEventListener("click", () => {
    $("a2i-page").src = `/a2i.html?borne=1&lang=${langue}`;
    $("a2i-page").classList.remove("hidden");
    $("a2i-carte").classList.add("hidden");
  });
  $("a2i-fermer").addEventListener("click", () => $("a2i-dialog").close());
  $("a2i-dialog").addEventListener("close", () => {
    $("a2i-page").removeAttribute("src"); /* la mémoire de la tablette est rendue */
    $("a2i-page").classList.add("hidden");
    $("a2i-carte").classList.remove("hidden");
  });

  /* ================= INITIALISATION ================= */
  document.querySelectorAll("[data-medaillon]").forEach((n) => { n.innerHTML = ORNEMENTS.medaillon(n.dataset.medaillon); });
  let derniere = null;
  try { derniere = JSON.parse(localStorage.getItem(BOUTIQUE_KEY)); } catch { /* absente ou illisible */ }
  if (derniere?.textes?.fr && derniere.sprites) appliquerBoutique(derniere);
  else appliquerLangue("fr");
  accueillirBande();
  parler(txt("accueil"));
  surveillerInactivite();
  chargerBoutique();
})();
