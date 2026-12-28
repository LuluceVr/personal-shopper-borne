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

  const ENVIES = [
    { titre: "Faire le Test Express", detail: "En solo ou en duo, cinq niveaux", onglet: "test" },
    { titre: "Composer un panier", detail: "Selon mon budget et mes envies", message: "Je veux composer un panier selon mon budget et mes envies." },
    { titre: "Première découverte en douceur", detail: "Un article simple et rassurant", message: "Je cherche un article doux et rassurant pour une première découverte en solo." },
    { titre: "Massage et ambiance", detail: "Huiles, bougies et parfums", message: "Que conseillez-vous pour une soirée massage et ambiance sensorielle à deux ?" },
    { titre: "Pimenter notre couple", detail: "Relancer le désir, casser la routine", message: "Nous sommes ensemble depuis longtemps, comment relancer le désir et sortir de la routine ?" },
    { titre: "Découvrir la gamme Womanizer", detail: "Plaisir sans contact", message: "Montrez-moi toute la gamme Womanizer." },
    { titre: "Bien choisir un poppers", detail: "Molécules et précautions", message: "Quel poppers choisir selon mes envies ?" },
    { titre: "Un scénario avec mon panier", detail: "Une mise en scène sur mesure", message: "Créez-moi un scénario sur mesure avec les articles de mon panier." }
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

  async function envoyer(message) {
    if (occupe || !message.trim()) return;
    const { signal } = session;
    setOccupe(true);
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
    }
    if (data.products.length) {
      etat.produits = data.products;
      data.products.forEach((p) => etat.proposes.add(p.sku_base));
      afficherProduits();
      ouvrirOnglet("conseils");
    }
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
    const b = el("button", "chip-btn", envie.titre);
    b.append(el("small", "", envie.detail));
    b.addEventListener("click", () => (envie.onglet ? ouvrirOnglet(envie.onglet) : envoyer(envie.message)));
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
  $("btn-autre").addEventListener("click", () => envoyer("Montrez-moi une autre sélection."));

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
    return true;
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
  parler(ACCUEIL);
  surveillerInactivite();
})();
