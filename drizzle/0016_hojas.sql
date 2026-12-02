ALTER TABLE "productos" ADD COLUMN "frase_grande" text;--> statement-breakpoint
-- «Hojas y letra grande» (Diseños, parte 3): su diseño original, de entrada en su base
INSERT INTO "disenos" ("base", "variante", "nombre", "origen", "de_entrada") VALUES ('hojas', '', 'Hojas y letra grande', 'original', true);--> statement-breakpoint
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota") SELECT "id", 1, '{}'::jsonb, 'Diseño aprobado' FROM "disenos" WHERE "base" = 'hojas' AND "origen" = 'original';
