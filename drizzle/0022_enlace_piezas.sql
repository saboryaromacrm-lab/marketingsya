-- El link directo a la oferta de cada pieza (05/12/2026): a dónde lleva en la tienda y el link medible del ERP.
ALTER TABLE "carruseles" ADD COLUMN IF NOT EXISTS "enlace" jsonb;--> statement-breakpoint
ALTER TABLE "promos" ADD COLUMN IF NOT EXISTS "enlace" jsonb;
