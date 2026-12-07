-- Medio de pago de cada fila de una promo («Pagando en efectivo», 05/12/2026): va pegado al precio en el flyer.
ALTER TABLE "promo_filas" ADD COLUMN IF NOT EXISTS "pago" text;
