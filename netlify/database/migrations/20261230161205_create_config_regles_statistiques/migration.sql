CREATE TABLE "config_agent" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"enseigne" text DEFAULT '' NOT NULL,
	"adresse" text DEFAULT '' NOT NULL,
	"telephone" text DEFAULT '' NOT NULL,
	"horaires" text DEFAULT '' NOT NULL,
	"site_web" text DEFAULT '' NOT NULL,
	"message_accueil" text DEFAULT '' NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"ton" text DEFAULT '' NOT NULL,
	"modele_llm" text DEFAULT '' NOT NULL,
	"voix" text DEFAULT '' NOT NULL,
	"sprite_repos" text DEFAULT '' NOT NULL,
	"sprite_parole" text DEFAULT '' NOT NULL,
	"sprite_reflexion" text DEFAULT '' NOT NULL,
	"sprite_clindoeil" text DEFAULT '' NOT NULL,
	"contexte_metier" text DEFAULT '' NOT NULL,
	"rayons_ia" jsonb,
	"univers" jsonb,
	"envies" jsonb,
	"traductions" jsonb,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "config_agent_ligne_unique" CHECK ("id" = 1)
);
--> statement-breakpoint
CREATE TABLE "regles_metier" (
	"id" serial PRIMARY KEY,
	"type" text NOT NULL,
	"titre" text NOT NULL,
	"contenu" text NOT NULL,
	"date_debut" date,
	"date_fin" date,
	"statut" text DEFAULT 'en_attente_validation' NOT NULL,
	"origine" text DEFAULT 'admin' NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "regles_metier_type" CHECK ("type" in ('permanente', 'ephemere')),
	CONSTRAINT "regles_metier_statut_connu" CHECK ("statut" in ('en_attente_validation', 'actif')),
	CONSTRAINT "regles_metier_origine" CHECK ("origine" in ('admin', 'ia')),
	CONSTRAINT "regles_metier_dates" CHECK ("type" = 'permanente' or ("date_debut" is not null and "date_fin" is not null and "date_fin" >= "date_debut"))
);
--> statement-breakpoint
CREATE TABLE "statistiques" (
	"jour" date,
	"type" text,
	"cle" text DEFAULT '',
	"nombre" integer DEFAULT 0 NOT NULL,
	"montant_centimes" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "statistiques_pkey" PRIMARY KEY("jour","type","cle")
);
--> statement-breakpoint
CREATE INDEX "regles_metier_statut" ON "regles_metier" ("statut","type");