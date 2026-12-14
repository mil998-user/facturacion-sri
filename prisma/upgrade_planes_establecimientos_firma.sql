-- ============================================================================
-- MIGRACIÓN SEGURA POSTGRESQL (IDEMPOTENTE) PARA VPS - LOJAFAC SRI
-- Agrega: Planes Dinámicos, Multi-Establecimiento y Compra de Firma Electrónica
-- ============================================================================

-- 1. Nuevas columnas en "Issuer"
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "planName" TEXT;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "invoiceCredits" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "unlimitedInvoices" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "allowMultiEstablishment" BOOLEAN NOT NULL DEFAULT false;

-- 2. Nuevas columnas en "SystemConfig"
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "packagePlanInvoices" INTEGER NOT NULL DEFAULT 200;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural1Y" DOUBLE PRECISION NOT NULL DEFAULT 25.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural2Y" DOUBLE PRECISION NOT NULL DEFAULT 40.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural3Y" DOUBLE PRECISION NOT NULL DEFAULT 55.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica1Y" DOUBLE PRECISION NOT NULL DEFAULT 35.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica2Y" DOUBLE PRECISION NOT NULL DEFAULT 55.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica3Y" DOUBLE PRECISION NOT NULL DEFAULT 75.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signatureIncludedMonths" INTEGER NOT NULL DEFAULT 12;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signatureIncludedInvoices" INTEGER NOT NULL DEFAULT 200;

-- 3. Nuevas columnas en "PaymentRequest"
ALTER TABLE "PaymentRequest" ADD COLUMN IF NOT EXISTS "planId" INTEGER;
ALTER TABLE "PaymentRequest" ADD COLUMN IF NOT EXISTS "planName" TEXT;

-- 4. Tabla "Establishment" (Multi-Establecimiento)
CREATE TABLE IF NOT EXISTS "Establishment" (
    "id" SERIAL PRIMARY KEY,
    "codigo" TEXT NOT NULL,
    "nombreComercial" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "telefono" TEXT,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Establishment_issuerId_codigo_key" ON "Establishment"("issuerId", "codigo");

-- 5. Vincular "EmissionPoint" con "Establishment"
ALTER TABLE "EmissionPoint" ADD COLUMN IF NOT EXISTS "establishmentId" INTEGER REFERENCES "Establishment"("id") ON DELETE SET NULL;

-- 6. Tabla "BillingPlan" (Planes Dinámicos creables por Admin)
CREATE TABLE IF NOT EXISTS "BillingPlan" (
    "id" SERIAL PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "billingType" TEXT NOT NULL DEFAULT 'PACKAGE',
    "price" DOUBLE PRECISION NOT NULL,
    "invoiceLimit" INTEGER NOT NULL DEFAULT 200,
    "isUnlimited" BOOLEAN NOT NULL DEFAULT false,
    "durationDays" INTEGER NOT NULL DEFAULT 365,
    "allowMultiEstablishment" BOOLEAN NOT NULL DEFAULT true,
    "features" TEXT NOT NULL,
    "badge" TEXT,
    "highlighted" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Tabla "SignatureOrder" (Solicitudes de Compra de Firma Electrónica)
CREATE TABLE IF NOT EXISTS "SignatureOrder" (
    "id" SERIAL PRIMARY KEY,
    "tipoPersona" TEXT NOT NULL,
    "vigenciaAnios" INTEGER NOT NULL DEFAULT 1,
    "monto" DOUBLE PRECISION NOT NULL,
    "ruc" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "nombreSolicitante" TEXT NOT NULL,
    "cedulaSolicitante" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "bancoDestino" TEXT NOT NULL,
    "referenciaPago" TEXT NOT NULL,
    "comprobanteBase64" TEXT,
    "estadoPago" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "estadoFirma" TEXT NOT NULL DEFAULT 'PENDIENTE_PAGO',
    "notasAdmin" TEXT,
    "fechaSolicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaAprobacion" TIMESTAMP(3),
    "fechaEntrega" TIMESTAMP(3),
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE
);
