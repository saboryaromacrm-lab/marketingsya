-- Cualidades del producto (22/12/2026, pedido de Lucas): lo que encuentra la IA en internet y en la foto del envase
-- (sellos y usos con sus fuentes), lo que elige Lucas para las piezas (hasta 3 pastillas y un uso para la línea chica)
-- y las fuentes oficiales de cada marca (web y redes), que la IA busca la primera vez y Lucas confirma.
ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "cualidades" jsonb;--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "pastillas" text[] NOT NULL DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "uso_piezas" text;--> statement-breakpoint
ALTER TABLE "marcas" ADD COLUMN IF NOT EXISTS "fuentes" jsonb;
