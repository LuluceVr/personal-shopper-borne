/* Page vitrine A²i : langues, essayages qui défilent, QR code de l'exemple et envoi du formulaire sans quitter la page. */
(() => {
  "use strict";
  /* Ouverte dans la borne : ni marge de téléphone ni en-tête collant, la fenêtre a déjà son bouton « Fermer ». */
  const adresse = new URL(location.href);
  if (adresse.searchParams.has("borne")) document.documentElement.classList.add("borne");
  QR.dessiner(document.getElementById("qr-exemple"), QR.ADRESSE_A2I, { centre: "a2i", cote: 120, marge: 2 });

  /* ================= LANGUE =================
     L'adresse (?lang=en) l'emporte, puis la langue du téléphone. Un drapeau met l'adresse à jour : elle se partage telle quelle. */
  const TEXTES = globalThis.TEXTES_A2I, connue = (l) => Object.hasOwn(TEXTES, l);
  let langue = [adresse.searchParams.get("lang"), ...(navigator.languages || [])].map((l) => (l || "").slice(0, 2).toLowerCase()).find(connue) || "fr";
  const txt = (cle) => TEXTES[langue][cle];
  const essais = [];
  let cleEtat = "";
  function appliquerLangue() {
    document.documentElement.lang = langue;
    document.title = txt("titrePage");
    document.querySelector('meta[name="description"]').content = txt("description");
    document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = txt(n.dataset.t); });
    document.querySelectorAll("[data-t-label]").forEach((n) => n.setAttribute("aria-label", txt(n.dataset.tLabel)));
    document.querySelectorAll("[data-t-alt]").forEach((n) => { n.alt = txt(n.dataset.tAlt); });
    document.querySelectorAll("[data-langue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langue === langue)));
    document.getElementById("langue-demande").value = langue;
    if (cleEtat) document.getElementById("etat").textContent = txt(cleEtat);
    essais.forEach((e) => e.traduire());
  }
  document.getElementById("drapeaux").addEventListener("click", (e) => {
    const choix = e.target.closest("[data-langue]")?.dataset.langue;
    if (!choix || choix === langue) return;
    langue = choix;
    adresse.searchParams.set("lang", langue);
    adresse.hash = location.hash;
    history.replaceState(null, "", adresse);
    appliquerLangue();
  });

  /* ================= ESSAYAGES =================
     Même visage, même cadrage : le style suivant se dévoile par un balayage, comme dans un miroir.
     Rien ne tourne hors de l'écran, et seule l'image suivante est chargée d'avance. */
  const RYTHME = 2600;
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const creer = (balise, classe, plus = {}) => Object.assign(document.createElement(balise), { className: classe, ...plus });
  function monterEssai(hote, rang) {
    const metier = hote.dataset.essai, cles = Object.keys(TEXTES.fr.essais[metier]);
    const miroir = hote.querySelector(".miroir");
    let dessous = miroir.querySelector("img");
    let dessus = creer("img", "dessus", { alt: "", width: 800, height: 1001 });
    const legende = creer("figcaption", ""), nom = creer("strong", ""), conseil = creer("span", "");
    legende.append(nom, conseil);
    hote.querySelector("figure").append(legende);
    const bascule = creer("button", "bascule", { type: "button" });
    bascule.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M8 5v14M16 5v14"/><path class="l" d="M8 5l11 7-11 7Z"/></svg>';
    miroir.append(dessus, creer("i", "reflet"), bascule);
    const choix = creer("div", "choix");
    choix.setAttribute("role", "group");
    const vignettes = cles.map((cle, i) => {
      const b = creer("button", "", { type: "button" });
      b.style.backgroundImage = `url("images/metiers/${metier}-vignettes.webp")`;
      b.style.backgroundSize = `${cles.length * 100}% 100%`;
      b.style.backgroundPosition = `${(i / (cles.length - 1)) * 100}% 0`;
      b.addEventListener("click", () => { voulu = false; planifier(); montrer(i); });
      return b;
    });
    choix.append(...vignettes);
    hote.append(choix);

    const source = (i) => `images/metiers/${metier}-${cles[i]}.webp`;
    let courant = 0, demande = 0, visible = false, voulu = !calme.matches, minuterie = 0;

    function traduire() {
      const [titre, detail] = TEXTES[langue].essais[metier][cles[courant]];
      nom.textContent = titre;
      conseil.textContent = detail;
      dessous.alt = titre;
      choix.setAttribute("aria-label", txt("choixStyle"));
      bascule.setAttribute("aria-label", txt(voulu ? "pause" : "lecture"));
      vignettes.forEach((b, i) => {
        const style = TEXTES[langue].essais[metier][cles[i]][0];
        b.setAttribute("aria-label", style);
        b.title = style;
        b.setAttribute("aria-pressed", String(i === courant));
      });
    }
    async function montrer(i) {
      const numero = ++demande;
      if (i === courant) return;
      const image = creer("img", "dessus", { src: source(i), alt: "", width: 800, height: 1001 });
      try { await image.decode(); } catch { return; } /* image indisponible : le style affiché reste en place */
      if (numero !== demande) return;
      dessus.replaceWith(image);
      dessus = image;
      courant = i;
      /* La vignette active reste en vue, sans jamais faire défiler la page. */
      const v = vignettes[i];
      choix.scrollTo({ left: v.offsetLeft - (choix.clientWidth - v.offsetWidth) / 2, behavior: calme.matches ? "auto" : "smooth" });
      if (!calme.matches) {
        miroir.classList.remove("balaye");
        void miroir.offsetWidth; /* relance l'animation */
        miroir.classList.add("balaye");
        traduire();
        await Promise.allSettled(image.getAnimations().map((a) => a.finished));
        if (numero !== demande && dessus !== image) return;
      }
      miroir.classList.remove("balaye");
      image.className = "";
      dessous.replaceWith(image);
      dessous = image;
      dessus = creer("img", "dessus", { alt: "" });
      miroir.insertBefore(dessus, miroir.querySelector(".reflet"));
      traduire();
      if (voulu) new Image().src = source((i + 1) % cles.length);
    }
    function planifier() {
      clearTimeout(minuterie);
      hote.classList.toggle("arret", !voulu);
      bascule.setAttribute("aria-label", txt(voulu ? "pause" : "lecture"));
      if (!voulu || !visible || document.hidden) return;
      minuterie = setTimeout(async () => { await montrer((courant + 1) % cles.length); planifier(); }, RYTHME);
    }
    bascule.addEventListener("click", () => { voulu = !voulu; planifier(); if (voulu) montrer((courant + 1) % cles.length); });
    document.addEventListener("visibilitychange", planifier);
    new IntersectionObserver(([e]) => {
      const vu = e.isIntersecting;
      if (vu === visible) return;
      visible = vu;
      /* Deux miroirs côte à côte se répondent au lieu de changer ensemble. */
      if (vu && rang % 2) { clearTimeout(minuterie); minuterie = setTimeout(planifier, RYTHME / 2); } else planifier();
    }, { threshold: 0.35 }).observe(miroir);
    planifier();
    return { traduire };
  }
  document.querySelectorAll("[data-essai]").forEach((hote, i) => essais.push(monterEssai(hote, i)));
  appliquerLangue();

  /* « Une borne dans mon salon » : le métier est déjà choisi dans le formulaire. */
  document.querySelectorAll("[data-projet]").forEach((lien) => lien.addEventListener("click", () => {
    document.querySelector('[name="projet"]').value = lien.dataset.projet;
  }));

  /* ================= DEMANDE DE DÉMONSTRATION ================= */
  const formulaire = document.getElementById("formulaire"), etat = document.getElementById("etat");
  const bouton = formulaire.querySelector("button");
  const dire = (cle, classe) => { cleEtat = cle; etat.textContent = txt(cle); etat.className = `large etat ${classe}`; };
  formulaire.addEventListener("submit", async (e) => {
    e.preventDefault();
    const donnees = new URLSearchParams(new FormData(formulaire));
    donnees.set("form-name", formulaire.getAttribute("name"));
    bouton.disabled = true;
    dire("envoi", "");
    try {
      const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: donnees.toString() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      formulaire.reset();
      dire("merci", "bien");
    } catch (err) {
      console.error("Demande non envoyée :", err);
      dire("echec", "mal");
    } finally {
      bouton.disabled = false;
    }
  });
})();
