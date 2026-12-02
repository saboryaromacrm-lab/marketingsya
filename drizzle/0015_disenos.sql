CREATE TABLE "disenos" (
	"id" serial PRIMARY KEY NOT NULL,
	"base" text NOT NULL,
	"variante" text DEFAULT '' NOT NULL,
	"nombre" text NOT NULL,
	"origen" text NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL,
	"de_entrada" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"copiado_de" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "disenos_versiones" (
	"diseno_id" integer NOT NULL,
	"numero" integer NOT NULL,
	"ajustes" jsonb NOT NULL,
	"nota" text DEFAULT '' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "disenos_versiones_diseno_id_numero_pk" PRIMARY KEY("diseno_id","numero")
);
--> statement-breakpoint
ALTER TABLE "carruseles" ADD COLUMN "diseno_id" integer;--> statement-breakpoint
ALTER TABLE "carruseles" ADD COLUMN "diseno_version" integer;--> statement-breakpoint
ALTER TABLE "promos" ADD COLUMN "diseno_id" integer;--> statement-breakpoint
ALTER TABLE "promos" ADD COLUMN "diseno_version" integer;--> statement-breakpoint
ALTER TABLE "disenos_versiones" ADD CONSTRAINT "disenos_versiones_diseno_id_disenos_id_fk" FOREIGN KEY ("diseno_id") REFERENCES "public"."disenos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "disenos_de_entrada" ON "disenos" USING btree ("base") WHERE "disenos"."de_entrada";--> statement-breakpoint
ALTER TABLE "carruseles" ADD CONSTRAINT "carruseles_diseno_id_disenos_id_fk" FOREIGN KEY ("diseno_id") REFERENCES "public"."disenos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promos" ADD CONSTRAINT "promos_diseno_id_disenos_id_fk" FOREIGN KEY ("diseno_id") REFERENCES "public"."disenos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Los diseños aprobados, como originales protegidos (de entrada cada uno en su base; en promos, el del logo en círculo)
INSERT INTO "disenos" ("base", "variante", "nombre", "origen", "de_entrada") VALUES
	('nutriofertas', '', 'NutriOfertas', 'original', true),
	('lanzamiento', '', 'Lanzamiento', 'original', true),
	('recetas', '', 'Recetas', 'original', true),
	('promo', '1', 'Logo en círculo', 'original', true),
	('promo', '2', 'Cinta verde', 'original', false);--> statement-breakpoint
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota") SELECT "id", 1, '{}'::jsonb, 'Diseño aprobado' FROM "disenos";--> statement-breakpoint
-- Las piezas que ya existen quedan con el original de su estilo
UPDATE "carruseles" c SET "diseno_id" = d."id" FROM "disenos" d WHERE d."base" = c."estilo" AND d."origen" = 'original';--> statement-breakpoint
UPDATE "promos" p SET "diseno_id" = d."id" FROM "disenos" d WHERE d."base" = 'promo' AND d."variante" = p."diseno" AND d."origen" = 'original';
