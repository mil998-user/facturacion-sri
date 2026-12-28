-- ============================================================================
-- MIGRACIÓN CONSOLIDADA DE PRODUCCIÓN (100% IDEMPOTENTE / NO BORRA DATOS)
-- Proyecto: Facturación Electrónica SRI (Lojafac)
-- Incluye TODAS las tablas y columnas nuevas hasta la versión actual:
--   1. Planes Dinámicos (BillingPlan) y créditos/cupos en Issuer
--   2. Precios de Firma Electrónica (1 a 5 años, Natural y Jurídica)
--   3. Multi-Establecimiento con configuración completa de Emisor
--   4. Solicitudes de Firma Electrónica + Cédula frontal/posterior + Comprobante
--   5. Configuración de Cloudinary para almacenamiento multimedia
-- ============================================================================

-- 1. Nuevas columnas en "Issuer"
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "planName" TEXT;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "invoiceCredits" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "unlimitedInvoices" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Issuer" ADD COLUMN IF NOT EXISTS "allowMultiEstablishment" BOOLEAN NOT NULL DEFAULT false;

-- 2. Nuevas columnas en "SystemConfig" (Planes, Firma 1-5 años y Cloudinary)
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "packagePlanInvoices" INTEGER NOT NULL DEFAULT 200;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural1Y" DOUBLE PRECISION NOT NULL DEFAULT 25.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural2Y" DOUBLE PRECISION NOT NULL DEFAULT 40.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural3Y" DOUBLE PRECISION NOT NULL DEFAULT 55.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural4Y" DOUBLE PRECISION NOT NULL DEFAULT 70.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceNatural5Y" DOUBLE PRECISION NOT NULL DEFAULT 85.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica1Y" DOUBLE PRECISION NOT NULL DEFAULT 35.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica2Y" DOUBLE PRECISION NOT NULL DEFAULT 55.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica3Y" DOUBLE PRECISION NOT NULL DEFAULT 75.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica4Y" DOUBLE PRECISION NOT NULL DEFAULT 95.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signaturePriceJuridica5Y" DOUBLE PRECISION NOT NULL DEFAULT 115.0;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signatureIncludedMonths" INTEGER NOT NULL DEFAULT 12;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "signatureIncludedInvoices" INTEGER NOT NULL DEFAULT 200;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryCloudName" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryApiKey" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryApiSecret" TEXT;
ALTER TABLE "SystemConfig" ADD COLUMN IF NOT EXISTS "cloudinaryFolder" TEXT NOT NULL DEFAULT 'lojafac-sri';

-- 3. Nuevas columnas en "PaymentRequest"
ALTER TABLE "PaymentRequest" ADD COLUMN IF NOT EXISTS "planId" INTEGER;
ALTER TABLE "PaymentRequest" ADD COLUMN IF NOT EXISTS "planName" TEXT;

-- 4. Tabla "Establishment" (Multi-Establecimiento con configuración completa de Emisor)
CREATE TABLE IF NOT EXISTS "Establishment" (
    "id" SERIAL PRIMARY KEY,
    "codigo" TEXT NOT NULL,
    "puntoEmision" TEXT NOT NULL DEFAULT '001',
    "nombreComercial" TEXT NOT NULL,
    "razonSocial" TEXT,
    "direccion" TEXT NOT NULL,
    "direccionMatriz" TEXT,
    "email" TEXT,
    "telefono" TEXT,
    "obligadoContabilidad" BOOLEAN,
    "regimen" TEXT,
    "ambiente" INTEGER,
    "startSecuencial" TEXT NOT NULL DEFAULT '000000001',
    "logo" TEXT,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Establishment_issuerId_codigo_key" ON "Establishment"("issuerId", "codigo");

-- Asegurar columnas si "Establishment" ya existía de una migración previa
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "puntoEmision" TEXT NOT NULL DEFAULT '001';
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "razonSocial" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "direccionMatriz" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "obligadoContabilidad" BOOLEAN;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "regimen" TEXT;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "ambiente" INTEGER;
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "startSecuencial" TEXT NOT NULL DEFAULT '000000001';
ALTER TABLE "Establishment" ADD COLUMN IF NOT EXISTS "logo" TEXT;

-- 5. Vincular "EmissionPoint" con "Establishment"
ALTER TABLE "EmissionPoint" ADD COLUMN IF NOT EXISTS "establishmentId" INTEGER REFERENCES "Establishment"("id") ON DELETE SET NULL;

-- 6. Tabla "BillingPlan" (Planes Comerciales Dinámicos)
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

-- 7. Tabla "SignatureOrder" (Solicitudes de Compra de Firma Electrónica + Documentos)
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
    "cedulaFrontalBase64" TEXT,
    "cedulaPosteriorBase64" TEXT,
    "estadoPago" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "estadoFirma" TEXT NOT NULL DEFAULT 'PENDIENTE_PAGO',
    "notasAdmin" TEXT,
    "fechaSolicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaAprobacion" TIMESTAMP(3),
    "fechaEntrega" TIMESTAMP(3),
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE
);

-- Asegurar columnas si "SignatureOrder" ya existía
ALTER TABLE "SignatureOrder" ADD COLUMN IF NOT EXISTS "cedulaFrontalBase64" TEXT;
ALTER TABLE "SignatureOrder" ADD COLUMN IF NOT EXISTS "cedulaPosteriorBase64" TEXT;

-- ============================================================================
-- MÓDULO DE PROFORMAS / COTIZACIONES (v2.3.0)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "Proforma" (
  "id" SERIAL NOT NULL,
  "numero" TEXT NOT NULL,
  "clientIdentificacion" TEXT NOT NULL,
  "clientNombres" TEXT NOT NULL,
  "clientTipoIdentificacion" TEXT NOT NULL DEFAULT '05',
  "clientDireccion" TEXT NOT NULL DEFAULT 'S/N',
  "clientMail" TEXT NOT NULL DEFAULT '',
  "clientCelular" TEXT NOT NULL DEFAULT '',
  "fechaEmision" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "validezDias" INTEGER NOT NULL DEFAULT 15,
  "subtotal0" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "subtotalIva" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "valorIva" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "total" DOUBLE PRECISION NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
  "observaciones" TEXT,
  "itemsJson" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issuerId" INTEGER NOT NULL,
  CONSTRAINT "Proforma_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Proforma_issuerId_fkey" FOREIGN KEY ("issuerId") REFERENCES "Issuer"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Proforma_issuerId_fechaEmision_idx" ON "Proforma"("issuerId", "fechaEmision");
