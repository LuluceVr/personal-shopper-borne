/* Horloge du budget : une aiguille solaire que l'on tourne au doigt. Neuf repères, un tous les 30 degrés. */
((racine) => {
  "use strict";

  const ECHELLES = {
    classique: { reperes: [30, 50, 75, 100, 120, 140, 160, 180, 200], pas: 5 },
    prestige: { reperes: [200, 250, 300, 350, 400, 450, 500, 550, 600], pas: 10 }
  };
  const BUTOIR = 120; /* degrés de part et d'autre de midi */

  function angleVersMontant(angle, nom) {
    const { reperes, pas } = ECHELLES[nom];
    const position = (Math.min(BUTOIR, Math.max(-BUTOIR, angle)) + BUTOIR) / 30;
    const i = Math.min(7, Math.floor(position));
    return Math.round((reperes[i] + (position - i) * (reperes[i + 1] - reperes[i])) / pas) * pas;
  }
  function montantVersAngle(montant, nom) {
    const { reperes } = ECHELLES[nom];
    const v = Math.min(reperes[8], Math.max(reperes[0], montant));
    const i = Math.min(7, reperes.findLastIndex((r) => r <= v));
    return (i + (v - reperes[i]) / (reperes[i + 1] - reperes[i])) * 30 - BUTOIR;
  }

  function creerCadran(hote, { montant, textes, surChangement }) {
    let echelle = montant > 200 ? "prestige" : "classique";
    let glisse = null, pivote = false;
    hote.innerHTML = ORNEMENTS.cadran();
    const svg = hote.querySelector(".cadran"), socle = hote.querySelector(".socle"); /* socle : le seul calque qui ne tourne pas sous le doigt */
    const aiguille = svg.querySelector(".aiguille"), reperes = svg.querySelector(".reperes");
    svg.querySelector(".legende-budget").textContent = textes.legende;
    hote.setAttribute("aria-label", textes.legende);

    function graduer() {
      const { reperes: valeurs } = ECHELLES[echelle];
      reperes.innerHTML = valeurs.map((v, i) => {
        const angle = i * 30 - BUTOIR;
        const [x, y] = ORNEMENTS.polaire(222, angle);
        const cote = Math.abs(angle) < 5 ? "middle" : angle < 0 ? "end" : "start";
        return `<text x="${x}" y="${y + 7}" text-anchor="${cote}">${v} €${echelle === "classique" && i === 8 ? "+" : ""}</text>`;
      }).join("");
      hote.setAttribute("aria-valuemin", valeurs[0]);
      hote.setAttribute("aria-valuemax", valeurs[8]);
    }
    function afficher() {
      aiguille.style.transform = `rotate(${montantVersAngle(montant, echelle)}deg)`;
      svg.querySelector(".valeur").textContent = `${montant} €`;
      hote.setAttribute("aria-valuenow", montant);
      hote.setAttribute("aria-valuetext", `${montant} €`);
      surChangement(montant, echelle);
    }
    function regler(valeur) {
      const { reperes: v } = ECHELLES[echelle];
      montant = Math.min(v[8], Math.max(v[0], valeur));
      afficher();
    }
    /* Le cadran fait un tour complet ; les repères changent à mi-course. */
    function changerEchelle(nom, valeur) {
      if (pivote || nom === echelle) return;
      pivote = true;
      glisse = null;
      svg.classList.remove("glisse");
      svg.classList.add("pivote", nom);
      setTimeout(() => { echelle = nom; graduer(); regler(valeur); }, 420);
      setTimeout(() => { svg.classList.remove("pivote", "classique", "prestige"); pivote = false; }, 900);
    }

    const angleDe = (e) => {
      const m = socle.getScreenCTM().inverse();
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
      return { angle: (Math.atan2(p.x, -p.y) * 180) / Math.PI, rayon: Math.hypot(p.x, p.y) };
    };
    /* Sous le cadran, l'aiguille reste au butoir dont elle vient au lieu de sauter à l'autre bout. */
    const tourner = (e) => {
      let { angle } = angleDe(e);
      const actuel = montantVersAngle(montant, echelle);
      if (glisse.bouge && Math.abs(angle - actuel) > 150) angle = Math.sign(actuel) * BUTOIR;
      const valeur = angleVersMontant(angle, echelle);
      if (valeur !== montant) regler(valeur);
    };
    svg.addEventListener("pointerdown", (e) => {
      if (pivote || angleDe(e).rayon > 262) return;
      e.preventDefault();
      glisse = { id: e.pointerId, bouge: false };
      svg.setPointerCapture(e.pointerId);
      tourner(e);
    });
    svg.addEventListener("pointermove", (e) => {
      if (glisse?.id !== e.pointerId) return;
      glisse.bouge = true;
      svg.classList.add("glisse");
      tourner(e);
    });
    const lacher = (e) => {
      if (glisse?.id !== e.pointerId) return;
      glisse = null;
      svg.classList.remove("glisse");
      if (echelle === "classique" && montant === 200) changerEchelle("prestige", 200);
    };
    svg.addEventListener("pointerup", lacher);
    svg.addEventListener("pointercancel", lacher);
    hote.onkeydown = (e) => {
      const { pas } = ECHELLES[echelle];
      const sens = { ArrowRight: pas, ArrowUp: pas, ArrowLeft: -pas, ArrowDown: -pas, PageUp: pas * 5, PageDown: -pas * 5 }[e.key];
      if (!sens || pivote) return;
      e.preventDefault();
      if (echelle === "classique" && montant === 200 && sens > 0) changerEchelle("prestige", 200);
      else if (echelle === "prestige" && montant === 200 && sens < 0) changerEchelle("classique", 200);
      else regler(montant + sens);
    };

    graduer();
    afficher();
    return { basculer: () => (echelle === "classique" ? changerEchelle("prestige", 300) : changerEchelle("classique", 140)) };
  }

  racine.CADRAN = { creerCadran, angleVersMontant, montantVersAngle };
})(globalThis);
