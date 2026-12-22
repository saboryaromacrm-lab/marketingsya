-- Reintento del navegador (22/12/2026, pedido de Lucas): cuántas veces se empezó a armar cada exportación.
-- Si el servidor se reinicia (por ejemplo, al publicar una versión nueva) lo que se estaba armando se retoma solo,
-- pero no más de 3 veces: así una pieza que tumba el servidor no lo hace reiniciar sin fin.
ALTER TABLE "exportaciones" ADD COLUMN IF NOT EXISTS "intentos" integer NOT NULL DEFAULT 0;
