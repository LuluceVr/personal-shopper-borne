/* Page vitrine A²i : QR code de l'exemple et envoi du formulaire sans quitter la page. */
(() => {
  "use strict";
  /* Ouverte dans la borne : ni marge de téléphone ni en-tête collant, la fenêtre a déjà son bouton « Fermer ». */
  if (new URLSearchParams(location.search).has("borne")) document.documentElement.classList.add("borne");
  QR.dessiner(document.getElementById("qr-exemple"), QR.ADRESSE_A2I, { centre: "a2i", cote: 120, marge: 2 });

  const formulaire = document.getElementById("formulaire"), etat = document.getElementById("etat");
  const bouton = formulaire.querySelector("button");
  const dire = (texte, classe) => { etat.textContent = texte; etat.className = `large etat ${classe}`; };
  formulaire.addEventListener("submit", async (e) => {
    e.preventDefault();
    const donnees = new URLSearchParams(new FormData(formulaire));
    donnees.set("form-name", formulaire.getAttribute("name"));
    bouton.disabled = true;
    dire("Envoi en cours…", "");
    try {
      const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: donnees.toString() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      formulaire.reset();
      dire("Merci, votre demande est bien partie. Nous revenons vers vous pour fixer la démonstration.", "bien");
    } catch (err) {
      console.error("Demande non envoyée :", err);
      dire("Votre demande n'est pas partie. Vérifiez la connexion et réessayez : votre texte est toujours là.", "mal");
    } finally {
      bouton.disabled = false;
    }
  });
})();
