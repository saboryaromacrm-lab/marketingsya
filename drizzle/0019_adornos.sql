CREATE TABLE "adornos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"archivo" text NOT NULL,
	"origen" text NOT NULL,
	"ancho" integer NOT NULL,
	"alto" integer NOT NULL,
	"pintable" boolean DEFAULT false NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL,
	"peso" integer DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "adornos" ("nombre", "archivo", "origen", "ancho", "alto", "pintable") VALUES
	('Rama de hojas', '/piezas/adornos/rama-hojas.svg', 'marca', 540, 272, true),
	('Hojitas', '/piezas/adornos/hojitas.svg', 'marca', 240, 92, true),
	('Ramita de olivo', '/piezas/adornos/ramita-olivo.svg', 'marca', 520, 220, true),
	('Trazo de pincel verde', '/piezas/adornos/pincel-verde.svg', 'marca', 681, 681, true),
	('Trazo de pincel lima', '/piezas/adornos/pincel-lima.svg', 'marca', 685, 671, true),
	('Mancha de acuarela', '/piezas/adornos/acuarela.svg', 'marca', 530, 390, true);
