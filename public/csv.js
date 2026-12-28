/* Lecture CSV (RFC 4180) : virgules, guillemets doubles, retours à la ligne dans les champs, BOM UTF-8. */
(function (racine) {
  function lireCsv(texte) {
    const lignes = [];
    let ligne = [], champ = "", entreGuillemets = false, numero = 1, debut = 1;
    const finChamp = () => { ligne.push(champ); champ = ""; };
    const finLigne = () => {
      finChamp();
      if (ligne.some((c) => c.trim())) lignes.push({ numero: debut, champs: ligne });
      ligne = [];
    };
    texte = texte.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    for (let i = 0; i < texte.length; i++) {
      const c = texte[i];
      if (c === "\n") numero++;
      if (entreGuillemets) {
        if (c !== '"') champ += c;
        else if (texte[i + 1] === '"') { champ += '"'; i++; }
        else entreGuillemets = false;
      } else if (c === '"' && !champ.trim()) { entreGuillemets = true; champ = ""; }
      else if (c === ",") finChamp();
      else if (c === "\n") { finLigne(); debut = numero; }
      else champ += c;
    }
    if (entreGuillemets) throw new Error(`guillemet jamais refermé (article commençant ligne ${debut})`);
    if (champ || ligne.length) finLigne();
    return lignes;
  }

  const normaliser = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

  /* Transforme le CSV en objets, d'après les titres de colonnes (l'ordre n'a pas d'importance). */
  function csvVersObjets(texte, { colonnes, obligatoires, alias = {} }) {
    const [entete, ...lignes] = lireCsv(texte);
    if (!entete) throw new Error("fichier vide");
    const noms = entete.champs.map((c) => { const n = normaliser(c); return alias[n] || n; });
    const manquantes = obligatoires.filter((c) => !noms.includes(c));
    if (manquantes.length) throw new Error(`colonne(s) introuvable(s) : ${manquantes.join(", ")}`);
    const erreurs = [], rows = [];
    for (const { numero, champs } of lignes) {
      if (champs.length !== noms.length) {
        erreurs.push({ ligne: numero, message: `${champs.length} colonnes au lieu de ${noms.length}` });
        continue;
      }
      const objet = { ligne: numero };
      noms.forEach((n, i) => { if (colonnes.includes(n)) objet[n] = champs[i]; });
      rows.push(objet);
    }
    return { rows, erreurs, ignorees: noms.filter((n) => n && !colonnes.includes(n)) };
  }

  racine.CSV = { lireCsv, csvVersObjets };
})(globalThis);
