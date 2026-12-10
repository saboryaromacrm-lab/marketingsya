-- «Ahorrá y festejá» (pedido de Lucas, 09/12/2026): diseño nuevo para Promos y NutriOfertas, de entrada en los dos.
-- Los de entrada de antes quedan visibles (se pueden elegir); las piezas que ya los usan siguen igual.
-- Las promos nuevas dejan de alternar entre los diseños visibles, así toman siempre el de entrada (se cambia en Diseños).
-- Si ya existe (por nombre), no se repite.
UPDATE "ajustes" SET "valor" = jsonb_set("valor"::jsonb, '{promo}', 'false'::jsonb)::text, "actualizado_en" = now()
WHERE "clave" = 'disenos_alternar' AND jsonb_typeof("valor"::jsonb) = 'object'
  AND NOT EXISTS (SELECT 1 FROM "disenos" WHERE "nombre" = 'Ahorrá y festejá' AND "origen" = 'original');--> statement-breakpoint
INSERT INTO "ajustes" ("clave", "valor")
SELECT 'disenos_alternar', '{"carrusel":false,"promo":false}'
WHERE NOT EXISTS (SELECT 1 FROM "ajustes" WHERE "clave" = 'disenos_alternar')
  AND NOT EXISTS (SELECT 1 FROM "disenos" WHERE "nombre" = 'Ahorrá y festejá' AND "origen" = 'original');--> statement-breakpoint
UPDATE "disenos" SET "de_entrada" = false
WHERE "base" IN ('nutriofertas', 'promo') AND "de_entrada"
  AND NOT EXISTS (SELECT 1 FROM "disenos" WHERE "nombre" = 'Ahorrá y festejá' AND "origen" = 'original');--> statement-breakpoint
INSERT INTO "disenos" ("base", "variante", "nombre", "origen", "de_entrada")
SELECT x.base, x.variante, 'Ahorrá y festejá', 'original', true
FROM (VALUES ('nutriofertas', ''), ('promo', '1')) AS x(base, variante)
WHERE NOT EXISTS (SELECT 1 FROM "disenos" d WHERE d."nombre" = 'Ahorrá y festejá' AND d."origen" = 'original' AND d."base" = x.base);--> statement-breakpoint
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota")
SELECT d."id", 1, '{"forma":"fiesta"}'::jsonb, 'Diseño aprobado (09/12/2026)'
FROM "disenos" d
WHERE d."origen" = 'original' AND d."nombre" = 'Ahorrá y festejá'
  AND NOT EXISTS (SELECT 1 FROM "disenos_versiones" v WHERE v."diseno_id" = d."id");
