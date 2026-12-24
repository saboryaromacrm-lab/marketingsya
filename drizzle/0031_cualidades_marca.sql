-- Cualidades de la marca (24/12/2026, pedido de Lucas: «las cualidades las comparten todos los productos, buscar la marca en
-- general»). La IA busca una vez lo que vale para toda la línea y lo que elige Lucas en la marca (hasta 3 pastillas y el uso)
-- lo llevan todos sus productos, salvo los que se cambiaron a mano (cualidades_propias).
ALTER TABLE "marcas" ADD COLUMN IF NOT EXISTS "cualidades" jsonb;
--> statement-breakpoint
ALTER TABLE "marcas" ADD COLUMN IF NOT EXISTS "pastillas" text[] NOT NULL DEFAULT '{}'::text[];
--> statement-breakpoint
ALTER TABLE "marcas" ADD COLUMN IF NOT EXISTS "uso_piezas" text;
--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "cualidades_propias" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- Lo que ya se eligió producto por producto queda como estaba (cambiado en ese producto)
UPDATE "productos" SET "cualidades_propias" = true
WHERE "cualidades_propias" = false AND (cardinality("pastillas") > 0 OR "uso_piezas" IS NOT NULL);
