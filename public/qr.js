/* QR codes aux couleurs du turban : bronze doré, coins bleu pétrole, portrait du vendeur au centre.
   Correction H : jusqu'à 30 % du dessin peut manquer, le médaillon n'en couvre que 4 % environ. */
((racine) => {
  "use strict";

  const COTE = 320, FINESSE = 2; /* 320 px à l'écran, dessinés en 640 pour rester nets */
  const MARGE = 4;
  const OCTETS_PAR_PAGE = 330; /* au-delà, un module fait moins de 3 px à l'écran */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const octets = (texte) => new TextEncoder().encode(texte).length;

  const portrait = Object.assign(new Image(), { src: "images/portrait-qr.jpg" });
  const portraitPret = portrait.decode().catch(() => null);

  function dessiner(canvas, texte) {
    const qr = qrcode(0, "H");
    qr.addData(texte, "Byte");
    qr.make();
    const n = qr.getModuleCount(), total = COTE * FINESSE, pas = total / (n + MARGE * 2);
    canvas.width = canvas.height = total;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }); /* dessiné par le processeur : la mémoire graphique reste libre */
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, total, total);
    const bronze = ctx.createLinearGradient(0, 0, total, total);
    bronze.addColorStop(0, "#7d520c");
    bronze.addColorStop(0.5, "#573605");
    bronze.addColorStop(1, "#7d520c");
    const bord = (i) => Math.round((i + MARGE) * pas); /* arrondi : aucun filet clair entre deux modules */
    const coin = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        ctx.fillStyle = coin(x, y) ? "#0f4258" : bronze;
        ctx.fillRect(bord(x), bord(y), bord(x + 1) - bord(x), bord(y + 1) - bord(y));
      }
    }
    const centre = total / 2, rayon = 32 * FINESSE;
    const disque = (r, couleur) => { ctx.beginPath(); ctx.arc(centre, centre, r, 0, Math.PI * 2); ctx.fillStyle = couleur; ctx.fill(); };
    const metal = ctx.createLinearGradient(centre - rayon, centre - rayon, centre + rayon, centre + rayon);
    [[0, "#fff0bd"], [0.45, "#cf9d3f"], [1, "#8a5f1f"]].forEach(([p, c]) => metal.addColorStop(p, c));
    disque(rayon, "#fff");
    disque(rayon - 1.7 * FINESSE, metal);
    disque(rayon - 4.3 * FINESSE, "#fff");
    portraitPret.then(() => {
      if (!portrait.naturalWidth || canvas.dataset.texte !== texte) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(centre, centre, rayon - 5.3 * FINESSE, 0, Math.PI * 2);
      ctx.clip();
      const cote = (rayon - 5.3 * FINESSE) * 2;
      ctx.drawImage(portrait, centre - cote / 2, centre - cote / 2, cote, cote);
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

  racine.QR = { dessiner, paginer };
})(globalThis);
