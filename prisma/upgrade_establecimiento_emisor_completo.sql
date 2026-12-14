-- ============================================================================
-- MIGRACIÓN SEGURA POSTGRESQL (IDEMPOTENTE) PARA VPS - LOJAFAC SRI
-- Agrega configuración completa de Emisor por cada Establecimiento
-- (Mismo RUC y misma Firma Electrónica .p12 compartida desde Issuer)
-- ============================================================================

ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "puntoEmision" TEXT NOT NULL DEFAULT '001';
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "razonSocial" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "direccionMatriz" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "obligadoContabilidad" BOOLEAN;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "regimen" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "ambiente" INTEGER;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "startSecuencial" TEXT NOT NULL DEFAULT '000000001';
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "logo" TEXT;
