/* Base Netlify : l'identité de la boutique, ses règles métier et des compteurs anonymes. Le catalogue reste dans Supabase.
   Après une modification : npx drizzle-kit generate --name <verbe_objet>. Netlify applique la migration au déploiement. */
import { check, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* Une seule ligne (id = 1) : une borne, une boutique. */
export const configAgent = pgTable("config_agent", {
  id: integer().primaryKey().default(1),
  /* Établissement */
  enseigne: text().notNull().default(""),
  adresse: text().notNull().default(""),
  telephone: text().notNull().default(""),
  horaires: text().notNull().default(""),
  siteWeb: text("site_web").notNull().default(""),
  messageAccueil: text("message_accueil").notNull().default(""),
  /* Conseiller */
  role: text().notNull().default(""),
  ton: text().notNull().default(""),
  modeleLlm: text("modele_llm").notNull().default(""),
  voix: text().notNull().default(""),
  spriteRepos: text("sprite_repos").notNull().default(""),
  spriteParole: text("sprite_parole").notNull().default(""),
  spriteReflexion: text("sprite_reflexion").notNull().default(""),
  spriteClindoeil: text("sprite_clindoeil").notNull().default(""),
  /* Métier : null = réglages d'origine du code */
  contexteMetier: text("contexte_metier").notNull().default(""),
  rayonsIa: jsonb("rayons_ia"),   /* [{ cle, description }] : rayons entre lesquels le routeur choisit */
  univers: jsonb(),               /* [{ cle, nom, rayons: [] }] : filtres du catalogue */
  envies: jsonb(),                /* [{ icone, titre, detail, message }] : raccourcis de l'accueil */
  traductions: jsonb(),           /* { en: {…}, es: {…} } : textes ci-dessus traduits à l'enregistrement */
  majLe: timestamp("maj_le", { withTimezone: true }).notNull().defaultNow()
}, (t) => [check("config_agent_ligne_unique", sql`${t.id} = 1`)]);

export const reglesMetier = pgTable("regles_metier", {
  id: serial().primaryKey(),
  type: text().notNull(),
  titre: text().notNull(),
  contenu: text().notNull(),
  dateDebut: date("date_debut", { mode: "string" }),
  dateFin: date("date_fin", { mode: "string" }),
  statut: text().notNull().default("en_attente_validation"),
  origine: text().notNull().default("admin"),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  majLe: timestamp("maj_le", { withTimezone: true }).notNull().defaultNow()
}, (t) => [
  index("regles_metier_statut").on(t.statut, t.type),
  check("regles_metier_type", sql`${t.type} in ('permanente', 'ephemere')`),
  check("regles_metier_statut_connu", sql`${t.statut} in ('en_attente_validation', 'actif')`),
  check("regles_metier_origine", sql`${t.origine} in ('admin', 'ia')`),
  /* Une règle éphémère a toujours une fin : elle ne peut pas rester active par oubli. */
  check("regles_metier_dates", sql`${t.type} = 'permanente' or (${t.dateDebut} is not null and ${t.dateFin} is not null and ${t.dateFin} >= ${t.dateDebut})`)
]);

/* Des additions par jour, jamais une visite : aucune ligne ne permet de retrouver un client. */
export const statistiques = pgTable("statistiques", {
  jour: date({ mode: "string" }).notNull(),
  type: text().notNull(),
  cle: text().notNull().default(""),
  nombre: integer().notNull().default(0),
  montantCentimes: integer("montant_centimes").notNull().default(0)
}, (t) => [primaryKey({ columns: [t.jour, t.type, t.cle] })]);
