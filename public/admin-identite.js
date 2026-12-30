/* Identité, Établissement & Règles : ce que la borne affiche, comment le conseiller parle et ce qu'il doit suivre. */
(() => {
  "use strict";
  const { $, el, toast, erreurDans, appeler, vues } = window.ADMIN;
  const API = "/api/admin-pilotage", form = $("identite-form"), champs = form.elements;
  const SIMPLES = ["enseigne", "adresse", "telephone", "horaires", "siteWeb", "messageAccueil", "role", "ton", "contexteMetier", "modeleLlm", "voix", "spriteRepos", "spriteParole", "spriteReflexion", "spriteClindoeil"];
  const POSES = [["spriteRepos", "Au repos", "repos"], ["spriteParole", "Quand il parle", "parole"], ["spriteReflexion", "Quand il réfléchit", "reflexion"], ["spriteClindoeil", "Clin d'œil", "clindoeil"]];
  const NOMS_ICONES = { test: "Niveaux", panier: "Panier", plume: "Plume", bougie: "Bougie", piment: "Piment", souffle: "Souffle", flacon: "Flacon", masque: "Masque" };
  let origine, icones = [], enregistre = "", config = null, regles = [], listesChargees = false;
  let univers = null, envies = null; /* null : réglages d'origine */

  const bouton = (texte, action, classe = "btn btn-petit") => { const b = el("button", classe, texte); b.type = "button"; b.addEventListener("click", action); return b; };
  const saisie = (valeur, label, max, attributs = {}) => { const i = Object.assign(el("input"), { value: valeur || "", maxLength: max, placeholder: label, ...attributs }); i.setAttribute("aria-label", label); return i; };

  /* ================= IMAGES DU CONSEILLER ================= */
  const apercus = POSES.map(([nom, titre, pose]) => {
    const label = el("label"), image = el("img"), champ = el("input");
    image.alt = "";
    Object.assign(champ, { name: nom, maxLength: 500, placeholder: "Image d'origine", spellcheck: false });
    const montrer = () => { image.src = champ.value.trim() || champs.spriteRepos.value.trim() || `images/professeur-${pose}.webp`; };
    image.addEventListener("error", () => { image.alt = "Image introuvable à cette adresse"; });
    image.addEventListener("load", () => { image.alt = ""; });
    champ.addEventListener("change", () => apercus.forEach((m) => m()));
    label.append(image, titre, champ);
    $("visages").append(label);
    return montrer;
  });

  /* ================= LISTES : RAYONS, UNIVERS, RACCOURCIS ================= */
  function ligneRayon(r = {}) {
    const l = el("div", "ligne ligne-rayon");
    l.append(saisie(r.nom || r.cle, "Nom du rayon", 60), saisie(r.description, "Ce qu'on y trouve, en quelques mots", 400), bouton("Retirer", () => { l.remove(); suivre(); }));
    return l;
  }
  $("ajouter-rayon").addEventListener("click", () => {
    const l = ligneRayon();
    $("rayons-ia").append(l);
    l.firstChild.focus();
  });
  const lireRayons = () => [...$("rayons-ia").children].map((l) => { const [nom, description] = l.querySelectorAll("input"); return { nom: nom.value.trim(), description: description.value.trim() }; }).filter((r) => r.nom || r.description);

  function dessinerUnivers() {
    const noms = Object.keys(origine.univers).map((cle) => TEXTES.fr.univers[cle]);
    $("univers-aide").textContent = univers ? "Les filtres en haut du Catalogue. Un article y entre si l'un de ses rayons est dans la liste." : `D'origine : ${noms.join(", ")}.`;
    $("univers").replaceChildren(...(univers || []).map((u, i) => {
      const l = el("div", "ligne ligne-univers"), nom = saisie(u.nom, "Nom de l'univers", 40), rayons = el("div", "rayons");
      nom.addEventListener("input", () => { u.nom = nom.value; });
      const ajout = saisie("", "Ajouter un rayon du catalogue", 120);
      ajout.setAttribute("list", "rayons-catalogue");
      const ajouter = () => {
        const r = ajout.value.trim();
        if (!r) return;
        if (!u.rayons.includes(r)) u.rayons.push(r);
        dessinerUnivers();
        suivre();
        $("univers").children[i].querySelector(".rayons input").focus();
      };
      ajout.addEventListener("change", ajouter);
      ajout.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } });
      rayons.append(...u.rayons.map((r) => {
        const p = el("span", "puce", r), x = bouton("✕", () => { u.rayons = u.rayons.filter((v) => v !== r); dessinerUnivers(); suivre(); }, "");
        x.setAttribute("aria-label", `Retirer ${r}`);
        p.append(x);
        return p;
      }), ajout);
      l.append(nom, bouton("Retirer", () => { univers.splice(i, 1); dessinerUnivers(); suivre(); }), rayons);
      return l;
    }));
    $("univers-actions").replaceChildren(...(univers ? [
      ...(univers.length < 8 ? [bouton("Ajouter un univers", () => { univers.push({ nom: "", rayons: [] }); dessinerUnivers(); $("univers").lastChild.querySelector("input").focus(); })] : []),
      bouton("Revenir aux univers d'origine", () => { univers = null; dessinerUnivers(); suivre(); })
    ] : [bouton("Personnaliser les univers", () => {
      univers = Object.entries(origine.univers).map(([cle, rayons]) => ({ cle, nom: TEXTES.fr.univers[cle], rayons: [...rayons] }));
      dessinerUnivers();
      suivre();
    })]));
  }

  const ACTIONS = { "@test": "Ouvre le Test Solo/Duo", "@composer": "Ouvre « Composer un panier »" };
  function dessinerEnvies() {
    $("envies-aide").textContent = envies ? "Huit au maximum. La demande est envoyée au conseiller comme si le client l'avait dite." : `D'origine : ${icones.map((i) => TEXTES.fr.envies[i][0]).join(", ")}.`;
    $("envies").replaceChildren(...(envies || []).map((e, i) => {
      const l = el("div", "ligne ligne-envie"), icone = el("select");
      icone.setAttribute("aria-label", "Icône");
      icone.append(...icones.map((nom) => new Option(NOMS_ICONES[nom] || nom, nom, false, nom === e.icone)));
      icone.addEventListener("change", () => { e.icone = icone.value; });
      const lier = (champ, cle) => { champ.addEventListener("input", () => { e[cle] = champ.value; }); return champ; };
      const message = ACTIONS[e.message] ? saisie(ACTIONS[e.message], "Action", 300, { disabled: true }) : lier(saisie(e.message, "Demande envoyée au conseiller", 300), "message");
      l.append(icone, lier(saisie(e.titre, "Titre", 60), "titre"), lier(saisie(e.detail, "Détail", 80), "detail"), message, bouton("Retirer", () => { envies.splice(i, 1); dessinerEnvies(); suivre(); }));
      return l;
    }));
    const ajouter = (e) => { envies.push(e); dessinerEnvies(); suivre(); $("envies").lastChild.querySelectorAll("input")[0].focus(); };
    const manque = (m) => !envies.some((e) => e.message === m);
    $("envies-actions").replaceChildren(...(envies ? [
      ...(envies.length < 8 ? [
        bouton("Ajouter un raccourci", () => ajouter({ icone: "plume", titre: "", detail: "", message: "" })),
        ...(manque("@test") ? [bouton("Remettre le Test Solo/Duo", () => ajouter(depuisOrigine("test")))] : []),
        ...(manque("@composer") ? [bouton("Remettre « Composer un panier »", () => ajouter(depuisOrigine("panier")))] : [])
      ] : []),
      bouton("Revenir aux raccourcis d'origine", () => { envies = null; dessinerEnvies(); suivre(); })
    ] : [bouton("Personnaliser les raccourcis", () => { envies = icones.map(depuisOrigine); dessinerEnvies(); suivre(); })]));
  }
  const depuisOrigine = (icone) => {
    const [titre, detail, message] = TEXTES.fr.envies[icone];
    return { icone, titre, detail, message: { test: "@test", panier: "@composer" }[icone] || message };
  };

  /* ================= FORMULAIRE ================= */
  const lire = () => ({
    ...Object.fromEntries(SIMPLES.map((n) => [n, champs[n].value.trim()])),
    rayonsIa: champs.metier.value === "autre" ? lireRayons() : null,
    univers: univers?.map((u) => ({ ...u, nom: u.nom.trim() })) || null, envies: envies?.map((e) => ({ ...e })) || null
  });
  const modifie = () => !!config && JSON.stringify(lire()) !== enregistre;
  const suivre = () => $("barre").classList.toggle("hidden", !modifie());
  const montrerRayons = () => {
    const autre = champs.metier.value === "autre";
    $("bloc-rayons").classList.toggle("hidden", !autre);
    if (autre && !$("rayons-ia").children.length) $("rayons-ia").append(ligneRayon());
  };
  form.addEventListener("input", suivre);
  form.addEventListener("change", () => { montrerRayons(); suivre(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); enregistrer(); });
  window.addEventListener("beforeunload", (e) => { if (modifie()) e.preventDefault(); });

  function remplir(c) {
    config = c;
    for (const n of SIMPLES) champs[n].value = c[n] || "";
    champs.metier.value = c.rayonsIa?.length ? "autre" : "origine";
    $("rayons-ia").replaceChildren(...(c.rayonsIa || []).map(ligneRayon));
    univers = c.univers ? structuredClone(c.univers) : null;
    envies = c.envies ? structuredClone(c.envies) : null;
    montrerRayons();
    dessinerUnivers();
    dessinerEnvies();
    apercus.forEach((montrer) => montrer());
    $("titre-boutique").textContent = c.enseigne || "Personal Shopper";
    enregistre = JSON.stringify(lire());
    suivre();
  }

  async function enregistrer() {
    const envoi = lire();
    if (champs.metier.value === "autre" && !envoi.rayonsIa.some((r) => r.nom && r.description)) {
      $("bloc-rayons").scrollIntoView({ block: "center" });
      return toast("Décrivez au moins un rayon : le conseiller en a besoin pour comprendre les demandes.", true);
    }
    const incomplet = (envoi.univers || []).find((u) => !u.nom || !u.rayons.length);
    if (incomplet) return toast(incomplet.nom ? `L'univers « ${incomplet.nom} » n'a aucun rayon.` : "Un univers n'a pas de nom.", true);
    if ((envoi.envies || []).some((e) => !e.titre.trim() || !e.message.trim())) return toast("Un raccourci n'a pas de titre ou de demande.", true);
    $("identite-enregistrer").disabled = true;
    $("identite-enregistrer").textContent = "Enregistrement…";
    try {
      const { config: c, traduit } = await appeler(API, "POST", { action: "identite", config: envoi });
      remplir(c);
      toast(traduit ? "Enregistré. La borne l'affichera au prochain client." : "Enregistré, mais la traduction a échoué : l'anglais et l'espagnol afficheront le texte français.", !traduit);
    } catch (err) {
      toast(`Non enregistré : ${err.message}`, true);
    } finally {
      $("identite-enregistrer").disabled = false;
      $("identite-enregistrer").textContent = "Enregistrer";
    }
  }
  $("identite-enregistrer").addEventListener("click", enregistrer);
  $("identite-annuler").addEventListener("click", () => remplir(config));

  let lecture = null;
  $("ecouter").addEventListener("click", async () => {
    lecture?.pause();
    $("ecouter").disabled = true;
    try {
      const { audioBase64 } = await appeler(API, "POST", { action: "voix", voix: champs.voix.value || origine.voix });
      lecture = new Audio(`data:audio/mpeg;base64,${audioBase64}`);
      await lecture.play();
    } catch (err) {
      toast(`Voix non lue : ${err.message}`, true);
    } finally {
      $("ecouter").disabled = false;
    }
  });

  /* Modèles et rayons : des aides à la saisie, chargées à part pour ne pas retarder la page. */
  async function chargerListes() {
    if (listesChargees) return;
    listesChargees = true;
    const [modeles, rayons] = await Promise.allSettled([appeler(`${API}?vue=modeles`), appeler(`${API}?vue=rayons`)]);
    if (modeles.status === "fulfilled") {
      const prix = new Map(modeles.value.modeles.map((m) => [m.id, m.prix]));
      $("modeles").replaceChildren(...modeles.value.modeles.map((m) => new Option(m.nom, m.id)));
      const dire = () => {
        const p = prix.get(champs.modeleLlm.value.trim() || origine.modeleLlm);
        $("modele-prix").textContent = p === undefined ? "Modèle absent de la liste d'OpenRouter." : `Environ ${p.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $ par million de mots-jetons écrits. Un modèle plus lent se ressent au comptoir.`;
      };
      champs.modeleLlm.addEventListener("input", dire);
      dire();
    }
    if (rayons.status === "fulfilled") $("rayons-catalogue").replaceChildren(...rayons.value.rayons.map((r) => new Option(`${r.nombre} articles`, r.rayon)));
    if (modeles.status === "rejected" || rayons.status === "rejected") listesChargees = false;
  }

  /* ================= RÈGLES ================= */
  const jourLong = (j) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  const ETATS = { active: ["bien", "✓ Active"], programmee: ["", "Programmée"], en_attente: ["attention", "! À valider"], terminee: ["", "Terminée"] };

  async function changer(r, modifs, message) {
    try {
      const { regle } = await appeler(`${API}?id=${r.id}`, "PATCH", { regle: { ...r, ...modifs } });
      regles = regles.map((x) => (x.id === regle.id ? regle : x));
      dessinerRegles();
      toast(message(regle));
    } catch (err) {
      toast(`Règle non modifiée : ${err.message}`, true);
    }
  }
  const direEtat = (r) => (r.etat === "programmee" ? `Règle validée. Elle commencera le ${jourLong(r.dateDebut)}.` : r.etat === "terminee" ? "Règle enregistrée, mais sa date de fin est passée." : r.etat === "active" ? "Règle validée : le conseiller la suit dès maintenant." : "Règle mise en attente.");
  async function supprimer(r) {
    if (!confirm(`Supprimer la règle « ${r.titre} » ?`)) return;
    try {
      await appeler(`${API}?id=${r.id}`, "DELETE");
      regles = regles.filter((x) => x.id !== r.id);
      dessinerRegles();
      toast("Règle supprimée.");
    } catch (err) {
      toast(`Règle non supprimée : ${err.message}`, true);
    }
  }
  function carteRegle(r) {
    const carte = el("article", `regle ${r.etat}`), tete = el("div", "regle-tete"), suite = el("div", "suite");
    const [classe, nom] = ETATS[r.etat];
    tete.append(el("strong", "", r.titre));
    if (r.type === "ephemere") tete.append(el("span", "aide", `Du ${jourLong(r.dateDebut)} au ${jourLong(r.dateFin)}`));
    if (r.origine === "ia") tete.append(el("span", "puce", "Proposée par l'IA"));
    tete.append(el("span", `puce ${classe}`, nom));
    if (r.etat === "en_attente") suite.append(bouton("Valider", () => changer(r, { statut: "actif" }, direEtat), "btn btn-petit btn-primary"));
    if (["active", "programmee"].includes(r.etat)) suite.append(bouton("Suspendre", () => changer(r, { statut: "en_attente_validation" }, () => "Règle suspendue : le conseiller ne la suit plus.")));
    suite.append(bouton(r.etat === "terminee" ? "Reprogrammer" : "Modifier", () => ouvrirRegle(r)), bouton("Supprimer", () => supprimer(r), "btn btn-petit btn-danger"));
    carte.append(tete, el("p", "", r.contenu), suite);
    return carte;
  }
  function dessinerRegles() {
    const groupes = [
      ["À valider", regles.filter((r) => r.etat === "en_attente")],
      ["Éphémères", regles.filter((r) => r.type === "ephemere" && ["active", "programmee"].includes(r.etat)).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))],
      ["Permanentes", regles.filter((r) => r.type === "permanente" && r.etat === "active")],
      ["Terminées", regles.filter((r) => r.etat === "terminee")]
    ].filter(([, liste]) => liste.length);
    $("liste-regles").replaceChildren(...groupes.flatMap(([titre, liste]) => {
      const bloc = el("div", "regles");
      bloc.append(...liste.map(carteRegle));
      return [el("h3", "", titre), bloc];
    }), ...(groupes.length ? [] : [el("p", "vide", "Aucune règle. Le conseiller suit uniquement ses consignes de sécurité.")]));
    const attente = regles.filter((r) => r.etat === "en_attente").length;
    $("a-valider").textContent = attente;
    $("a-valider").title = `${attente} règle(s) à valider`;
    $("a-valider").classList.toggle("hidden", !attente);
  }

  const saisieRegle = $("regle-form");
  let regleOuverte = null;
  const montrerDates = () => {
    const ephemere = saisieRegle.elements.type.value === "ephemere";
    saisieRegle.querySelectorAll("[data-dates]").forEach((l) => { l.classList.toggle("hidden", !ephemere); l.querySelector("input").required = ephemere; });
  };
  function ouvrirRegle(r) {
    regleOuverte = r;
    $("regle-titre").textContent = r ? "Modifier la règle" : "Ajouter une règle";
    saisieRegle.elements.type.value = r?.type || "permanente";
    for (const n of ["titre", "contenu", "dateDebut", "dateFin"]) saisieRegle.elements[n].value = r?.[n] || "";
    montrerDates();
    erreurDans("regle-erreur");
    $("regle-dialog").showModal();
  }
  saisieRegle.addEventListener("change", montrerDates);
  $("regle-ajouter").addEventListener("click", () => ouvrirRegle(null));
  saisieRegle.addEventListener("submit", async (e) => {
    e.preventDefault();
    const regle = { ...Object.fromEntries(["type", "titre", "contenu", "dateDebut", "dateFin"].map((n) => [n, saisieRegle.elements[n].value])), statut: e.submitter?.value || "en_attente_validation" };
    const boutons = saisieRegle.querySelectorAll(".actions button");
    boutons.forEach((b) => { b.disabled = true; });
    try {
      const { regle: r } = regleOuverte ? await appeler(`${API}?id=${regleOuverte.id}`, "PATCH", { regle }) : await appeler(API, "POST", { action: "regle", regle });
      regles = [...regles.filter((x) => x.id !== r.id), r].sort((a, b) => a.id - b.id);
      dessinerRegles();
      $("regle-dialog").close();
      toast(direEtat(r));
    } catch (err) {
      erreurDans("regle-erreur", err.message);
    } finally {
      boutons.forEach((b) => { b.disabled = false; });
    }
  });

  $("idees").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("idees-lancer").disabled = true;
    $("idees-lancer").textContent = "L'IA réfléchit…";
    try {
      const { regles: idees } = await appeler(API, "POST", { action: "suggerer", demande: $("idees-demande").value });
      regles.push(...idees);
      $("idees-demande").value = "";
      dessinerRegles();
      toast(`${idees.length} idée(s) à relire. Aucune n'est appliquée sans votre validation.`);
    } catch (err) {
      toast(err.message, true);
    } finally {
      $("idees-lancer").disabled = false;
      $("idees-lancer").textContent = "Demander 3 idées à l'IA";
    }
  });

  /* ================= OUVERTURE ================= */
  async function charger() {
    const d = await appeler(`${API}?vue=identite`);
    ({ origine, icones, regles } = d);
    dessinerRegles();
    if (config && modifie()) return; /* une saisie en cours n'est jamais écrasée */
    champs.voix.replaceChildren(new Option(`Voix d'origine (${origine.voix})`, ""), ...d.voix.map((v) => new Option(v, v)));
    champs.role.placeholder = origine.role;
    champs.ton.placeholder = origine.ton;
    champs.modeleLlm.placeholder = origine.modeleLlm;
    champs.messageAccueil.placeholder = TEXTES.fr.accueil.replaceAll("**", "");
    remplir(d.config);
  }
  document.querySelectorAll(".sommaire a").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault(); /* l'adresse garde le nom de l'onglet */
    document.querySelector(a.getAttribute("href")).scrollIntoView();
  }));
  vues.identite = {
    async ouvrir() {
      try {
        await charger();
        $("identite-etat").classList.add("hidden");
        $("reglages").classList.remove("hidden");
        chargerListes();
      } catch (err) {
        $("identite-etat").classList.remove("hidden");
        $("identite-etat").textContent = `Réglages non chargés : ${err.message}`;
      }
    },
    annoncer: () => charger().catch(() => {}) /* nom de la boutique et règles à valider, visibles dès l'entrée */
  };
})();
