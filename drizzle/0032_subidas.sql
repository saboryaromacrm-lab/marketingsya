-- Subidas propias (28/12/2026, pedido de Lucas: «subir videos y fotos que no son de nuestra app, pero usar la app para subirlas
-- y que quede registro de todo»). Cada subida es una foto suelta, un carrusel (hasta 10 fotos y videos), un reel o historias.
-- Los archivos se guardan para siempre en la versión preparada (JPEG y video 1080p); lo publicado no se puede borrar.
CREATE TABLE IF NOT EXISTS "subidas" (
  "id" serial PRIMARY KEY NOT NULL,
  "titulo" text NOT NULL,
  "tipo" text NOT NULL DEFAULT 'carrusel',
  "forma" text NOT NULL DEFAULT '4:5',
  "texto" text,
  "texto_alt" text,
  "productos" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "creado_en" timestamp with time zone NOT NULL DEFAULT now(),
  "actualizado_en" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subida_archivos" (
  "id" serial PRIMARY KEY NOT NULL,
  "subida_id" integer NOT NULL REFERENCES "subidas"("id") ON DELETE CASCADE,
  "orden" integer NOT NULL DEFAULT 0,
  "clase" text NOT NULL,
  "nombre" text NOT NULL,
  "video_id" integer,
  "estado" text NOT NULL,
  "avance" integer NOT NULL DEFAULT 0,
  "error" text,
  "tamano" bigint NOT NULL DEFAULT 0,
  "recibido" bigint NOT NULL DEFAULT 0,
  "temporal" text,
  "archivo" text,
  "miniatura" text,
  "peso" bigint,
  "ancho" integer,
  "alto" integer,
  "duracion" numeric(8, 2),
  "con_audio" boolean NOT NULL DEFAULT false,
  "acomodo" text NOT NULL DEFAULT 'desenfoque',
  "creado_en" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subida_archivos_subida" ON "subida_archivos" ("subida_id", "orden");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subida_archivos_estado" ON "subida_archivos" ("estado");
