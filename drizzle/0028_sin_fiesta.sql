-- «Ahorrá y festejá» se borra del todo (pedido de Lucas, 15/12/2026: «esto es horrible, eliminalo»), en NutriOfertas y Promos.
-- Sus piezas pasan a los diseños de Hojas («NutriOfertas hojas» y «Promo hojas 1»), que vuelven a ser los de entrada.
-- Lo publicado sigue en Instagram y Facebook; si se vuelve a exportar, sale con el diseño de Hojas.
CREATE TEMP TABLE "fiesta_borrar" AS
SELECT d."id", d."base" FROM "disenos" d
JOIN "disenos_versiones" v ON v."diseno_id" = d."id"
WHERE v."ajustes"->>'forma' = 'fiesta'
GROUP BY d."id", d."base";--> statement-breakpoint
CREATE TEMP TABLE "fiesta_reemplazo" AS
SELECT DISTINCT ON (d."base") d."base", d."id"
FROM "disenos" d
JOIN "disenos_versiones" v ON v."diseno_id" = d."id" AND v."numero" = d."version"
WHERE d."base" IN ('nutriofertas', 'promo') AND v."ajustes"->>'forma' = 'hojas'
  AND d."id" NOT IN (SELECT "id" FROM "fiesta_borrar")
ORDER BY d."base", (d."origen" = 'original') DESC, (d."nombre" IN ('NutriOfertas hojas', 'Promo hojas 1')) DESC, d."id";--> statement-breakpoint
UPDATE "carruseles" c SET "diseno_id" = r."id", "diseno_version" = NULL
FROM "fiesta_borrar" b, "fiesta_reemplazo" r
WHERE c."diseno_id" = b."id" AND r."base" = b."base";--> statement-breakpoint
-- El título de «Ahorrá y festejá» que quedó en las NutriOfertas (también las que ya habían cambiado de diseño)
UPDATE "carruseles" SET "datos" = jsonb_set("datos", '{portada,titulo}', '"Nutri / Ofertas"')
WHERE "estilo" = 'nutriofertas' AND "datos"->'portada'->>'titulo' = 'Ahorrá / y festejá';--> statement-breakpoint
UPDATE "promos" SET "titulo" = 'PROMOCIONES' WHERE "titulo" = 'Ahorrá / y festejá';--> statement-breakpoint
UPDATE "promos" p SET "diseno_id" = r."id", "diseno_version" = NULL
FROM "fiesta_borrar" b, "fiesta_reemplazo" r
WHERE p."diseno_id" = b."id" AND r."base" = b."base";--> statement-breakpoint
UPDATE "disenos" SET "de_entrada" = false
WHERE "de_entrada" AND "base" IN (SELECT "base" FROM "fiesta_borrar");--> statement-breakpoint
UPDATE "disenos" d SET "de_entrada" = true, "oculto" = false
FROM "fiesta_reemplazo" r
WHERE d."id" = r."id" AND r."base" IN (SELECT "base" FROM "fiesta_borrar");--> statement-breakpoint
DELETE FROM "exportaciones" WHERE "tipo" = 'diseno' AND "referencia_id" IN (SELECT "id" FROM "fiesta_borrar");--> statement-breakpoint
DELETE FROM "disenos" WHERE "id" IN (SELECT "id" FROM "fiesta_borrar");--> statement-breakpoint
DROP TABLE "fiesta_borrar";--> statement-breakpoint
DROP TABLE "fiesta_reemplazo";
