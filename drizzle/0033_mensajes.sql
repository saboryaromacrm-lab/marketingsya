-- Centro de mensajes (28/12/2026, pedido de Lucas: «un centro de mensajes donde me lleguen los mensajes de Instagram y Facebook»).
-- Los mensajes directos y los comentarios de los posteos llegan por los avisos de Meta (webhooks) y se guardan para siempre.
-- Cada persona es un contacto (con sus etiquetas y su nota); cada charla es la de mensajes directos o un comentario con sus respuestas.
CREATE TABLE IF NOT EXISTS "contactos" (
  "id" serial PRIMARY KEY NOT NULL,
  "red" text NOT NULL,
  "externo" text NOT NULL,
  "nombre" text NOT NULL DEFAULT '',
  "usuario" text,
  "foto" text,
  "perfil_en" timestamp with time zone,
  "etiquetas" integer[] NOT NULL DEFAULT '{}',
  "nota" text NOT NULL DEFAULT '',
  "creado_en" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contactos_red_externo" ON "contactos" ("red", "externo");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "charlas" (
  "id" serial PRIMARY KEY NOT NULL,
  "red" text NOT NULL,
  "tipo" text NOT NULL,
  "externo" text NOT NULL,
  "contacto_id" integer NOT NULL REFERENCES "contactos"("id") ON DELETE CASCADE,
  "posteo" jsonb,
  "ultimo_en" timestamp with time zone NOT NULL DEFAULT now(),
  "ultimo_texto" text NOT NULL DEFAULT '',
  "ultimo_cliente_en" timestamp with time zone,
  "no_leidos" integer NOT NULL DEFAULT 0,
  "archivada" boolean NOT NULL DEFAULT false,
  "privado_en" timestamp with time zone,
  "actualizado_en" timestamp with time zone NOT NULL DEFAULT now(),
  "creado_en" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "charlas_red_tipo_externo" ON "charlas" ("red", "tipo", "externo");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "charlas_lista" ON "charlas" ("archivada", "ultimo_en" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "charlas_contacto" ON "charlas" ("contacto_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mensajes" (
  "id" serial PRIMARY KEY NOT NULL,
  "charla_id" integer NOT NULL REFERENCES "charlas"("id") ON DELETE CASCADE,
  "externo" text,
  "autor" text NOT NULL,
  "texto" text NOT NULL DEFAULT '',
  "adjuntos" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "de" text,
  "estado" text NOT NULL DEFAULT 'visible',
  "creado_en" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mensajes_charla_externo" ON "mensajes" ("charla_id", "externo");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mensajes_charla_creado" ON "mensajes" ("charla_id", "creado_en");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mensajes_texto_trgm" ON "mensajes" USING gin ("texto" gin_trgm_ops);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "etiquetas" (
  "id" serial PRIMARY KEY NOT NULL,
  "nombre" text NOT NULL,
  "color" text NOT NULL,
  "orden" integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
INSERT INTO "etiquetas" ("nombre", "color", "orden")
SELECT * FROM (VALUES ('Mayorista', 'azul', 0), ('Pedido', 'naranja', 1), ('Consulta', 'verde', 2), ('Reclamo', 'rojo', 3)) AS v
WHERE NOT EXISTS (SELECT 1 FROM "etiquetas");
