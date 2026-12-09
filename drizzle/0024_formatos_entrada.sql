-- Formatos de entrada de Creación (pedido de Lucas, 09/12/2026): solo Carrusel e Historia, sin videos.
-- Una sola vez sobre la configuración guardada; después se cambia en Configuración › Creación.
UPDATE "ajustes"
SET "valor" = jsonb_set("valor"::jsonb, '{creacion,formatos}', '{"carrusel":true,"historia":true,"reel":false,"historiaVideo":false,"videoFeed":false}'::jsonb)::text,
    "actualizado_en" = now()
WHERE "clave" = 'configuracion' AND jsonb_typeof("valor"::jsonb -> 'creacion') = 'object';
