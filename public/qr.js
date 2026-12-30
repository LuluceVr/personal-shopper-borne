/* QR codes aux couleurs du turban : bronze doré, coins bleu pétrole, portrait du vendeur au centre.
   Correction H : jusqu'à 30 % du dessin peut manquer, le médaillon n'en couvre que 4 % environ. */
((racine) => {
  "use strict";

  const FINESSE = 2; /* 320 px à l'écran, dessinés en 640 pour rester nets */
  const OCTETS_PAR_PAGE = 330; /* bon de caisse : lu vite, un module fait au moins 3 px à l'écran */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const octets = (texte) => new TextEncoder().encode(texte).length;

  /* Médaillons du centre : le vendeur pour les clients, l'emblème A²i pour la signature des concepteurs. */
  const charger = (src) => { const image = Object.assign(new Image(), { src }); return image.decode().then(() => image, () => null); };
  const PORTRAIT = "images/portrait-qr.jpg";
  let sourcePortrait = PORTRAIT;
  const medaillons = { portrait: charger(PORTRAIT), a2i: null };
  /* Conseiller personnalisé dans l'administration : son image remplace le portrait d'origine. */
  function choisirPortrait(src) {
    if ((src || PORTRAIT) === sourcePortrait) return;
    sourcePortrait = src || PORTRAIT;
    medaillons.portrait = charger(sourcePortrait).then((image) => image || charger(PORTRAIT));
  }

  function dessiner(canvas, texte, { centre: sujet = "portrait", cote = 320, marge = 4, niveau = "H" } = {}) {
    const qr = qrcode(0, niveau);
    /* Tout en majuscules, une adresse tient dans un dessin bien moins dense. */
    qr.addData(texte, /^[0-9A-Z $%*+\-./:]+$/.test(texte) ? "Alphanumeric" : "Byte");
    qr.make();
    const n = qr.getModuleCount(), total = cote * FINESSE, pas = total / (n + marge * 2);
    canvas.width = canvas.height = total;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }); /* dessiné par le processeur : la mémoire graphique reste libre */
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, total, total);
    const bronze = ctx.createLinearGradient(0, 0, total, total);
    bronze.addColorStop(0, "#7d520c");
    bronze.addColorStop(0.5, "#573605");
    bronze.addColorStop(1, "#7d520c");
    const bord = (i) => Math.round((i + marge) * pas); /* arrondi : aucun filet clair entre deux modules */
    const coin = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        ctx.fillStyle = coin(x, y) ? "#0f4258" : bronze;
        ctx.fillRect(bord(x), bord(y), bord(x + 1) - bord(x), bord(y + 1) - bord(y));
      }
    }
    const centre = total / 2, rayon = (cote / 10) * FINESSE;
    const disque = (r, couleur) => { ctx.beginPath(); ctx.arc(centre, centre, r, 0, Math.PI * 2); ctx.fillStyle = couleur; ctx.fill(); };
    const metal = ctx.createLinearGradient(centre - rayon, centre - rayon, centre + rayon, centre + rayon);
    [[0, "#fff0bd"], [0.45, "#cf9d3f"], [1, "#8a5f1f"]].forEach(([p, c]) => metal.addColorStop(p, c));
    disque(rayon, "#fff");
    if (sujet === "portrait") {
      disque(rayon - 1.7 * FINESSE, metal);
      disque(rayon - 4.3 * FINESSE, "#fff");
    }
    const trait = cote / 320; /* cerclage proportionné */
    (medaillons[sujet] ||= charger("images/a2i.svg")).then((image) => {
      if (!image?.naturalWidth || canvas.dataset.texte !== texte) return;
      ctx.save();
      ctx.beginPath();
      const interieur = rayon - (sujet === "portrait" ? 5.3 : 2) * FINESSE * trait;
      ctx.arc(centre, centre, interieur, 0, Math.PI * 2);
      ctx.clip();
      /* Une image en hauteur ou en largeur est recadrée, jamais déformée ; on garde le haut, où se trouve le visage. */
      const { naturalWidth: l, naturalHeight: h } = image, carre = Math.min(l, h);
      ctx.drawImage(image, (l - carre) / 2, 0, carre, carre, centre - interieur, centre - interieur, interieur * 2, interieur * 2);
      ctx.restore();
    });
    canvas.dataset.texte = texte;
  }

  /* Texte intégral, découpé si besoin en pages numérotées : entre deux lignes, deux phrases, sinon deux mots. */
  function paginer(titre, texte, { pied = "", max = OCTETS_PAR_PAGE } = {}) {
    const place = max - octets(`${titre}\nPage 99/99\n\n${pied}`);
    const morceaux = texte.match(/[^.!?…\n]*[.!?…\n]*\s*/g).filter(Boolean)
      .flatMap((m) => (octets(m) > place ? m.match(/\S+\s*|\s+/g) : [m]));
    const pages = [""];
    for (const m of morceaux) {
      if (pages.at(-1) && octets(pages.at(-1) + m) > place) pages.push(m);
      else pages[pages.length - 1] += m;
    }
    return pages.map((p, i) =>
      [titre, ...(pages.length > 1 ? [`Page ${i + 1}/${pages.length}`] : []), p.trim(), ...(pied ? [pied] : [])].join("\n"));
  }

  /* Signature des concepteurs : 66 px suffisent à 29 modules de 2 px. « /A2I » mène à la même page (netlify.toml). */
  const ADRESSE_A2I = `${location.origin}/a2i`.toUpperCase();
  const signer = (canvas) => dessiner(canvas, ADRESSE_A2I, { centre: "a2i", cote: 66, marge: 2, niveau: "Q" });

  racine.QR = { dessiner, signer, ADRESSE_A2I, paginer, choisirPortrait, OCTETS_TEXTE: 600 };
})(globalThis);
