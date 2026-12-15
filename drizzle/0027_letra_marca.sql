-- Letra de la marca (pedido de Lucas, 15/12/2026): Anton para títulos y precios, Roboto Condensed para los textos
-- y la cursiva Fraunces solo en los detalles. Cada diseño (originales, copias y los de IA) suma una versión nueva
-- con la letra; las versiones de antes quedan como estaban (lo exportado o publicado no cambia).
-- Si la versión actual ya está en Roboto Condensed, no se repite.
INSERT INTO "disenos_versiones" ("diseno_id", "numero", "ajustes", "nota")
SELECT d."id",
  (SELECT max(x."numero") FROM "disenos_versiones" x WHERE x."diseno_id" = d."id") + 1,
  v."ajustes" || '{"letra":"anton","letraTextos":"roboto"}'::jsonb,
  'letra de la marca: Anton y Roboto Condensed'
FROM "disenos" d
JOIN "disenos_versiones" v ON v."diseno_id" = d."id" AND v."numero" = d."version"
WHERE coalesce(v."ajustes"->>'letraTextos', '') <> 'roboto';--> statement-breakpoint
UPDATE "disenos" d SET "version" = x."numero", "actualizado_en" = now()
FROM "disenos_versiones" x
WHERE x."diseno_id" = d."id" AND x."nota" = 'letra de la marca: Anton y Roboto Condensed'
  AND x."numero" = (SELECT max(y."numero") FROM "disenos_versiones" y WHERE y."diseno_id" = d."id")
  AND d."version" <> x."numero";
