CREATE TABLE "capturas_ia" (
	"id" serial PRIMARY KEY NOT NULL,
	"modo" text NOT NULL,
	"diseno_origen" integer,
	"archivos" jsonb NOT NULL,
	"pedido" text DEFAULT '' NOT NULL,
	"estado" text NOT NULL,
	"error" text,
	"diseno_id" integer,
	"explicacion" text DEFAULT '' NOT NULL,
	"avisos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"costo" numeric(12, 6) DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"terminado_en" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "capturas_ia" ADD CONSTRAINT "capturas_ia_diseno_origen_disenos_id_fk" FOREIGN KEY ("diseno_origen") REFERENCES "public"."disenos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capturas_ia" ADD CONSTRAINT "capturas_ia_diseno_id_disenos_id_fk" FOREIGN KEY ("diseno_id") REFERENCES "public"."disenos"("id") ON DELETE set null ON UPDATE no action;