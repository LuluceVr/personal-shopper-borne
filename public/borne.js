/* Borne « Conseiller Sensoriel & Personal Shopper » : socle Djinn Fizz (avatar, voix, lip-sync) + catalogue. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const VOICE_KEY = "personal_shopper_voice_v1";
  const MAX_IDEES = 5;
  const INACTIVITE_MS = 180000; /* laisse le temps de scanner un QR code */
  const DELAI_EFFACEMENT_S = 30;
  const OCTETS_PAR_QR = 900;    /* au-delà, le QR devient trop dense pour un smartphone */

  const DELAI_REACTION_MS = 1500; /* plusieurs touches rapprochées dans le panier = une seule réaction */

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
  const ENVIES = [
    { icone: "test", onglet: "test" },
    { icone: "panier", theme: "panier" },
    { icone: "plume", theme: "decouverte" },
    { icone: "bougie", theme: "massage" },
    { icone: "piment", theme: "couple" },
    { icone: "souffle", theme: "womanizer" },
    { icone: "flacon" },
    { icone: "masque", theme: "scenario" }
  ];
  const NIVEAUX = TEXTES.fr.niveaux;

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
  const enCentimes = (prix) => Math.round(Number(prix) * 100);
  const euros = (centimes) => (centimes / 100).toLocaleString(LOCALES[langue], { style: "currency", currency: "EUR" });

  let minuterieToast;
  function toast(message, nomIcone) {
    $("toast").replaceChildren(message, ...(nomIcone ? [icone(nomIcone)] : []));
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
    $("btn-voice").replaceChildren(icone(voixActive ? "voix-oui" : "voix-non"), txt(voixActive ? "voixOui" : "voixNon"));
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
    $("speech-bubble").classList.toggle("bienvenue", texte === txt("accueil"));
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
    if (data.suggestions) afficherBande(data.suggestions, "demande");
    else if (data.themeBande && data.themeBande !== bandeTheme && !bande?.theme) chargerBande({ theme: data.themeBande });
    (data.cartAdd || []).forEach((p) => ajouterAuPanier(p, p.quantite));
    /* sa réponse commente déjà ces ajouts-là */
    (data.cartAdd || []).forEach((p) => { if (etat.panier.has(p.sku_base)) etat.panierVu.set(p.sku_base, etat.panier.get(p.sku_base).quantite); });
    etat.scenario = data.scenario ? data.reply.replace(/\*\*/g, "") : null;
    $("scenario-bar").classList.toggle("hidden", !etat.scenario);
    if (etat.scenario) ouvrirOnglet("conseils");
    if (data.tab) ouvrirOnglet(data.tab);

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
    $("chips").replaceChildren(...ENVIES.map((envie) => {
      const [titre, detail, message] = TEXTES[langue].envies[envie.icone];
      const b = el("button", "chip-btn");
      b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONES[envie.icone]}</svg>`;
      b.append(el("span", "", titre), el("small", "", detail));
      b.addEventListener("click", () => {
        if (envie.onglet) ouvrirOnglet(envie.onglet);
        else envoyer(message, envie.theme ? { theme: envie.theme } : null);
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
    $("products-grid").replaceChildren(...etat.produits.map(carteProduit));
    $("products-scroll").scrollTop = 0;
  }

  function poserPhoto(cadre, p) {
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
    img.addEventListener("error", () => { if (img.isConnected) sansPhoto(); });
    img.src = p.url_image;
    cadre.prepend(img);
  }

  function carteProduit(p, i) {
    const carte = el("article", "product-card");
    carte.style.animationDelay = `${i * 60}ms`;
    const photo = el("button", "product-photo");
    photo.type = "button";
    photo.setAttribute("aria-label", `${txt("voirFiche")} : ${p.marque} ${p.modele}`);
    poserPhoto(photo, p);
    photo.append(el("span", "voir-fiche", txt("voirFiche")));
    /* Toute la carte ouvre la fiche, sauf le bouton d'ajout */
    carte.addEventListener("click", (e) => { if (!e.target.closest(".btn")) ouvrirFiche(p); });

    const infos = el("div", "product-info");
    infos.append(el("div", "product-brand", p.marque), el("div", "product-model", p.modele));
    if (p.description_courte && p.description_courte !== p.modele) infos.append(el("p", "product-desc", p.description_courte));
    if (p.avertissement) {
      const alerte = el("p", "product-warning");
      alerte.append(icone("attention"), txt("poppers"));
      infos.append(alerte);
    }
    const prix = el("div", "product-price", `${euros(enCentimes(p.prix_conseille_eur))} `);
    prix.append(el("small", "", txt("ttc")));
    const bouton = el("button", "btn btn-primary");
    bouton.append(icone("plus"), txt("ajouter"));
    bouton.addEventListener("click", () => ajouterAuPanier(p) && rebond());
    infos.append(prix, bouton);
    carte.append(photo, el("span", "product-num", String(i + 1)), infos);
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

  /* ================= FICHE D'UN ARTICLE ================= */
  /* La fenêtre s'ouvre tout de suite ; l'accroche improvisée arrive ensuite. */
  let ficheOuverte = null;

  function ouvrirFiche(p) {
    ficheOuverte = p;
    $("fiche-photo").replaceChildren();
    poserPhoto($("fiche-photo"), p);
    $("fiche-marque").textContent = p.marque;
    $("fiche-nom").textContent = nomCourt(p);
    $("fiche-alerte").replaceChildren(...(p.avertissement ? [icone("attention"), txt("poppers")] : []));
    $("fiche-alerte").classList.toggle("hidden", !p.avertissement);
    $("fiche-prix").replaceChildren(`${euros(enCentimes(p.prix_conseille_eur))} `, el("small", "", txt("ttc")));
    const complet = (etat.panier.get(p.sku_base)?.quantite || 0) >= p.stock;
    $("fiche-ajouter").disabled = complet;
    $("fiche-ajouter").replaceChildren(icone(complet ? "coche" : "plus"), txt(complet ? "dejaAuPanier" : "ajouter"));
    raconterFiche(p);
    if (!$("fiche-dialog").open) $("fiche-dialog").showModal();
    $("fiche-texte").scrollTop = 0;
  }

  async function raconterFiche(p) {
    const { signal } = session;
    const { fiches } = etat;
    const parle = langue;
    const cle = `${parle}|${p.sku_base}`;
    if (!fiches.has(cle)) {
      const attente = el("div", "fiche-attente");
      attente.append(...Array.from({ length: 5 }, () => el("span")));
      $("fiche-recit").replaceChildren(attente);
      const demande = fetch("/api/fiche", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ sku_base: p.sku_base, langue: parle })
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
    if (recit.descriptif) contenu.push(el("p", "fiche-descriptif", recit.descriptif));
    if (recit.points.length) {
      const liste = el("ul", "fiche-points");
      liste.append(...recit.points.map((point) => el("li", "", point)));
      contenu.push(liste);
    }
    $("fiche-recit").replaceChildren(...contenu);
  }

  $("fiche-ajouter").addEventListener("click", () => {
    if (ajouterAuPanier(ficheOuverte)) rebond();
    $("fiche-dialog").close();
  });
  $("fiche-fermer").addEventListener("click", () => $("fiche-dialog").close());
  $("fiche-dialog").addEventListener("click", (e) => { if (e.target === $("fiche-dialog")) $("fiche-dialog").close(); });
  $("fiche-dialog").addEventListener("close", () => { ficheOuverte = null; });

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
  setInterval(() => { if (!aDesTraces()) accueillirBande(); }, 600000);

  /* ================= PANIER ================= */
  const nomsPanier = new Map(); /* un article retiré garde son nom pour la réaction du conseiller */

  function ajouterAuPanier(p, quantite = 1) {
    const ligne = etat.panier.get(p.sku_base) || { produit: p, quantite: 0 };
    if (ligne.quantite >= p.stock) {
      toast(txt("stockMax", { n: p.stock }));
      return false;
    }
    ligne.quantite = Math.min(p.stock, ligne.quantite + quantite);
    etat.panier.set(p.sku_base, ligne);
    nomsPanier.set(p.sku_base, p.modele);
    afficherPanier();
    signalerPanier();
    toast(txt("ajoute"), "coche");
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
      const bouton = (nomIcone, label, action) => {
        const b = el("button", "icon-btn");
        b.append(icone(nomIcone));
        b.setAttribute("aria-label", `${label} : ${p.modele}`);
        b.addEventListener("click", () => { action(); afficherPanier(); signalerPanier(); });
        return b;
      };
      const moins = bouton("moins", txt("moins"), () => l.quantite--);
      const plus = bouton("plus", txt("plus"), () => l.quantite++);
      moins.disabled = l.quantite <= 1;
      plus.disabled = l.quantite >= p.stock;
      qte.append(moins, el("b", "", String(l.quantite)), plus);

      const modele = el("td");
      const lien = el("button", "lien-fiche");
      lien.type = "button";
      lien.setAttribute("aria-label", `${txt("voirFiche")} : ${p.modele}`);
      if (p.url_image) {
        const img = el("img");
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", () => img.remove());
        img.src = p.url_image;
        lien.append(img);
      }
      const nom = el("span", "", nomCourt(p)); /* la marque a déjà sa colonne */
      nom.append(el("span", "sku", p.sku_base));
      lien.append(nom);
      lien.addEventListener("click", () => ouvrirFiche(p));
      modele.append(lien);
      const cellule = (contenu, classe) => { const td = el("td", classe); td.append(contenu); return td; };
      tr.append(
        cellule(qte), el("td", "", p.marque), modele,
        el("td", "num", euros(enCentimes(p.prix_conseille_eur) * l.quantite)),
        cellule(bouton("croix", txt("supprimer"), () => etat.panier.delete(p.sku_base)), "num")
      );
      return tr;
    }));
    const avertissement = lignes.some((l) => l.produit.avertissement);
    $("cart-warning").replaceChildren(...(avertissement ? [icone("attention"), txt("poppers")] : []));
    $("cart-warning").classList.toggle("hidden", !avertissement);
    $("cart-total").textContent = euros(totalPanier());
    dessinerQr($("cart-qr"), texteBon(), "M");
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
  $("btn-cart-qr").addEventListener("click", () =>
    ouvrirQr(txt("bon"), [texteBon()], txt("qrBonAide", { total: euros(totalPanier()) })));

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
    $("qr-title").textContent = pages.length > 1 ? txt("pageSur", { titre, i: index + 1, n: pages.length }) : titre;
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
      parler(txt("testPanne"));
      return;
    }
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
    $("btn-resume-basket").classList.toggle("hidden", !nombre);
    $("btn-resume-basket").textContent = txt("qrIdees", { n: nombre });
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

  function ouvrirQrIdees() {
    const avertissements = etat.idees.some((i) => i.avertissement) ? [txt("poppers")] : [];
    const texte = [...etat.idees.map((idee, i) => `${i + 1}. ${idee.texte}`), ...avertissements].join("\n");
    ouvrirQr(txt("mesScenarios"), pagesQr(txt("mesScenarios").toUpperCase(), texte), txt("qrIdeesAide"));
  }

  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => demarrerTest(b.dataset.mode)));
  $("btn-redraw").addEventListener("click", tirer);
  $("btn-next-level").addEventListener("click", () => { rebond(); allerNiveau(niveauSuivant()); });
  $("btn-test-restart").addEventListener("click", () => { etat.test = null; afficherTest(); });
  $("btn-basket-qr").addEventListener("click", ouvrirQrIdees);
  $("btn-resume-basket").addEventListener("click", ouvrirQrIdees);
  $("btn-basket-products").addEventListener("click", () => envoyer(
    `${txt("ideesMessage")}\n${etat.idees.map((i) => `- ${i.texte.slice(0, 300)}`).join("\n")}`));
  $("btn-keep-scenario").addEventListener("click", () => {
    const idee = { id: `scenario-${Date.now()}`, texte: etat.scenario };
    if (!basculerIdee(idee)) return;
    $("scenario-bar").classList.add("hidden");
    ouvrirQrIdees();
  });

  /* ================= CHANGEMENT DE LANGUE ================= */
  function appliquerLangue(nouvelle) {
    langue = nouvelle;
    document.documentElement.lang = langue;
    document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = txt(n.dataset.t); });
    document.querySelectorAll("[data-t-label]").forEach((n) => n.setAttribute("aria-label", txt(n.dataset.tLabel)));
    document.querySelectorAll("[data-langue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langue === langue)));
    $("chat-input").placeholder = txt("saisie");
    $("bande-titre").textContent = TEXTES[langue].bande[bandeTitre];
    const surLesEnvies = !$("view-envies").classList.contains("hidden");
    afficherBoutonVoix();
    afficherEnvies();
    afficherProduits();
    if (surLesEnvies && etat.produits.length) $("btn-envies").click();
    afficherPanier();
    afficherTest();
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
    session.abort();
    session = new AbortController();
    annulerReaction();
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
    appliquerLangue("fr");
    ouvrirOnglet("conseils");
    accueillirBande();
    parler(txt("accueil"));
  }
  $("btn-next-client").addEventListener("click", clientSuivant);

  let minuterieInactivite, compteur;
  const aDesTraces = () => etat.historique.length || etat.panier.size || etat.idees.length || etat.test || etat.fiches.size || langue !== "fr" || $("chat-input").value;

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
  appliquerLangue("fr");
  accueillirBande();
  parler(txt("accueil"));
  surveillerInactivite();
})();
