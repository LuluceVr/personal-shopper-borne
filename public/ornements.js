/* Médaillons astrolabes et cadran du budget, dessinés en SVG. Contenu fixe : aucune donnée de la base n'entre ici. */
((racine) => {
  "use strict";

  const OR = "url(#or-metal)";
  const n = (v) => +v.toFixed(2);
  const polaire = (r, degres) => { const a = ((degres - 90) * Math.PI) / 180; return [n(r * Math.cos(a)), n(r * Math.sin(a))]; };
  const serie = (nombre, dessin) => Array.from({ length: nombre }, (_, i) => dessin(i)).join("");
  const place = (x, y, contenu, suite = "") => `<g transform="translate(${x} ${y})${suite}">${contenu}</g>`;

  const etoile = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10 1.9-1.900 10 0 1.9 1.900 0 10-1.9 1.900-10 0-1.9-1.900Z" fill="#f6dc97"/>`;
  const rayon = (r1, r2, demi, angle) => `<path d="M0 ${-r2} ${demi} ${-r1}H${-demi}Z" transform="rotate(${n(angle)})"/>`;
  const soleil = (r, rayons = 16) =>
    `<g fill="${OR}">${serie(rayons, (i) => rayon(r * 1.05, i % 2 ? r * 1.6 : r * 2.1, r * 0.2, (i * 360) / rayons))}</g><circle r="${r}" fill="url(#or-boule)"/>`;
  const croissant = (r) => {
    const x = r * 0.42, y = r * 0.9;
    return `<path d="M${n(x)} ${n(-y)}A${r} ${r} 0 1 0 ${n(x)} ${n(y)}A${n(r * 0.8)} ${n(r * 0.8)} 0 1 1 ${n(x)} ${n(-y)}Z" fill="${OR}" stroke="#fff0bd" stroke-width="1"/>`;
  };
  const engrenage = (r, dents) => {
    const points = serie(dents * 4, (i) => {
      const [x, y] = polaire(i % 4 < 2 ? r : r * 0.82, ((i + 0.5) * 360) / (dents * 4));
      return `${i ? "L" : "M"}${x} ${y}`;
    });
    const trou = r * 0.52;
    return `<path fill-rule="evenodd" fill="#b98a3a" fill-opacity=".85" d="${points}ZM${trou} 0A${trou} ${trou} 0 1 0 ${-trou} 0A${trou} ${trou} 0 1 0 ${trou} 0Z"/>` +
      `<path d="M0 ${-trou}V${trou}M${-trou} 0H${trou}" stroke="#b98a3a" stroke-width="${n(r * 0.13)}"/><circle r="${n(r * 0.18)}" fill="#dcb25c"/>`;
  };
  const constellation = (points, s = 0.5) =>
    `<path d="M${points.map((p) => p.join(" ")).join("L")}" fill="none" stroke="#d9b566" stroke-width="1" stroke-opacity=".7"/>` +
    points.map(([x, y], i) => etoile(x, y, i % 2 ? s : s * 1.5)).join("");

  /* ================= MÉDAILLONS ================= */
  const VENUS = '<g fill="none" stroke="url(#or-metal)" stroke-width="6" stroke-linecap="round"><circle cy="-10" r="17"/><path d="M0 7v27M-11 21h22"/></g>';
  const MARS = '<g fill="none" stroke="url(#or-metal)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="-4" cy="5" r="16"/><path d="m8-7 17-17M12-25h13v13"/></g>';
  const trait = (d, w = 3) => `<path d="${d}" fill="none" stroke="${OR}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const plein = (d) => `<path d="${d}" fill="${OR}" stroke="#fff0bd" stroke-width="1" stroke-linejoin="round"/>`;

  const MOTIFS = {
    solo_femme: () => croissant(56) + place(16, 0, VENUS) + etoile(46, -34, 0.6) + etoile(44, 32, 0.7),
    solo_homme: () => `<g opacity=".55">${place(-48, 40, engrenage(20, 10))}${place(50, -38, engrenage(17, 9))}</g><g fill="${OR}">${serie(8, (i) => rayon(30, i % 2 ? 50 : 72, 8, i * 45))}</g><circle r="35" fill="#1a0f3a" stroke="${OR}" stroke-width="4"/>${place(0, 0, MARS, " scale(.86)")}`,
    duo_hetero: () => place(-24, 0, soleil(17)) + place(30, 0, croissant(34), " scale(-1 1)") + constellation([[-40, -52], [-14, -44], [12, -52], [38, -42]], 0.4) + constellation([[-36, 48], [-8, 54], [20, 46]], 0.4),
    duo_femmes: () => place(-22, 0, croissant(40)) + place(22, 0, croissant(40), " scale(-1 1)") + etoile(-20, 0, 0.8) + etoile(20, 0, 0.8) + etoile(0, -52, 0.9) + etoile(0, 52, 0.9),
    duo_hommes: () => `<g opacity=".55">${place(-44, 46, engrenage(16, 9))}${place(46, -44, engrenage(16, 9))}</g><g fill="none" stroke="${OR}" stroke-width="2.500"><circle cx="-22" r="36"/><circle cx="22" r="36"/></g>${place(-24, 0, soleil(12, 12))}${place(24, 0, soleil(12, 12))}`,
    plusieurs: () => `<g fill="${OR}">${serie(24, (i) => rayon(44, i % 3 ? 58 : 70, 3.4, i * 15))}</g><circle r="43" fill="#1a0f3a" stroke="${OR}" stroke-width="4"/>${constellation([[-24, -14], [-8, -26], [0, 0], [22, -18], [26, 12], [2, 26], [0, 0], [-22, 18]], 0.62)}`,
    sensuel: () => plein("M0 46C-52 12-46-34-20-34-8-34 0-26 0-16 0-26 8-34 20-34 46-34 52 12 0 46Z") + '<path d="M2-20C18-4 20 6 16 18 13 27-13 27-16 15-18 6-10 2-8-6-3-2-1-10 2-20Z" fill="#7b1f4b" stroke="#ffd9a0" stroke-width="1.500"/>' + etoile(-46, -40, 0.7) + etoile(46, -40, 0.7) + etoile(0, -56, 0.8),
    gourmand: () => plein("M0 52C-34 34-46 2-34-16-24-28-10-24 0-20 10-24 24-28 34-16 46 2 34 34 0 52Z") + `<g fill="#6d4412">${[[-18, 0], [0, -4], [18, 0], [-10, 16], [10, 16], [0, 32]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.600" ry="4"/>`).join("")}</g>` + plein("M0-20C-10-34-26-34-34-28-26-20-12-16 0-20 12-16 26-20 34-28 26-34 10-34 0-20Z") + trait("M0-24C0-38 6-46 14-50") + etoile(-46, 24, 0.6) + etoile(46, 24, 0.6),
    raffine: () => plein("M-26-8H26L34 42C34 48 30 50 26 50H-26C-30 50-34 48-34 42Z") + plein("M-9-26H9V-8H-9Z") + plein("M0-60 13-43 0-26-13-43Z") + '<path d="M-22 12H22L26 42H-26Z" fill="#4a2a78" stroke="#ffe7ad" stroke-width="1.500"/>' + etoile(0, 27, 0.9) + etoile(42, -34, 0.8) + etoile(56, -14, 0.5) + etoile(-44, -30, 0.6),
    ose: () => plein("M-58-14C-36-28-14-22 0-10 14-22 36-28 58-14 60 14 44 32 24 30 12 29 8 16 0 16-8 16-12 29-24 30-44 32-60 14-58-14Z") + '<path d="M-42 0C-34-10-20-8-12 3-22 12-36 11-42 0ZM42 0C34-10 20-8 12 3 22 12 36 11 42 0Z" fill="#1a0f3a" stroke="#ffe7ad" stroke-width="1.500"/>' + trait("M0-14C-12-32-4-50 8-58 14-40 12-26 0-14M58-8C66 14 58 34 48 48M-58-8C-66 14-58 34-48 48", 2.500) + etoile(-30, -42, 0.6) + etoile(34, -40, 0.6),
    intense: () => `<g fill="${OR}">${serie(20, (i) => rayon(40, i % 2 ? 54 : 70, 4.5, i * 18))}</g><circle r="39" fill="#2a1550" stroke="${OR}" stroke-width="3.500"/>${plein("M8-34-20 6H-3L-9 34 20-8H3Z")}`
  };

  const POINTE = '<path d="M0-106 5.500-90 0-74-5.500-90Z" fill="url(#or-boule)" stroke="#8a5f1f" stroke-width=".8"/>';
  const medaillon = (nom) => `<svg viewBox="-110 -110 220 220" aria-hidden="true">
<circle r="84" fill="url(#nuit-medaillon)"/><circle r="85" fill="none" stroke="${OR}" stroke-width="5"/><circle r="77" fill="none" stroke="#d9b566" stroke-width="1.200" stroke-opacity=".7"/>
<path stroke="#e9c878" stroke-width="1.600" d="${serie(48, (i) => { const [a, b] = polaire(78, i * 7.5), [c, d] = polaire(i % 4 ? 80.5 : 82.500, i * 7.5); return `M${a} ${b}L${c} ${d}`; })}"/>
${serie(4, (i) => `<g transform="rotate(${i * 90})">${POINTE}</g>`)}
${MOTIFS[nom]()}
${etoile(-82, -74, 0.9)}${etoile(84, -72, 0.7)}${etoile(-86, 72, 0.6)}${etoile(82, 76, 0.9)}</svg>`;

  /* ================= CADRAN DU BUDGET ================= */
  const VOLUTE = '<path d="M-15-162c5-9 13-6 12 0-1 4-6 4-7 0M15-162c-5-9-13-6-12 0 1 4 6 4 7 0M0-172v5M-9-150c4-4 14-4 18 0" fill="none" stroke="#6f4a16" stroke-width="1.700" stroke-linecap="round"/>';
  const calque = (classe, contenu) => `<svg class="${classe}" viewBox="-306 -248 612 452">${contenu}</svg>`;
  const cadran = () => `<div class="cadran" aria-hidden="true">${calque("socle", `
<defs><clipPath id="coeur"><circle r="112"/></clipPath></defs>
<g stroke="#8d78cf" fill="none" stroke-opacity=".35"><circle r="240"/><path d="M-300 0H-244M244 0H300M-212-212-172-172M212-212 172-172"/></g>
<g class="graduations">${serie(65, (i) => { const g = i * 3.75 - 120, long = i % 8 === 0; const [a, b] = polaire(194, g), [c, d] = polaire(long ? 208 : i % 4 ? 199 : 203, g); return `<path d="M${a} ${b}L${c} ${d}" stroke="${long ? "#ffe9ae" : "#a98b57"}" stroke-width="${long ? 3 : 1.400}" stroke-linecap="round"/>`; })}</g>
<g class="reperes"></g>`)}${calque("couronne", `
<circle r="188" fill="#5d3d12"/><circle r="186" fill="url(#or-metal)"/><circle r="177" fill="none" stroke="#6f4a16" stroke-width="1.500"/><circle r="172" fill="url(#or-anneau)" stroke="#fff0bd" stroke-opacity=".5"/>
${serie(12, (i) => `<g transform="rotate(${i * 30})"><rect x="-2.800" y="-170" width="5.600" height="24" rx="2.800" fill="#fff6d2" stroke="#ffce62" stroke-width="2"/></g><g transform="rotate(${i * 30 + 15})">${VOLUTE}</g>`)}
<circle r="138" fill="#3a2409"/>${serie(72, (i) => `<rect x="-2.200" y="-138" width="4.400" height="8" fill="#c79843" transform="rotate(${i * 5})"/>`)}`)}${calque("coeur", `
<circle r="124" fill="none" stroke="#ffbf4a" stroke-opacity=".28" stroke-width="16"/><circle r="124" fill="none" stroke="#ffd98a" stroke-width="7"/><circle r="124" fill="none" stroke="#fff8e0" stroke-width="2.500"/>
<circle r="118" fill="url(#nuit-medaillon)"/>
<g clip-path="url(#coeur)" opacity=".6">${place(74, -74, engrenage(30, 14))}${place(-66, 82, engrenage(34, 15))}${place(-104, -22, engrenage(22, 11))}${place(88, 58, engrenage(20, 10))}</g>
${constellation([[-72, -40], [-54, -66], [-30, -58], [-12, -82]], 0.38)}${constellation([[24, 76], [44, 64], [64, 78]], 0.38)}
<circle r="104" fill="none" stroke="#d9b566" stroke-opacity=".6"/>
${serie(8, (i) => `<path d="M0-116 4-104 0-92-4-104Z" fill="url(#or-boule)" transform="rotate(${i * 45})"/>`)}
${etoile(0, -52, 1.2)}<path d="M-54-36H-14M14-36H54M-54 50H-14M14 50H54" stroke="#d9b566" stroke-width="1"/>
<text class="valeur" y="18"></text><text class="legende-budget" y="40"></text>`)}${calque("aiguille", `<path d="M0-118 6-136H-6Z" fill="url(#or-boule)"/><circle cy="-158" r="27" fill="#3a2409" fill-opacity=".6"/>${place(0, -158, `<g stroke="#4a2e0a" stroke-width="1.200">${soleil(18)}</g>`)}`)}</div>`;

  racine.ORNEMENTS = { medaillon, cadran, polaire, motifs: Object.keys(MOTIFS) };
})(globalThis);
