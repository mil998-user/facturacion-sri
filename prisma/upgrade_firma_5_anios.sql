-- ============================================================================
-- MIGRACIÓN SEGURA POSTGRESQL (IDEMPOTENTE) PARA VPS - LOJAFAC SRI
-- Agrega vigencias de 4 y 5 años para Firma Electrónica (Natural y Jurídica)
-- ============================================================================

ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural4Y" DOUBLE PRECISION NOT NULL DEFAULT 70.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural5Y" DOUBLE PRECISION NOT NULL DEFAULT 85.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica4Y" DOUBLE PRECISION NOT NULL DEFAULT 95.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica5Y" DOUBLE PRECISION NOT NULL DEFAULT 115.0;
