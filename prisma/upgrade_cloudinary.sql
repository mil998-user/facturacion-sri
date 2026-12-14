-- ============================================================================
-- MIGRACIÓN SEGURA POSTGRESQL (IDEMPOTENTE) PARA VPS - LOJAFAC SRI
-- Agrega configuración de Cloudinary para almacenamiento multimedia en nube
-- ============================================================================

ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryCloudName" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryApiKey" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryApiSecret" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryFolder" TEXT NOT NULL DEFAULT 'lojafac-sri';
