import { getStore } from "@netlify/blobs";
import { COFFRE, codeValide, expiree } from "../lib/lettre.js";

/* Chaque nuit : efface les lettres dont la date est passée. La date se lit dans le nom, aucune lettre n'est ouverte. */
export default async () => {
  const coffre = getStore(COFFRE);
  const { blobs } = await coffre.list();
  const perimees = blobs.map((b) => b.key).filter((cle) => codeValide(cle) && expiree(cle));
  for (let i = 0; i < perimees.length; i += 20) await Promise.all(perimees.slice(i, i + 20).map((cle) => coffre.delete(cle)));
  console.log(`Lettres effacées : ${perimees.length}`);
};

export const config = { schedule: "15 3 * * *" };
