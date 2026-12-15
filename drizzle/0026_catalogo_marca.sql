-- «Catálogo de marca» (pedido de Lucas, 15/12/2026): logo propio de las marcas (para las que no tienen en el ERP)
-- y el diseño original del catálogo, de entrada en su base. Si ya existe (por nombre), no se repite.
ALTER TABLE "marcas" ADD COLUMN IF NOT EXISTS "logo_propio" text;--> statement-breakpoint
INSERT INTO "disenos" ("base", "variante", "nombre", "origen", "de_entrada")
SELECT 'catalogo', '', 'Catálogo de marca', 'original', true
WHERE NOT EXISTS (SELECT 1 FROM "disenos" d WHERE d."nombre" = 'Catálogo de marca' AND d."origen" = 'original' AND d."base" = 'catalogo');--> statement-breakpoint
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota")
SELECT d."id", 1, '{}'::jsonb, 'Diseño aprobado (15/12/2026)'
FROM "disenos" d
WHERE d."origen" = 'original' AND d."nombre" = 'Catálogo de marca' AND d."base" = 'catalogo'
  AND NOT EXISTS (SELECT 1 FROM "disenos_versiones" v WHERE v."diseno_id" = d."id");
