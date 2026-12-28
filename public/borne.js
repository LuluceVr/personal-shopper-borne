/* Borne « Conseiller Sensoriel & Personal Shopper » : socle Djinn Fizz (avatar, voix, lip-sync) + catalogue. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const VOICE_KEY = "personal_shopper_voice_v1";
  const MAX_IDEES = 5;
  const INACTIVITE_MS = 180000; /* laisse le temps de scanner un QR code */
  const DELAI_EFFACEMENT_S = 30;
  const OCTETS_PAR_QR = 900;    /* au-delà, le QR devient trop dense pour un smartphone */

  const ACCUEIL = "Bienvenue dans notre boutique ! Je suis votre **Personal Shopper**. Dites-moi votre envie, je vous guide avec tact, en solo ou à deux.\n\nWelcome! ¡Bienvenido! Ask me in your language.";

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
  const ENVIES = [
    { icone: "test", titre: "Faire le Test Express", detail: "En solo ou en duo, cinq niveaux", onglet: "test" },
    { icone: "panier", titre: "Composer un panier", detail: "Selon mon budget et mes envies", theme: "panier", message: "Je veux composer un panier selon mon budget et mes envies." },
    { icone: "plume", titre: "Première découverte en douceur", detail: "Un article simple et rassurant", theme: "decouverte", message: "Je cherche un article doux et rassurant pour une première découverte en solo." },
    { icone: "bougie", titre: "Massage et ambiance", detail: "Huiles, bougies et parfums", theme: "massage", message: "Que conseillez-vous pour une soirée massage et ambiance sensorielle à deux ?" },
    { icone: "piment", titre: "Pimenter notre couple", detail: "Relancer le désir, casser la routine", theme: "couple", message: "Nous sommes ensemble depuis longtemps, comment relancer le désir et sortir de la routine ?" },
    { icone: "souffle", titre: "Découvrir la gamme Womanizer", detail: "Plaisir sans contact", theme: "womanizer", message: "Montrez-moi toute la gamme Womanizer." },
    { icone: "flacon", titre: "Bien choisir un poppers", detail: "Molécules et précautions", message: "Quel poppers choisir selon mes envies ?" },
    { icone: "masque", titre: "Un scénario avec mon panier", detail: "Une mise en scène sur mesure", theme: "scenario", message: "Créez-moi un scénario sur mesure avec les articles de mon panier." }
  ];

  const NIVEAUX = ["Douceur", "Tension", "Jeu", "Audace", "Frissons"];

  const SPRITES = {
    repos: "images/professeur-repos.jpg",
    parole: "images/professeur-parole.jpg",
    reflexion: "images/professeur-reflexion.jpg",
    clindoeil: "images/professeur-clindoeil.jpg"
  };
  /* Références conservées : sinon le navigateur peut libérer les images et la bouche prend du retard */
  const spritesPrecharges = Object.values(SPRITES).map((src) => Object.assign(new Image(), { src }));

  /* ================= ÉTAT ================= */
  /* Tout reste en mémoire vive : rien du client n'est enregistré sur la tablette. */
  const etatInitial = () => ({
    historique: [],
    produits: [],          /* dernière liste affichée */
    proposes: new Set(),   /* SKU déjà vus, pour varier les propositions */
    panier: new Map(),     /* sku_base → { produit, quantite } */
    idees: [],             /* panier de scénarios */
    scenario: null,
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
  const enCentimes = (prix) => Math.round(Number(prix) * 100);
  const euros = (centimes) => (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

  let minuterieToast;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => $("toast").classList.remove("show"), 2400);
  }

  function ouvrirOnglet(nom) {
    document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === nom)));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${nom}`));
  }
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => ouvrirOnglet(t.dataset.tab)));

  /* ================= AVATAR ================= */
  const avatar = $("avatar-wrapper");
  const image = $("shopper-img");
  let expressionTimer = null, mouthTimer = null, mouthStopTimer = null, mouthFrame = null;
  let audioEnCours = null, clinDoeilPrevu = false;

  image.addEventListener("error", () => {
    if (!image.src.endsWith(SPRITES.repos)) image.src = SPRITES.repos;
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
    $("btn-voice").textContent = voixActive ? "🔊 Voix : oui" : "🔇 Voix : non";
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
  function ecrireBulle(texte) {
    const bulle = $("speech-text");
    bulle.replaceChildren(...texte.split(/(\*\*[^*]+\*\*)/).map((bout) =>
      bout.startsWith("**") && bout.endsWith("**") && bout.length > 4
        ? el("strong", "", bout.slice(2, -2))
        : document.createTextNode(bout)));
    bulle.scrollTop = 0;
    document.querySelector(".shopper-pane").classList.toggle("long-reply", texte.length > 300);
  }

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
    setOccupe(true);
    clearTimeout(minuterieSaisie);
    if (bande) chargerBande(bande);
    clinDoeilPrevu = false;
    couperVoix();
    haltMouth();
    clearExpression();
    image.src = SPRITES.reflexion;
    ecrireBulle("Je parcours nos rayons pour vous…");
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
      parler("Je n'arrive pas à consulter nos rayons pour l'instant. Réessayez dans un moment, ou demandez à un vendeur.");
      return;
    }

    etat.historique.push({ role: "user", content: message }, { role: "assistant", content: data.reply });
    if (data.poppersInterdits) {
      etat.produits = etat.produits.filter((p) => !p.avertissement);
      afficherProduits();
      retirerPoppersDeLaBande();
    }
    if (data.products.length) {
      etat.produits = data.products;
      data.products.forEach((p) => etat.proposes.add(p.sku_base));
      afficherProduits();
      ouvrirOnglet("conseils");
    }
    if (data.suggestions) afficherBande(data.suggestions, "D'après votre demande");
    else if (data.themeBande && data.themeBande !== bandeTheme && !bande?.theme) chargerBande({ theme: data.themeBande });
    (data.cartAdd || []).forEach((p) => ajouterAuPanier(p, p.quantite));
    etat.scenario = data.scenario ? data.reply.replace(/\*\*/g, "") : null;
    $("scenario-bar").classList.toggle("hidden", !etat.scenario);
    if (etat.scenario) ouvrirOnglet("conseils");
    if (data.tab) ouvrirOnglet(data.tab);

    clinDoeilPrevu = true;
    parler(data.reply, data.audioBase64);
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

  $("chips").append(...ENVIES.map((envie) => {
    const b = el("button", "chip-btn");
    b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONES[envie.icone]}</svg>`;
    b.append(el("span", "", envie.titre), el("small", "", envie.detail));
    b.addEventListener("click", () => {
      if (envie.onglet) ouvrirOnglet(envie.onglet);
      else envoyer(envie.message, envie.theme ? { theme: envie.theme } : null);
    });
    return b;
  }));

  /* ================= CARTES PRODUITS ================= */
  function afficherProduits() {
    const vide = !etat.produits.length;
    $("view-envies").classList.toggle("hidden", !vide);
    $("view-products").classList.toggle("hidden", vide);
    $("products-title").textContent = `Ma sélection pour vous (${etat.produits.length})`;
    $("products-grid").replaceChildren(...etat.produits.map(carteProduit));
    $("products-scroll").scrollTop = 0;
  }

  function carteProduit(p, i) {
    const carte = el("article", "product-card");
    carte.style.animationDelay = `${i * 60}ms`;
    const photo = el("div", "product-photo");
    const sansPhoto = () => {
      photo.classList.add("no-photo");
      photo.replaceChildren(el("span", "", p.marque));
    };
    if (p.url_image) {
      const img = el("img");
      img.alt = `${p.marque} ${p.modele}`;
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", sansPhoto);
      img.src = p.url_image;
      photo.append(img);
    } else sansPhoto();

    const infos = el("div", "product-info");
    infos.append(el("div", "product-brand", p.marque), el("div", "product-model", p.modele));
    if (p.description_courte) infos.append(el("p", "product-desc", p.description_courte));
    if (p.avertissement) infos.append(el("p", "product-warning", `⚠️ ${p.avertissement}`));
    const prix = el("div", "product-price", `${euros(enCentimes(p.prix_conseille_eur))} `);
    prix.append(el("small", "", "TTC"));
    const bouton = el("button", "btn btn-primary", "+ Ajouter au panier");
    bouton.addEventListener("click", () => ajouterAuPanier(p) && rebond());
    infos.append(prix, bouton);
    carte.append(photo, el("span", "product-num", String(i + 1)), infos);
    return carte;
  }

  $("btn-envies").addEventListener("click", () => {
    $("view-envies").classList.remove("hidden");
    $("view-products").classList.add("hidden");
  });
  $("btn-autre").addEventListener("click", () => envoyer("Montrez-moi une autre sélection.", null));

  /* ================= BANDE DE SUGGESTIONS ================= */
  /* Elle suit le client pas à pas : accueil, envie touchée, texte en cours de frappe, réponse du conseiller,
     mode et idées du Test Express. Sans résultat pertinent, la sélection en place reste affichée. */
  const TITRES_BANDE = {
    accueil: "À découvrir en ce moment", panier: "Pour composer votre panier", decouverte: "Pour une première découverte",
    massage: "Pour une soirée massage", couple: "Pour pimenter votre couple", womanizer: "Plaisir sans contact",
    scenario: "Pour planter le décor", solo: "Pour un moment en solo", duo: "Pour un moment à deux"
  };
  const VITESSE_BANDE = 26; /* pixels par seconde : lisible sans attraper le regard */
  const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");
  const fenetre = $("bande-fenetre");
  const piste = $("bande-piste");
  let bandeDemande = 0, bandeTheme = null, bandeProduits = [];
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
      if (data.products.length) afficherBande(data.products, TITRES_BANDE[theme] || "D'après votre demande", theme);
    } catch (err) {
      if (signal.aborted || numero !== bandeDemande) return;
      console.warn("Suggestions indisponibles :", err);
      if (!bandeProduits.length) $("bande").classList.add("hidden");
    }
  }

  function afficherBande(produits, titre, theme = null) {
    bandeDemande++;
    bandeTheme = theme;
    bandeProduits = produits;
    $("bande").classList.remove("hidden");
    piste.classList.add("change");
    clearTimeout(minuterieFondu);
    minuterieFondu = setTimeout(() => {
      $("bande-titre").textContent = titre;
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
    img.addEventListener("error", () => {
      if (img.src !== p.url_image) { img.src = p.url_image; return; } /* réduction impossible : photo d'origine */
      if (!bandeProduits.includes(p)) return;
      bandeProduits = bandeProduits.filter((x) => x !== p); /* photo introuvable : l'article quitte la bande */
      if (bandeProduits.length) remplirPiste();
      else $("bande").classList.add("hidden");
    });
    img.src = `/.netlify/images?url=${encodeURIComponent(p.url_image)}&w=300&h=300&fit=contain&q=75`;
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

  let derniereImage = 0;
  function defiler(maintenant) {
    const dt = Math.min(0.05, (maintenant - derniereImage) / 1000);
    derniereImage = maintenant;
    if (largeurLot) {
      if (!glisse) {
        elan *= Math.exp(-3.5 * dt);
        const enPause = survol || mouvementReduit.matches || document.querySelector("dialog[open]") || piste.querySelector(":focus-visible");
        decalage += (elan + (enPause ? 0 : VITESSE_BANDE)) * dt;
      }
      decalage = ((decalage % largeurLot) + largeurLot) % largeurLot;
      piste.style.transform = `translate3d(${-decalage}px, 0, 0)`;
    }
    requestAnimationFrame(defiler);
  }
  requestAnimationFrame(defiler);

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

  function ouvrirFiche(p) {
    $("fiche-carte").replaceChildren(carteProduit(p, 0));
    $("fiche-dialog").showModal();
    $("fiche-carte").scrollTop = 0;
  }
  $("fiche-carte").addEventListener("click", (e) => { if (e.target.closest(".btn-primary")) $("fiche-dialog").close(); });
  $("fiche-fermer").addEventListener("click", () => $("fiche-dialog").close());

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
      $("bande-titre").textContent = TITRES_BANDE.accueil;
      piste.replaceChildren(...Array.from({ length: 12 }, () => {
        const n = el("div", "vignette-attente");
        n.append(el("span"));
        return n;
      }));
    }
    chargerBande({ theme: "accueil" });
  }
  /* Borne au repos : la sélection d'accueil se renouvelle toutes les dix minutes */
  setInterval(() => { if (!aDesTraces()) accueillirBande(); }, 600000);

  /* ================= PANIER ================= */
  function ajouterAuPanier(p, quantite = 1) {
    const ligne = etat.panier.get(p.sku_base) || { produit: p, quantite: 0 };
    if (ligne.quantite >= p.stock) {
      toast(`Stock maximum atteint : ${p.stock} en rayon`);
      return false;
    }
    ligne.quantite = Math.min(p.stock, ligne.quantite + quantite);
    etat.panier.set(p.sku_base, ligne);
    afficherPanier();
    toast("Ajouté à votre panier ✔");
    return true;
  }

  const totalPanier = () =>
    [...etat.panier.values()].reduce((s, l) => s + enCentimes(l.produit.prix_conseille_eur) * l.quantite, 0);

  function texteBon() {
    const lignes = [...etat.panier.values()].map((l) =>
      `${l.quantite} x ${l.produit.sku_base} = ${((enCentimes(l.produit.prix_conseille_eur) * l.quantite) / 100).toFixed(2)}`);
    return ["BON DE CAISSE", ...lignes, `TOTAL TTC = ${(totalPanier() / 100).toFixed(2)} EUR`].join("\n");
  }

  function afficherPanier() {
    const lignes = [...etat.panier.values()];
    const nombre = lignes.reduce((s, l) => s + l.quantite, 0);
    $("cart-count").textContent = nombre;
    $("cart-count").classList.toggle("hidden", !nombre);
    $("cart-empty").classList.toggle("hidden", !!nombre);
    $("cart-full").classList.toggle("hidden", !nombre);
    if (!nombre) return;

    $("cart-lines").replaceChildren(...lignes.map((l) => {
      const { produit: p } = l;
      const tr = el("tr");
      const qte = el("div", "qty");
      const bouton = (texte, label, action) => {
        const b = el("button", "icon-btn", texte);
        b.setAttribute("aria-label", `${label} : ${p.modele}`);
        b.addEventListener("click", () => { action(); afficherPanier(); });
        return b;
      };
      const moins = bouton("−", "Retirer un exemplaire", () => l.quantite--);
      const plus = bouton("+", "Ajouter un exemplaire", () => l.quantite++);
      moins.disabled = l.quantite <= 1;
      plus.disabled = l.quantite >= p.stock;
      qte.append(moins, el("b", "", String(l.quantite)), plus);

      const modele = el("td", "", p.modele);
      modele.append(el("span", "sku", p.sku_base));
      const cellule = (contenu, classe) => { const td = el("td", classe); td.append(contenu); return td; };
      tr.append(
        cellule(qte), el("td", "", p.marque), modele,
        el("td", "num", euros(enCentimes(p.prix_conseille_eur) * l.quantite)),
        cellule(bouton("✕", "Supprimer du panier", () => etat.panier.delete(p.sku_base)), "num")
      );
      return tr;
    }));
    const avertissement = lignes.find((l) => l.produit.avertissement)?.produit.avertissement;
    $("cart-warning").textContent = avertissement ? `⚠️ ${avertissement}` : "";
    $("cart-warning").classList.toggle("hidden", !avertissement);
    $("cart-total").textContent = euros(totalPanier());
    dessinerQr($("cart-qr"), texteBon(), "M");
  }
  $("btn-cart-start").addEventListener("click", () => ouvrirOnglet("conseils"));
  $("btn-cart-qr").addEventListener("click", () =>
    ouvrirQr("Bon de caisse", [texteBon()], `Total TTC : ${euros(totalPanier())}. À présenter en caisse.`));

  /* ================= QR CODES (100 % NAVIGATEUR) ================= */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const octets = (texte) => new TextEncoder().encode(texte).length;

  function dessinerQr(canvas, texte, correction = "L") {
    const qr = qrcode(0, correction);
    qr.addData(texte, "Byte");
    qr.make();
    const n = qr.getModuleCount(), marge = 4, pas = 8;
    canvas.width = canvas.height = (n + marge * 2) * pas;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.isDark(y, x)) ctx.fillRect((x + marge) * pas, (y + marge) * pas, pas, pas);
      }
    }
  }

  /* Un seul QR dans la plupart des cas ; un texte long est découpé en pages [1/2], [2/2] entre deux phrases */
  function pagesQr(titre, texte) {
    const pages = [""];
    for (const phrase of texte.match(/[^.!?…\n]*[.!?…\n]*\s*/g).filter(Boolean)) {
      const page = pages.at(-1) + phrase;
      if (pages.at(-1) && octets(page) > OCTETS_PAR_QR) pages.push(phrase);
      else pages[pages.length - 1] = page;
    }
    return pages.map((p, i) => `${titre}${pages.length > 1 ? ` [${i + 1}/${pages.length}]` : ""}\n\n${p.trim()}`);
  }

  let qr = { titre: "", pages: [], aide: "", index: 0 };
  function ouvrirQr(titre, pages, aide) {
    qr = { titre, pages, aide, index: 0 };
    afficherPageQr();
    $("qr-dialog").showModal();
  }
  function afficherPageQr() {
    const { titre, pages, aide, index } = qr;
    $("qr-title").textContent = pages.length > 1 ? `${titre} : page ${index + 1} sur ${pages.length}` : titre;
    $("qr-help").textContent = aide;
    dessinerQr($("qr-large"), pages[index]);
    $("qr-prev").classList.toggle("hidden", index === 0);
    $("qr-next").classList.toggle("hidden", index >= pages.length - 1);
  }
  $("qr-prev").addEventListener("click", () => { qr.index--; afficherPageQr(); });
  $("qr-next").addEventListener("click", () => { qr.index++; afficherPageQr(); });
  $("qr-close").addEventListener("click", () => $("qr-dialog").close());

  /* ================= TEST EXPRESS SOLO / DUO ================= */
  const melanger = (liste) => {
    const t = [...liste];
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  };

  async function demarrerTest(mode) {
    const { signal } = session;
    let inspirations;
    try {
      const res = await fetch(`/api/inspirations?mode=${mode}`, { signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      inspirations = data.inspirations;
    } catch (err) {
      if (signal.aborted) return;
      console.error("Test express :", err);
      parler("Le Test Express fait une petite pause. Réessayez dans un instant.");
      return;
    }
    if (!inspirations.length) {
      parler("Les idées du Test Express ne sont pas encore disponibles sur cette borne. Dites-moi plutôt ce qui vous ferait envie !");
      return;
    }
    const parNiveau = NIVEAUX.map((_, i) => inspirations.filter((x) => x.niveau === i + 1));
    const premier = parNiveau.findIndex((l) => l.length);
    etat.test = { mode, parNiveau, niveau: premier, atteint: premier, tirages: {}, dejaTires: new Set() };
    tirer();
    ajusterBandeAuTest();
    parler(mode === "duo"
      ? "À vous deux ! Lisez les idées à voix haute et gardez celles qui vous font sourire tous les deux."
      : "Ce moment est à vous. Gardez les idées qui vous parlent, puis montez d'un niveau quand vous le souhaitez.");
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
      toast(`${MAX_IDEES} idées maximum : retirez-en une d'abord`);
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
    $("btn-resume-basket").classList.toggle("hidden", !nombre);
    $("btn-resume-basket").textContent = `Afficher le QR code de mes scénarios (${nombre})`;
    $("basket-title").textContent = `Mes scénarios (${nombre}/${MAX_IDEES})`;
    $("btn-basket-qr").disabled = !nombre;
    $("btn-basket-products").disabled = occupe || !nombre;

    $("basket-list").replaceChildren(...(nombre ? etat.idees.map((idee, i) => {
      const li = el("li");
      const retirer = el("button", "icon-btn", "✕");
      retirer.setAttribute("aria-label", `Retirer l'idée ${i + 1}`);
      retirer.addEventListener("click", () => basculerIdee(idee));
      li.append(el("p", "", `${i + 1}. ${idee.texte}`), retirer);
      return li;
    }) : [el("p", "muted", "Gardez les idées qui vous tentent, elles s'ajoutent ici.")]));

    if (!t) return;
    $("levels").replaceChildren(...NIVEAUX.map((nom, i) => {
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
      if (idee.avertissement) p.append(el("small", "", `⚠️ ${idee.avertissement}`));
      const b = el("button", gardee ? "btn" : "btn btn-primary", gardee ? "Retirer" : "+ Garder");
      b.addEventListener("click", () => basculerIdee(idee));
      carte.append(p, b);
      return carte;
    }));
    $("btn-next-level").disabled = niveauSuivant() < 0;
  }

  function ouvrirQrIdees() {
    const avertissements = [...new Set(etat.idees.map((i) => i.avertissement).filter(Boolean))];
    const texte = [...etat.idees.map((idee, i) => `${i + 1}. ${idee.texte}`), ...avertissements].join("\n");
    ouvrirQr("Mes scénarios", pagesQr("MES SCÉNARIOS", texte),
      "Scannez avec l'appareil photo de votre téléphone, puis copiez le texte. Rien n'est envoyé sur Internet.");
  }

  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => demarrerTest(b.dataset.mode)));
  $("btn-redraw").addEventListener("click", tirer);
  $("btn-next-level").addEventListener("click", () => { rebond(); allerNiveau(niveauSuivant()); });
  $("btn-test-restart").addEventListener("click", () => { etat.test = null; afficherTest(); });
  $("btn-basket-qr").addEventListener("click", ouvrirQrIdees);
  $("btn-resume-basket").addEventListener("click", ouvrirQrIdees);
  $("btn-basket-products").addEventListener("click", () => envoyer(
    `Voici les idées retenues dans notre test express. Quels articles du magasin y correspondent ?\n${etat.idees.map((i) => `- ${i.texte.slice(0, 300)}`).join("\n")}`));
  $("btn-keep-scenario").addEventListener("click", () => {
    const idee = { id: `scenario-${Date.now()}`, texte: etat.scenario };
    if (!basculerIdee(idee)) return;
    $("scenario-bar").classList.add("hidden");
    ouvrirQrIdees();
  });

  /* ================= CLIENT SUIVANT ET CONFIDENTIALITÉ ================= */
  function clientSuivant() {
    session.abort();
    session = new AbortController();
    etat = etatInitial();
    couperVoix();
    clinDoeilPrevu = false;
    setOccupe(false);
    setAvatarState("state-idle");
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    $("chat-input").value = "";
    $("scenario-bar").classList.add("hidden");
    $("toast").classList.remove("show");
    afficherProduits();
    afficherPanier();
    afficherTest();
    ouvrirOnglet("conseils");
    accueillirBande();
    parler(ACCUEIL);
  }
  $("btn-next-client").addEventListener("click", clientSuivant);

  let minuterieInactivite, compteur;
  const aDesTraces = () => etat.historique.length || etat.panier.size || etat.idees.length || etat.test || $("chat-input").value;

  function surveillerInactivite() {
    clearTimeout(minuterieInactivite);
    minuterieInactivite = setTimeout(() => {
      if (!aDesTraces()) return;
      if (occupe || audioEnCours) { surveillerInactivite(); return; }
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

  /* ================= INITIALISATION ================= */
  afficherProduits();
  afficherPanier();
  afficherTest();
  accueillirBande();
  parler(ACCUEIL);
  surveillerInactivite();
})();
