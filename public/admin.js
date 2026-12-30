/* Cockpit : session, onglets et catalogue. Les autres onglets (admin-*.js) s'inscrivent dans ADMIN.vues. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const API = "/api/admin-products";
  const JETON = "personal_shopper_admin";
  const LOT = 50;

  const CHAMPS = [
    ["sku_base", "SKU", { required: true }], ["marque", "Marque", { required: true }],
    ["modele", "Modèle", { required: true, wide: true }], ["categorie", "Rayon (plusieurs : A | B)"],
    ["prix_conseille_eur", "Prix TTC en euros", { required: true, type: "text", inputMode: "decimal" }],
    ["stock", "Stock", { type: "number", min: 0, step: 1 }], ["sens_associe", "Sens associé"],
    ["mode_stimulation", "Mode de stimulation"], ["profil_et_age", "Profil et âge"],
    ["niveau_experience", "Niveau d'expérience"], ["compatibilite_soin", "Compatibilité et soin", { wide: true }],
    ["description_courte", "Description courte", { wide: true, zone: true }], ["url_image", "URL de la photo", { wide: true, type: "url" }]
  ];
  const FORMATS = {
    products: {
      colonnes: CHAMPS.map(([c]) => c),
      obligatoires: ["sku_base", "marque", "modele", "prix_conseille_eur"],
      alias: { sku: "sku_base", prix: "prix_conseille_eur", prix_ttc: "prix_conseille_eur", prix_conseille: "prix_conseille_eur", description: "description_courte", image: "url_image", photo: "url_image", rayon: "categorie" },
      aide: "12 colonnes attendues : sku_base, marque, modele, categorie, sens_associe, mode_stimulation, profil_et_age, niveau_experience, compatibilite_soin, prix_conseille_eur, description_courte, url_image. Un SKU déjà présent est mis à jour : son stock est conservé et ses rayons sont cumulés. Un nouvel article démarre avec un stock de 1, sauf si le fichier contient une colonne stock."
    },
    guides_experts: {
      colonnes: ["titre", "theme", "contenu"], obligatoires: ["titre", "contenu"], alias: { texte: "contenu" },
      aide: "Colonnes attendues : titre, theme, contenu. Un guide déjà présent à l'identique est ignoré."
    },
    inspirations: {
      colonnes: ["mode", "niveau", "texte"], obligatoires: ["mode", "niveau", "texte"], alias: { inspiration: "texte", idee: "texte" },
      aide: "Colonnes attendues : mode (Solo, Duo ou Solo/Duo), niveau (1 à 5), texte. Une idée déjà présente à l'identique est ignorée."
    }
  };

  let jeton = sessionStorage.getItem(JETON);
  let page = 1, pages = 1, articleOuvert = null, lignesImport = [], importEnCours = false;

  const el = (balise, classe, texte) => {
    const n = document.createElement(balise);
    if (classe) n.className = classe;
    if (texte !== undefined) n.textContent = texte;
    return n;
  };
  const euros = (n) => Number(n).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  let minuterie;
  function toast(message, erreur = false) {
    $("toast").textContent = message;
    $("toast").className = `show${erreur ? " bad" : ""}`;
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { $("toast").className = ""; }, 3500);
  }
  function erreurDans(id, message) {
    $(id).textContent = message || "";
    $(id).classList.toggle("hidden", !message);
  }

  async function appeler(chemin, methode = "GET", corps) {
    let res;
    try {
      res = await fetch(chemin, {
        method: methode,
        headers: { "Content-Type": "application/json", ...(jeton && { Authorization: `Bearer ${jeton}` }) },
        body: corps && JSON.stringify(corps)
      });
    } catch {
      throw new Error("Connexion impossible. Vérifiez le réseau.");
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && jeton) deconnecter();
    if (!res.ok) {
      throw Object.assign(new Error(data.error || `Erreur ${res.status}`), { status: res.status });
    }
    return data;
  }
  const api = (methode, params = "", corps) => appeler(API + params, methode, corps);

  const ADMIN = window.ADMIN = { $, el, euros, toast, erreurDans, appeler, vues: {}, ouvrirOnglet, compter, ouvrirImport, voirAuCatalogue };

  /* ================= SESSION ================= */
  function afficherApp(connecte) {
    $("login").classList.toggle("hidden", connecte);
    $("app").classList.toggle("hidden", !connecte);
  }
  function deconnecter() {
    jeton = null;
    sessionStorage.removeItem(JETON);
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    $("rows").replaceChildren();
    afficherApp(false);
    $("password").focus();
  }
  $("logout").addEventListener("click", deconnecter);
  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    erreurDans("login-error");
    try {
      jeton = (await api("POST", "", { action: "login", password: $("password").value })).token;
      sessionStorage.setItem(JETON, jeton);
      $("password").value = "";
      entrer();
    } catch (err) {
      erreurDans("login-error", err.message);
    }
  });

  /* ================= ONGLETS ================= */
  const ONGLETS = ["pilotage", "identite", "catalogue", "guides", "inspirations"];
  let onglet = null;
  function ouvrirOnglet(nom) {
    onglet = ONGLETS.includes(nom) ? nom : ONGLETS[0];
    for (const o of ONGLETS) {
      const actif = o === onglet;
      $(`vue-${o}`).classList.toggle("hidden", !actif);
      $(`onglet-${o}`).setAttribute("aria-selected", String(actif));
      $(`onglet-${o}`).tabIndex = actif ? 0 : -1;
    }
    $(`onglet-${onglet}`).scrollIntoView({ block: "nearest", inline: "nearest" });
    history.replaceState(null, "", `#${onglet}`);
    ADMIN.vues[onglet].ouvrir();
  }
  ONGLETS.forEach((nom, i) => {
    $(`onglet-${nom}`).addEventListener("click", () => ouvrirOnglet(nom));
    $(`onglet-${nom}`).addEventListener("keydown", (e) => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!pas) return;
      const voisin = ONGLETS[(i + pas + ONGLETS.length) % ONGLETS.length];
      ouvrirOnglet(voisin);
      $(`onglet-${voisin}`).focus();
    });
  });
  function entrer() {
    afficherApp(true);
    compter();
    if (onglet !== "identite") ADMIN.vues.identite.annoncer();
    ouvrirOnglet(onglet || location.hash.slice(1));
  }
  function voirAuCatalogue(terme, rupture) {
    $("search").value = terme;
    $("only-out").checked = rupture;
    page = 1;
    ouvrirOnglet("catalogue");
  }

  /* ================= LISTE ================= */
  let requete = 0;
  async function charger() {
    const numero = ++requete;
    const params = new URLSearchParams({ q: $("search").value, page });
    if ($("only-out").checked) params.set("rupture", "1");
    try {
      const data = await api("GET", `?${params}`);
      if (numero !== requete) return; /* une recherche plus récente est partie */
      pages = data.pages;
      if (page > pages) { page = pages; return charger(); }
      $("rows").replaceChildren(...data.products.map(ligneArticle));
      const vide = !data.products.length;
      $("empty").classList.toggle("hidden", !vide);
      $("empty").textContent = $("search").value || $("only-out").checked
        ? "Aucun article ne correspond à cette recherche."
        : "Le catalogue est vide. Importez vos fichiers CSV pour commencer.";
      $("page-info").textContent = `${data.total} article${data.total > 1 ? "s" : ""}, page ${page} sur ${pages}`;
      $("prev").disabled = page <= 1;
      $("next").disabled = page >= pages;
    } catch (err) {
      if (numero === requete) toast(err.message, true);
    }
  }
  async function compter() {
    try {
      const { stats } = await api("GET", "?stats");
      document.querySelectorAll("[data-compte]").forEach((s) => { s.textContent = `(${stats[s.dataset.compte].toLocaleString("fr-FR")})`; });
    } catch { /* la liste affiche déjà l'erreur */ }
  }
  ADMIN.vues.catalogue = { ouvrir: charger };
  const rafraichir = () => Promise.all([ADMIN.vues[onglet].ouvrir(), compter()]);

  function ligneArticle(p) {
    const tr = el("tr");
    const cellule = (contenu, classe) => { const td = el("td", classe); if (contenu) td.append(contenu); return td; };
    let vignette = null;
    if (p.url_image) {
      vignette = el("img", "thumb");
      vignette.alt = "";
      vignette.loading = "lazy";
      vignette.referrerPolicy = "no-referrer";
      vignette.addEventListener("error", () => { vignette.style.visibility = "hidden"; });
      vignette.src = p.url_image;
    }
    const nom = el("button", "", p.modele);
    nom.addEventListener("click", () => ouvrirArticle(p));
    const tdNom = cellule(nom, "name");
    tdNom.append(el("small", "", p.marque));
    const modifier = el("button", "btn", "Modifier");
    modifier.addEventListener("click", () => ouvrirArticle(p));
    tr.append(cellule(vignette), tdNom, el("td", "sku", p.sku_base), el("td", "", p.categorie || ""),
      el("td", "num", euros(p.prix_conseille_eur)), cellule(editeurStock(p)), cellule(modifier));
    return tr;
  }

  function editeurStock(p) {
    const bloc = el("div", "stock");
    const champ = el("input");
    Object.assign(champ, { type: "number", min: 0, step: 1, value: p.stock });
    champ.setAttribute("aria-label", `Stock de ${p.modele}`);
    const marquer = () => bloc.classList.toggle("empty-stock", p.stock <= 0);
    marquer();
    let attente;
    async function enregistrer() {
      clearTimeout(attente);
      const stock = Number(champ.value);
      if (champ.value === "" || !Number.isInteger(stock) || stock < 0) { champ.value = p.stock; return toast("Le stock est un nombre entier positif.", true); }
      if (stock === p.stock) return;
      const ancien = p.stock;
      p.stock = stock;
      try {
        await api("PATCH", `?id=${p.id}`, { stock });
        marquer();
        bloc.classList.add("saved");
        setTimeout(() => bloc.classList.remove("saved"), 900);
      } catch (err) {
        p.stock = ancien;
        champ.value = ancien;
        toast(`Stock non enregistré : ${err.message}`, true);
      }
    }
    const pas = (delta, texte, label) => {
      const b = el("button", "btn", texte);
      b.type = "button";
      b.setAttribute("aria-label", `${label} : ${p.modele}`);
      b.addEventListener("click", () => {
        champ.value = Math.max(0, (Number(champ.value) || 0) + delta);
        clearTimeout(attente);
        attente = setTimeout(enregistrer, 350); /* plusieurs appuis rapides = un seul enregistrement */
      });
      return b;
    };
    champ.addEventListener("change", enregistrer);
    bloc.append(pas(-1, "−", "Retirer 1"), champ, pas(1, "+", "Ajouter 1"));
    return bloc;
  }

  let attenteRecherche;
  $("search").addEventListener("input", () => {
    clearTimeout(attenteRecherche);
    attenteRecherche = setTimeout(() => { page = 1; charger(); }, 250);
  });
  $("only-out").addEventListener("change", () => { page = 1; charger(); });
  $("prev").addEventListener("click", () => { page--; charger(); });
  $("next").addEventListener("click", () => { page++; charger(); });

  /* ================= FICHE ARTICLE ================= */
  $("edit-fields").append(...CHAMPS.map(([nom, libelle, { wide, zone, ...attributs } = {}]) => {
    const label = el("label", wide ? "wide" : "", libelle);
    const champ = el(zone ? "textarea" : "input");
    Object.assign(champ, { name: nom, ...attributs });
    if (zone) champ.rows = 4;
    label.append(champ);
    return label;
  }));

  function ouvrirArticle(p) {
    articleOuvert = p;
    $("edit-title").textContent = p ? `Modifier ${p.sku_base}` : "Ajouter un article";
    for (const [nom] of CHAMPS) $("edit-form").elements[nom].value = p ? p[nom] ?? "" : nom === "stock" ? 1 : "";
    $("edit-delete").classList.toggle("hidden", !p);
    erreurDans("edit-error");
    $("edit-dialog").showModal();
  }
  $("open-create").addEventListener("click", () => ouvrirArticle(null));

  $("edit-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const product = Object.fromEntries(CHAMPS.map(([nom]) => [nom, e.target.elements[nom].value]));
    $("edit-save").disabled = true;
    erreurDans("edit-error");
    try {
      if (articleOuvert) await api("PATCH", `?id=${articleOuvert.id}`, { product });
      else await api("POST", "", { action: "create", product });
      $("edit-dialog").close();
      toast("Article enregistré.");
      rafraichir();
    } catch (err) {
      erreurDans("edit-error", `Enregistrement impossible : ${err.message}`);
    } finally {
      $("edit-save").disabled = false;
    }
  });
  $("edit-delete").addEventListener("click", async () => {
    if (!confirm(`Supprimer définitivement ${articleOuvert.marque} ${articleOuvert.modele} (${articleOuvert.sku_base}) ?`)) return;
    try {
      await api("DELETE", `?id=${articleOuvert.id}`);
      $("edit-dialog").close();
      toast("Article supprimé.");
      rafraichir();
    } catch (err) {
      erreurDans("edit-error", `Suppression impossible : ${err.message}`);
    }
  });
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  /* ================= IMPORT CSV PAR LOTS DE 50 ================= */
  const journal = (texte) => $("import-log").append(el("li", "", texte));

  async function preparerImport() {
    const format = FORMATS[$("import-type").value];
    $("import-help").textContent = format.aide;
    $("import-log").replaceChildren();
    $("import-progress").classList.add("hidden");
    lignesImport = [];
    const fichiers = [...$("import-files").files];
    for (const fichier of fichiers) {
      try {
        const texte = new TextDecoder("utf-8", { fatal: true }).decode(await fichier.arrayBuffer());
        const { rows, erreurs, ignorees } = CSV.csvVersObjets(texte, format);
        lignesImport.push(...rows.map((row) => ({ fichier: fichier.name, row })));
        if (ignorees.length) journal(`${fichier.name} : colonnes ignorées (${ignorees.join(", ")})`);
        erreurs.forEach((e) => journal(`${fichier.name}, ligne ${e.ligne} écartée : ${e.message}`));
      } catch (err) {
        journal(`${fichier.name} non lu : ${err instanceof TypeError ? "le fichier n'est pas encodé en UTF-8" : err.message}`);
      }
    }
    $("import-status").textContent = fichiers.length ? `${lignesImport.length} ligne(s) prête(s) à importer.` : "";
    $("import-start").disabled = !lignesImport.length;
  }

  async function lancerImport() {
    const type = $("import-type").value;
    const total = lignesImport.length;
    const bilan = { crees: 0, misAJour: 0, ignores: 0, erreurs: 0 };
    importEnCours = true;
    for (const id of ["import-start", "import-type", "import-files", "import-close"]) $(id).disabled = true;
    $("import-progress").classList.remove("hidden");
    let faits = 0, interrompu = null;
    while (faits < total) {
      const lot = lignesImport.slice(faits, faits + LOT);
      $("import-status").textContent = `Import en cours : ${faits} sur ${total} lignes…`;
      let resultat;
      for (let essai = 1; ; essai++) {
        try {
          /* Le numéro envoyé est la position dans le lot, pour retrouver le bon fichier en cas d'erreur */
          resultat = await api("POST", "", { action: "import", type, rows: lot.map(({ row }, i) => ({ ...row, ligne: i })) });
          break;
        } catch (err) {
          const definitif = err.status && err.status < 500 && err.status !== 429;
          if (definitif || essai === 3) { interrompu = err; break; }
          await new Promise((r) => setTimeout(r, err.status === 429 ? 20000 : 2000 * essai));
        }
      }
      if (interrompu) break;
      bilan.crees += resultat.crees;
      bilan.misAJour += resultat.misAJour;
      bilan.ignores += resultat.ignores || 0;
      bilan.erreurs += resultat.erreurs.length;
      resultat.erreurs.forEach((e) => journal(`${lot[e.ligne].fichier}, ligne ${lot[e.ligne].row.ligne} écartée : ${e.message}`));
      faits += lot.length;
      $("import-progress").value = faits / total;
    }
    importEnCours = false;
    for (const id of ["import-type", "import-files", "import-close"]) $(id).disabled = false;
    const details = `${bilan.crees} ajout(s), ${bilan.misAJour} mise(s) à jour${bilan.ignores ? `, ${bilan.ignores} déjà présent(s)` : ""}${bilan.erreurs ? `, ${bilan.erreurs} ligne(s) écartée(s)` : ""}`;
    if (interrompu) {
      $("import-status").textContent = `Import interrompu après ${faits} lignes sur ${total} : ${interrompu.message} (${details}). Relancez pour reprendre à partir de là.`;
      lignesImport = lignesImport.slice(faits);
      $("import-start").disabled = false;
    } else {
      $("import-status").textContent = `Import terminé : ${details}.`;
      lignesImport = [];
    }
    if (jeton) rafraichir();
  }

  function ouvrirImport(type) {
    $("import-type").value = type;
    $("import-files").value = "";
    preparerImport();
    $("import-dialog").showModal();
  }
  $("open-import").addEventListener("click", () => ouvrirImport("products"));
  $("import-type").addEventListener("change", preparerImport);
  $("import-files").addEventListener("change", preparerImport);
  $("import-start").addEventListener("click", lancerImport);
  $("import-dialog").addEventListener("cancel", (e) => { if (importEnCours) e.preventDefault(); });
  window.addEventListener("beforeunload", (e) => { if (importEnCours) e.preventDefault(); });

  document.querySelectorAll("[data-a2i-qr]").forEach((c) => QR.signer(c));
  document.addEventListener("DOMContentLoaded", () => { if (jeton) entrer(); });
})();
