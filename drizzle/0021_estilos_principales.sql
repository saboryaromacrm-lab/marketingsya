-- Hojas y Lanzamiento pasan a ser los diseños principales (pedido de Lucas, 04/12/2026): NutriOfertas y los
-- flyers de Promos toman la forma «hojas» y Recetas la forma «papel». Van como originales nuevos y de entrada;
-- los originales de antes quedan ocultos (se pueden volver a mostrar) y las piezas que ya los usan siguen igual.
-- Si ya existen (por nombre), no se repiten.
UPDATE "disenos" SET "de_entrada" = false, "oculto" = true
WHERE "origen" = 'original' AND "base" IN ('nutriofertas', 'recetas', 'promo')
  AND NOT EXISTS (SELECT 1 FROM "disenos" WHERE "nombre" = 'NutriOfertas hojas' AND "origen" = 'original');--> statement-breakpoint
UPDATE "disenos" SET "de_entrada" = false
WHERE "base" IN ('nutriofertas', 'recetas', 'promo') AND "de_entrada"
  AND NOT EXISTS (SELECT 1 FROM "disenos" WHERE "nombre" = 'NutriOfertas hojas' AND "origen" = 'original');--> statement-breakpoint
INSERT INTO "disenos" ("base", "variante", "nombre", "origen", "de_entrada")
SELECT x.base, x.variante, x.nombre, 'original', x.de_entrada
FROM (VALUES
  ('nutriofertas', '', 'NutriOfertas hojas', true),
  ('recetas', '', 'Recetas lanzamiento', true),
  ('promo', '1', 'Promo hojas 1', true),
  ('promo', '2', 'Promo hojas 2', false)
) AS x(base, variante, nombre, de_entrada)
WHERE NOT EXISTS (SELECT 1 FROM "disenos" d WHERE d."nombre" = x.nombre AND d."origen" = 'original');--> statement-breakpoint
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota")
SELECT d."id", 1, CASE WHEN d."base" = 'recetas' THEN '{"forma":"papel"}'::jsonb ELSE '{"forma":"hojas"}'::jsonb END, 'Diseño aprobado (04/12/2026)'
FROM "disenos" d
WHERE d."origen" = 'original' AND d."nombre" IN ('NutriOfertas hojas', 'Recetas lanzamiento', 'Promo hojas 1', 'Promo hojas 2')
  AND NOT EXISTS (SELECT 1 FROM "disenos_versiones" v WHERE v."diseno_id" = d."id");
