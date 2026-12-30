/* Pilotage & Statistiques : des totaux anonymes par jour, comparés à la période précédente. */
(() => {
  "use strict";
  const { $, el, euros, toast, appeler, vues, voirAuCatalogue } = window.ADMIN;
  const AMBIANCES = TEXTES.fr.ambiances, PROFILS = TEXTES.fr.profils;
  const nomDe = (table, cle) => { const v = table?.[cle]; return (Array.isArray(v) ? v[0] : v) || cle; };
  const entier = (n) => Number(n).toLocaleString("fr-FR");
  const accord = (n, un, plusieurs = `${un}s`) => `${entier(n)} ${n > 1 ? plusieurs : un}`;
  const dateCourte = (j) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(/^1 /, "1er ");
  const dateLongue = (j) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  let jours = 30, demande = 0;

  const bloc = (titre, aide, ...contenu) => {
    const b = el("section", "bloc");
    b.append(el("h3", "", titre), ...(aide ? [el("p", "aide", aide)] : []), ...contenu);
    return b;
  };
  const large = (b) => { b.classList.add("large"); return b; };
  const cellule = (contenu, classe) => { const td = el("td", classe); td.append(contenu); return td; };
  function tableau(entetes, lignes) {
    const cadre = el("div", "table-wrap"), t = el("table"), tete = el("tr"), corps = el("tbody");
    tete.append(...entetes.map(([texte, classe]) => el("th", classe, texte)));
    corps.append(...lignes);
    t.append(el("thead"), corps);
    t.tHead.append(tete);
    cadre.append(t);
    return cadre;
  }

  /* ================= CHIFFRES CLÉS ================= */
  function chiffre(titre, valeur, note) {
    const c = el("div", "chiffre");
    c.append(el("span", "", titre), el("b", "", valeur), el("small", "", note));
    return c;
  }
  function ecart(maintenant, avant) {
    if (!avant || maintenant === null) return "Pas de comparaison sur la période précédente";
    const p = Math.round((maintenant / avant - 1) * 100);
    return p ? `${p > 0 ? "▲ +" : "▼ −"}${Math.abs(p)} % par rapport à la période précédente` : "Stable par rapport à la période précédente";
  }

  /* ================= COLONNES PAR JOUR ================= */
  const palier = (max) => {
    const p = 10 ** Math.floor(Math.log10(max));
    return Math.max(2, [1, 2, 4, 6, 8, 10].map((m) => m * p).find((v) => v >= max));
  };
  function parJour(liste) {
    /* Une année se lit par semaine, sinon chaque colonne ferait trois pixels. */
    const pas = liste.length > 100 ? 7 : 1, points = [];
    for (let i = liste.length % pas; i < liste.length; i += pas) {
      const lot = liste.slice(i, i + pas), somme = (c) => lot.reduce((s, l) => s + l[c], 0);
      points.push({ jour: lot[0].jour, sessions: somme("sessions"), bons: somme("bons") });
    }
    const max = palier(Math.max(1, ...points.map((p) => p.sessions)));
    const zone = el("div", "colonnes"), barres = el("div", "barres"), bulle = el("div", "infobulle hidden");
    for (const part of [1, 0.5]) {
      const repere = el("div", "repere");
      repere.style.bottom = `${part * 100}%`;
      repere.append(el("span", "", entier(max * part)));
      zone.append(repere);
    }
    const nom = (p) => (pas > 1 ? `Semaine du ${dateLongue(p.jour)}` : dateLongue(p.jour));
    const saut = Math.ceil(points.length / 7);
    points.forEach((p, i) => {
      const jour = el("div", "jour"), barre = el("i");
      barre.style.height = `${(p.sessions / max) * 100}%`;
      jour.append(barre);
      if (i % saut === 0) jour.append(el("span", "", dateCourte(p.jour)));
      jour.addEventListener("pointerenter", () => {
        bulle.replaceChildren(el("b", "", nom(p)), `${accord(p.sessions, "session")}, ${accord(p.bons, "panier validé", "paniers validés")}`);
        bulle.classList.remove("hidden");
        const demi = bulle.offsetWidth / 2, milieu = jour.offsetLeft + jour.offsetWidth / 2;
        bulle.style.left = `${Math.min(zone.clientWidth - demi, Math.max(demi - 30, milieu))}px`;
      });
      barres.append(jour);
    });
    barres.addEventListener("pointerleave", () => bulle.classList.add("hidden"));
    zone.append(barres, bulle);
    const details = el("details");
    details.append(el("summary", "", "Voir les chiffres en tableau"), tableau([["Date"], ["Sessions", "num"], ["Paniers validés", "num"]],
      points.filter((p) => p.sessions || p.bons).reverse().map((p) => {
        const tr = el("tr");
        tr.append(el("td", "", nom(p)), el("td", "num", entier(p.sessions)), el("td", "num", entier(p.bons)));
        return tr;
      })));
    return large(bloc(pas > 1 ? "Sessions par semaine" : "Sessions par jour", "", zone, details));
  }

  /* ================= CLASSEMENTS ================= */
  function classement(liste, vide) {
    if (!liste.length) return el("p", "vide", vide);
    const max = Math.max(...liste.map((l) => l.taille)), grille = el("div", "rangs");
    grille.append(...liste.sort((a, b) => b.taille - a.taille).map((l) => {
      const rang = el("div"), rail = el("div", "rail"), barre = el("i"), valeur = el("span", "valeur", l.valeur);
      barre.style.width = `${(l.taille / max) * 100}%`;
      rail.append(barre);
      if (l.note) valeur.append(" ", el("small", "", l.note));
      rang.append(el("span", "", l.nom), rail, valeur);
      return rang;
    }));
    return grille;
  }
  function parts(liste, table) {
    const total = liste.reduce((s, l) => s + l.nombre, 0);
    return liste.map((l) => ({ nom: nomDe(table, l.cle), taille: l.nombre, valeur: `${Math.round((l.nombre / total) * 100)} %`, note: `(${entier(l.nombre)})` }));
  }

  /* ================= ARTICLES ================= */
  function duel(n, max, classe) {
    const d = el("div", `duel ${classe}`), barre = el("i");
    barre.style.width = `${(n / max) * 100}%`;
    d.append(el("span", "", entier(n)), barre);
    return d;
  }
  function articles(liste) {
    const max = Math.max(1, ...liste.flatMap((a) => [a.recommandes, a.ajoutes]));
    return liste.length ? tableau([["Article"], ["Recommandé"], ["Ajouté au panier"], ["Stock", "num"]], liste.map((a) => {
      const tr = el("tr"), nom = el("td", "name"), voir = el("button", "", a.nom);
      voir.addEventListener("click", () => voirAuCatalogue(a.sku_base, false));
      nom.append(voir, el("small", "", [a.marque, a.sku_base].filter(Boolean).join(" · ")));
      const stock = a.stock === null ? "Retiré" : a.stock > 0 ? entier(a.stock) : el("span", "puce grave", "✕ Rupture");
      tr.append(nom, cellule(duel(a.recommandes, max, "")), cellule(duel(a.ajoutes, max, "or")), cellule(stock, "num"));
      return tr;
    })) : el("p", "vide", "Aucun article recommandé ni ajouté sur cette période.");
  }
  function absents(liste) {
    return liste.length ? tableau([["Recherche"], ["Demandes", "num"], ["Au catalogue"], [""]], liste.map((a) => {
      const tr = el("tr");
      const [classe, etat] = a.rupture === undefined ? ["", "Non vérifié"] : a.enRayon ? ["bien", `✓ En rayon (${entier(a.enRayon)})`] : a.rupture ? ["attention", `! En rupture (${entier(a.rupture)})`] : ["grave", "✕ Jamais référencé"];
      const td = el("td", "num");
      if (a.rupture || a.enRayon) {
        const voir = el("button", "btn btn-petit", a.enRayon ? "Voir" : "Réassortir");
        voir.addEventListener("click", () => voirAuCatalogue(a.terme, !a.enRayon));
        td.append(voir);
      }
      tr.append(el("td", "", a.terme), el("td", "num", entier(a.nombre)), cellule(el("span", `puce ${classe}`, etat)), td);
      return tr;
    })) : el("p", "vide", "Aucune recherche restée sans résultat sur cette période.");
  }

  function afficher(s) {
    $("stats-periode").textContent = `Du ${dateLongue(s.debut)} au ${dateLongue(s.fin)}. Des totaux par jour, sans aucune trace d'un client.`;
    const p = s.periode, a = s.precedente;
    if (!p.sessions) {
      const vide = el("div", "bloc");
      vide.append(el("h3", "", "Aucune session sur cette période"), el("p", "vide", "Une session est comptée à la fin de la visite, quand la borne passe au client suivant. Les premiers chiffres arriveront ici."));
      $("stats").replaceChildren(vide);
      return;
    }
    const demandes = s.budgets.reduce((n, b) => n + b.nombre, 0);
    const budget = demandes ? s.budgets.reduce((n, b) => n + b.montant, 0) / demandes : null;
    const chiffres = el("div", "chiffres");
    chiffres.append(
      chiffre("Sessions", entier(p.sessions), ecart(p.sessions, a.sessions)),
      chiffre("Paniers validés en QR code", entier(p.bons), `${Math.round((p.bons / p.sessions) * 100)} % des sessions. ${a.bons ? ecart(p.bons, a.bons) : ""}`),
      chiffre("Panier moyen TTC", p.panierMoyen === null ? "–" : euros(p.panierMoyen), p.panierMoyen === null ? "Aucun panier validé" : ecart(p.panierMoyen, a.panierMoyen)),
      chiffre("Budget moyen demandé", budget === null ? "–" : euros(Math.round(budget)).replace(",00", ""), demandes ? `Sur ${accord(demandes, "budget annoncé", "budgets annoncés")}` : "Aucun budget annoncé")
    );
    const panneaux = el("div", "panneaux");
    panneaux.append(
      parJour(s.parJour),
      bloc("Répartition des profils", "Profils indiqués au conseiller ou dans « Composer un panier ».", classement(parts(s.profils, PROFILS), "Aucun profil indiqué sur cette période.")),
      bloc("Budget moyen demandé par profil", "", classement(s.budgets.map((b) => ({
        nom: b.cle ? nomDe(PROFILS, b.cle) : "Profil non précisé", taille: b.montant / b.nombre, valeur: `${entier(Math.round(b.montant / b.nombre))} €`, note: `(${accord(b.nombre, "demande")})`
      })), "Aucun budget annoncé sur cette période.")),
      large(bloc("Articles recommandés et articles ajoutés", "Beaucoup recommandé, peu ajouté : vérifiez sa photo, sa description ou son prix.", articles(s.articles))),
      large(bloc("Recherches sans résultat", "Ce que vos clients ont demandé et que la borne n'a pas pu leur montrer.", absents(s.absents))),
      ...(s.ambiances.length ? [large(bloc("Ambiances choisies", "", classement(parts(s.ambiances, AMBIANCES), "")))] : [])
    );
    $("stats").replaceChildren(chiffres, panneaux);
  }

  async function ouvrir() {
    const numero = ++demande;
    document.querySelectorAll("#stats-choix button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.jours) === jours)));
    try {
      const s = await appeler(`/api/admin-pilotage?vue=stats&jours=${jours}`);
      if (numero === demande) afficher(s);
    } catch (err) {
      if (numero !== demande) return;
      $("stats-periode").textContent = `Statistiques non chargées : ${err.message}`;
      toast(err.message, true);
    }
  }
  $("stats-choix").addEventListener("click", (e) => {
    const choix = e.target.closest("[data-jours]");
    if (choix) { jours = Number(choix.dataset.jours); ouvrir(); }
  });
  vues.pilotage = { ouvrir };
})();
