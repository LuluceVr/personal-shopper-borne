/* Guides Experts et Inspirations : recherche, ajout, correction et suppression à la main. */
(() => {
  "use strict";
  const { $, el, toast, erreurDans, appeler, vues, compter, ouvrirImport } = window.ADMIN;
  const API = "/api/admin-textes";
  const LISTES = {
    guides: {
      table: "guides_experts", un: "guide", accord: "",
      champs: [["titre", "Titre", { maxLength: 200, required: true, large: true }], ["theme", "Thème", { maxLength: 120, large: true }], ["contenu", "Contenu", { maxLength: 12000, required: true, large: true, lignes: 14 }]],
      cellules: (l) => { const nom = el("td", "name"); nom.append(l.titre, el("small", "", l.theme || "")); return [nom, extrait(l.contenu)]; },
      nom: (l) => l.titre
    },
    inspirations: {
      table: "inspirations", un: "inspiration", accord: "e",
      champs: [["mode", "Mode", { choix: ["Solo", "Duo"] }], ["niveau", "Niveau", { choix: ["1", "2", "3", "4", "5"] }], ["texte", "Texte", { maxLength: 2000, required: true, large: true, lignes: 6 }]],
      cellules: (l) => [el("td", "", l.mode), el("td", "num", String(l.niveau)), extrait(l.texte)],
      nom: (l) => `${l.mode}, niveau ${l.niveau}`
    }
  };
  const extrait = (texte) => { const td = el("td", "extrait"); td.append(el("div", "", texte)); return td; };
  let ouverte = null; /* { liste, ligne } en cours dans la fenêtre */

  for (const [nom, liste] of Object.entries(LISTES)) {
    const vue = $(`vue-${nom}`), q = (s) => vue.querySelector(s);
    let page = 1, pages = 1, requete = 0, attente;
    const charger = async () => {
      const numero = ++requete;
      try {
        const d = await appeler(`${API}?${new URLSearchParams({ table: liste.table, q: q("[data-recherche]").value, page })}`);
        if (numero !== requete) return;
        pages = d.pages;
        if (page > pages) { page = pages; return charger(); }
        q("tbody").replaceChildren(...d.lignes.map((l) => {
          const tr = el("tr"), fin = el("td", "num"), b = el("button", "btn btn-petit", "Modifier");
          b.setAttribute("aria-label", `Modifier ${liste.nom(l)}`);
          b.addEventListener("click", () => ouvrir(liste, l, charger));
          fin.append(b);
          tr.append(...liste.cellules(l), fin);
          return tr;
        }));
        q("[data-vide]").classList.toggle("hidden", !!d.lignes.length);
        q("[data-vide]").textContent = q("[data-recherche]").value ? `Aucun${liste.accord} ${liste.un} ne correspond à cette recherche.` : `Aucun${liste.accord} ${liste.un}. Ajoutez-en un${liste.accord} ou importez un CSV.`;
        q("[data-info]").textContent = `${d.total.toLocaleString("fr-FR")} ${liste.un}${d.total > 1 ? "s" : ""}, page ${page} sur ${pages}`;
        q("[data-prec]").disabled = page <= 1;
        q("[data-suiv]").disabled = page >= pages;
      } catch (err) {
        if (numero === requete) toast(err.message, true);
      }
    };
    q("[data-recherche]").addEventListener("input", () => { clearTimeout(attente); attente = setTimeout(() => { page = 1; charger(); }, 250); });
    q("[data-prec]").addEventListener("click", () => { page--; charger(); });
    q("[data-suiv]").addEventListener("click", () => { page++; charger(); });
    q("[data-ajouter]").addEventListener("click", () => ouvrir(liste, null, charger));
    q("[data-importer]").addEventListener("click", () => ouvrirImport(liste.table));
    vues[nom] = { ouvrir: charger };
  }

  function ouvrir(liste, ligne, recharger) {
    ouverte = { liste, ligne, recharger };
    $("texte-titre").textContent = `${ligne ? "Modifier" : "Ajouter"} ${liste.accord ? "une" : "un"} ${liste.un}`;
    $("texte-champs").replaceChildren(...liste.champs.map(([nom, libelle, { large, lignes, choix, ...attributs }]) => {
      const label = el("label", large ? "wide" : "", libelle), champ = el(choix ? "select" : lignes ? "textarea" : "input");
      if (choix) champ.append(...choix.map((c) => new Option(c, c)));
      if (lignes) champ.rows = lignes;
      Object.assign(champ, { name: nom, ...attributs });
      if (ligne) champ.value = ligne[nom] ?? "";
      label.append(champ);
      return label;
    }));
    $("texte-supprimer").classList.toggle("hidden", !ligne);
    erreurDans("texte-erreur");
    $("texte-dialog").showModal();
  }
  async function agir(methode, message, corps) {
    const { liste, ligne, recharger } = ouverte;
    const boutons = [$("texte-enregistrer"), $("texte-supprimer")];
    boutons.forEach((b) => { b.disabled = true; });
    erreurDans("texte-erreur");
    try {
      await appeler(`${API}?${new URLSearchParams({ table: liste.table, ...(ligne && { id: ligne.id }) })}`, methode, corps);
      $("texte-dialog").close();
      toast(message);
      recharger();
      compter();
    } catch (err) {
      erreurDans("texte-erreur", err.message);
    } finally {
      boutons.forEach((b) => { b.disabled = false; });
    }
  }
  $("texte-form").addEventListener("submit", (e) => {
    e.preventDefault();
    agir(ouverte.ligne ? "PATCH" : "POST", "Texte enregistré.", { ligne: Object.fromEntries(new FormData(e.target)) });
  });
  $("texte-supprimer").addEventListener("click", () => {
    if (confirm(`Supprimer définitivement « ${ouverte.liste.nom(ouverte.ligne)} » ?`)) agir("DELETE", "Texte supprimé.");
  });
})();
