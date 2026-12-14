-- ============================================================================
-- MIGRACIÓN SEGURA POSTGRESQL (IDEMPOTENTE) PARA VPS - LOJAFAC SRI
-- Agrega foto de cédula (frontal y posterior) en solicitudes de Firma Electrónica
-- ============================================================================

ALTER TABLE "SignatureOrder" ADD COLUMN IF NOT EXISTS "cedulaFrontalBase64" TEXT;
ALTER TABLE "SignatureOrder" ADD COLUMN IF NOT EXISTS "cedulaPosteriorBase64" TEXT;
