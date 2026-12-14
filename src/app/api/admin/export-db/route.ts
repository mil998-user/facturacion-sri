import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import fs from "fs";
import path from "path";

function formatVal(val: any) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return val;
  if (val instanceof Date) return `'${val.toISOString()}'`;
  return "'" + String(val).replace(/'/g, "''").replace(/\\/g, "\\\\") + "'";
}

export async function GET() {
  try {
    let sql = `-- ==============================================================
-- DUMP COMPLETO POSTGRESQL - FACTURACION SRI (LOJAFAC)
-- Fecha: ${new Date().toISOString()}
-- ==============================================================

SET statement_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET client_min_messages = warning;
SET row_security = off;

-- 1. ESTRUCTURA DE TABLAS (DDL)
-- --------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "Issuer" (
    "id" SERIAL PRIMARY KEY,
    "ruc" TEXT NOT NULL UNIQUE,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "nombreEmpresa" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "establecimiento" TEXT NOT NULL DEFAULT '001',
    "puntoEmision" TEXT NOT NULL DEFAULT '001',
    "obligadoContabilidad" BOOLEAN NOT NULL DEFAULT false,
    "regimen" TEXT NOT NULL DEFAULT 'REGIMEN GENERAL',
    "ambiente" INTEGER NOT NULL DEFAULT 1,
    "firmaElectronica" TEXT,
    "codigoSri" TEXT,
    "startSecuencial" TEXT NOT NULL DEFAULT '000000001',
    "password" TEXT NOT NULL DEFAULT '123456',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "planType" TEXT NOT NULL DEFAULT 'MONTHLY',
    "monthlyFee" DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "subscriptionEnds" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logo" TEXT,
    "apiKey" TEXT UNIQUE,
    "apiKeyCreatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "SystemConfig" (
    "id" SERIAL PRIMARY KEY,
    "adminPassword" TEXT NOT NULL DEFAULT '1104759574.1998',
    "adminWhatsapp" TEXT NOT NULL DEFAULT '593999999999',
    "bankAccounts" TEXT NOT NULL,
    "defaultBalance" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "systemName" TEXT NOT NULL DEFAULT 'Lojafac',
    "pageTitle" TEXT NOT NULL DEFAULT 'Lojafac - Facturación Electrónica Ecuador',
    "systemLogo" TEXT,
    "systemFavicon" TEXT,
    "loginTitle" TEXT NOT NULL DEFAULT 'Lojafac',
    "loginSubtitle" TEXT NOT NULL,
    "metaDescription" TEXT,
    "metaKeywords" TEXT,
    "pricePerInvoice" DOUBLE PRECISION NOT NULL DEFAULT 0.10,
    "monthlyPlanFee" DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "BankAccount" (
    "id" SERIAL PRIMARY KEY,
    "banco" TEXT NOT NULL,
    "tipoCuenta" TEXT NOT NULL,
    "numeroCuenta" TEXT NOT NULL,
    "titular" TEXT NOT NULL,
    "identificacionTitular" TEXT,
    "qrCode" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Client" (
    "id" SERIAL PRIMARY KEY,
    "nombres" TEXT NOT NULL,
    "tipoIdentificacion" TEXT NOT NULL,
    "identificacion" TEXT NOT NULL UNIQUE,
    "direccion" TEXT NOT NULL,
    "mail" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "telefono" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "IssuerClient" (
    "id" SERIAL PRIMARY KEY,
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE,
    "clientId" INTEGER NOT NULL REFERENCES "Client"("id") ON DELETE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IssuerClient_issuerId_clientId_key" UNIQUE ("issuerId", "clientId")
);

CREATE TABLE IF NOT EXISTS "Product" (
    "id" SERIAL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "codigoPrincipal" TEXT NOT NULL,
    "descripcion" TEXT,
    "precio" DOUBLE PRECISION NOT NULL,
    "iva" DOUBLE PRECISION NOT NULL DEFAULT 12.0,
    "imagen" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuerId" INTEGER REFERENCES "Issuer"("id") ON DELETE CASCADE,
    CONSTRAINT "Product_issuerId_codigoPrincipal_key" UNIQUE ("issuerId", "codigoPrincipal")
);

CREATE TABLE IF NOT EXISTS "EmissionPoint" (
    "id" SERIAL PRIMARY KEY,
    "establecimiento" TEXT NOT NULL DEFAULT '001',
    "puntoEmision" TEXT NOT NULL DEFAULT '001',
    "nombre" TEXT NOT NULL,
    "username" TEXT UNIQUE,
    "password" TEXT,
    "secuencialInicio" TEXT NOT NULL DEFAULT '000000001',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE,
    CONSTRAINT "EmissionPoint_issuerId_establecimiento_puntoEmision_key" UNIQUE ("issuerId", "establecimiento", "puntoEmision")
);

CREATE TABLE IF NOT EXISTS "Invoice" (
    "id" SERIAL PRIMARY KEY,
    "secuencial" TEXT NOT NULL,
    "establecimiento" TEXT NOT NULL DEFAULT '001',
    "puntoEmision" TEXT NOT NULL DEFAULT '001',
    "claveAcceso" TEXT UNIQUE,
    "xmlNoFirmado" TEXT,
    "xmlAutorizado" TEXT,
    "pdfRIDE" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'CREADA',
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "tipoAmbiente" INTEGER NOT NULL DEFAULT 1,
    "subtotal0" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "subtotalIva" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "valorIva" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "total" DOUBLE PRECISION NOT NULL,
    "formaPago" TEXT NOT NULL DEFAULT '01',
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clientId" INTEGER NOT NULL REFERENCES "Client"("id"),
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id"),
    "emissionPointId" INTEGER REFERENCES "EmissionPoint"("id")
);

CREATE TABLE IF NOT EXISTS "InvoiceItem" (
    "id" SERIAL PRIMARY KEY,
    "cantidad" DOUBLE PRECISION NOT NULL,
    "precioUnitario" DOUBLE PRECISION NOT NULL,
    "descuento" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "total" DOUBLE PRECISION NOT NULL,
    "notaExtra1" TEXT,
    "notaExtra2" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invoiceId" INTEGER NOT NULL REFERENCES "Invoice"("id") ON DELETE CASCADE,
    "productId" INTEGER NOT NULL REFERENCES "Product"("id")
);

CREATE TABLE IF NOT EXISTS "PaymentRequest" (
    "id" SERIAL PRIMARY KEY,
    "ruc" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "monto" DOUBLE PRECISION NOT NULL,
    "tipo" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "bancoDestino" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "fechaSolicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaProcesado" TIMESTAMP(3),
    "issuerId" INTEGER NOT NULL REFERENCES "Issuer"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "Invoice_issuerId_fechaEmision_idx" ON "Invoice"("issuerId", "fechaEmision");
CREATE INDEX IF NOT EXISTS "Invoice_issuerId_estado_idx" ON "Invoice"("issuerId", "estado");
CREATE INDEX IF NOT EXISTS "Invoice_issuerId_puntoEmision_idx" ON "Invoice"("issuerId", "puntoEmision");
CREATE INDEX IF NOT EXISTS "Invoice_clientId_idx" ON "Invoice"("clientId");
CREATE INDEX IF NOT EXISTS "Invoice_secuencial_idx" ON "Invoice"("secuencial");

-- 2. DATOS DE TABLAS (DML)
-- --------------------------------------------------------------
`;

    // Fetch data de Neon PostgreSQL
    const issuers = await db.issuer.findMany();
    if (issuers.length > 0) {
      sql += `-- Emisores\n`;
      for (const r of issuers) {
        sql += `INSERT INTO "Issuer" ("id", "ruc", "nombres", "apellidos", "nombreEmpresa", "razonSocial", "direccion", "email", "celular", "establecimiento", "puntoEmision", "obligadoContabilidad", "regimen", "ambiente", "firmaElectronica", "codigoSri", "startSecuencial", "password", "status", "planType", "monthlyFee", "balance", "subscriptionEnds", "logo", "apiKey", "apiKeyCreatedAt", "createdAt", "updatedAt") VALUES (${r.id}, ${formatVal(r.ruc)}, ${formatVal(r.nombres)}, ${formatVal(r.apellidos)}, ${formatVal(r.nombreEmpresa)}, ${formatVal(r.razonSocial)}, ${formatVal(r.direccion)}, ${formatVal(r.email)}, ${formatVal(r.celular)}, ${formatVal(r.establecimiento)}, ${formatVal(r.puntoEmision)}, ${formatVal(r.obligadoContabilidad)}, ${formatVal(r.regimen)}, ${r.ambiente}, ${formatVal(r.firmaElectronica)}, ${formatVal(r.codigoSri)}, ${formatVal(r.startSecuencial)}, ${formatVal(r.password)}, ${formatVal(r.status)}, ${formatVal(r.planType)}, ${r.monthlyFee}, ${r.balance}, ${formatVal(r.subscriptionEnds)}, ${formatVal(r.logo)}, ${formatVal(r.apiKey)}, ${formatVal(r.apiKeyCreatedAt)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}) ON CONFLICT ("id") DO UPDATE SET "ruc"=EXCLUDED."ruc", "razonSocial"=EXCLUDED."razonSocial", "firmaElectronica"=EXCLUDED."firmaElectronica", "codigoSri"=EXCLUDED."codigoSri", "startSecuencial"=EXCLUDED."startSecuencial";\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"Issuer"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "Issuer"));\n\n`;
    }

    const configs = await db.systemConfig.findMany();
    if (configs.length > 0) {
      sql += `-- SystemConfig\n`;
      for (const r of configs) {
        sql += `INSERT INTO "SystemConfig" ("id", "adminPassword", "adminWhatsapp", "bankAccounts", "defaultBalance", "systemName", "pageTitle", "systemLogo", "systemFavicon", "loginTitle", "loginSubtitle", "metaDescription", "metaKeywords", "pricePerInvoice", "monthlyPlanFee", "createdAt", "updatedAt") VALUES (${r.id}, ${formatVal(r.adminPassword)}, ${formatVal(r.adminWhatsapp)}, ${formatVal(r.bankAccounts)}, ${r.defaultBalance}, ${formatVal(r.systemName)}, ${formatVal(r.pageTitle)}, ${formatVal(r.systemLogo)}, ${formatVal(r.systemFavicon)}, ${formatVal(r.loginTitle)}, ${formatVal(r.loginSubtitle)}, ${formatVal(r.metaDescription)}, ${formatVal(r.metaKeywords)}, ${r.pricePerInvoice}, ${r.monthlyPlanFee}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"SystemConfig"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "SystemConfig"));\n\n`;
    }

    const banks = await db.bankAccount.findMany();
    if (banks.length > 0) {
      sql += `-- BankAccount\n`;
      for (const r of banks) {
        sql += `INSERT INTO "BankAccount" ("id", "banco", "tipoCuenta", "numeroCuenta", "titular", "identificacionTitular", "qrCode", "activo", "createdAt", "updatedAt") VALUES (${r.id}, ${formatVal(r.banco)}, ${formatVal(r.tipoCuenta)}, ${formatVal(r.numeroCuenta)}, ${formatVal(r.titular)}, ${formatVal(r.identificacionTitular)}, ${formatVal(r.qrCode)}, ${formatVal(r.activo)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"BankAccount"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "BankAccount"));\n\n`;
    }

    const clients = await db.client.findMany();
    if (clients.length > 0) {
      sql += `-- Clientes\n`;
      for (const r of clients) {
        sql += `INSERT INTO "Client" ("id", "nombres", "tipoIdentificacion", "identificacion", "direccion", "mail", "celular", "telefono", "createdAt", "updatedAt") VALUES (${r.id}, ${formatVal(r.nombres)}, ${formatVal(r.tipoIdentificacion)}, ${formatVal(r.identificacion)}, ${formatVal(r.direccion)}, ${formatVal(r.mail)}, ${formatVal(r.celular)}, ${formatVal(r.telefono)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"Client"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "Client"));\n\n`;
    }

    const issuerClients = await db.issuerClient.findMany();
    if (issuerClients.length > 0) {
      sql += `-- IssuerClient\n`;
      for (const r of issuerClients) {
        sql += `INSERT INTO "IssuerClient" ("id", "issuerId", "clientId", "createdAt") VALUES (${r.id}, ${r.issuerId}, ${r.clientId}, ${formatVal(r.createdAt)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"IssuerClient"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "IssuerClient"));\n\n`;
    }

    const products = await db.product.findMany();
    if (products.length > 0) {
      sql += `-- Productos\n`;
      for (const r of products) {
        sql += `INSERT INTO "Product" ("id", "nombre", "codigoPrincipal", "descripcion", "precio", "iva", "imagen", "createdAt", "updatedAt", "issuerId") VALUES (${r.id}, ${formatVal(r.nombre)}, ${formatVal(r.codigoPrincipal)}, ${formatVal(r.descripcion)}, ${r.precio}, ${r.iva}, ${formatVal(r.imagen)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}, ${formatVal(r.issuerId)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"Product"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "Product"));\n\n`;
    }

    const eps = await db.emissionPoint.findMany();
    if (eps.length > 0) {
      sql += `-- EmissionPoints\n`;
      for (const r of eps) {
        sql += `INSERT INTO "EmissionPoint" ("id", "establecimiento", "puntoEmision", "nombre", "username", "password", "secuencialInicio", "activo", "createdAt", "updatedAt", "issuerId") VALUES (${r.id}, ${formatVal(r.establecimiento)}, ${formatVal(r.puntoEmision)}, ${formatVal(r.nombre)}, ${formatVal(r.username)}, ${formatVal(r.password)}, ${formatVal(r.secuencialInicio)}, ${formatVal(r.activo)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}, ${r.issuerId}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"EmissionPoint"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "EmissionPoint"));\n\n`;
    }

    const invoices = await db.invoice.findMany();
    if (invoices.length > 0) {
      sql += `-- Facturas\n`;
      for (const r of invoices) {
        sql += `INSERT INTO "Invoice" ("id", "secuencial", "establecimiento", "puntoEmision", "claveAcceso", "xmlNoFirmado", "xmlAutorizado", "pdfRIDE", "estado", "fechaEmision", "tipoAmbiente", "subtotal0", "subtotalIva", "valorIva", "total", "formaPago", "observaciones", "createdAt", "updatedAt", "clientId", "issuerId", "emissionPointId") VALUES (${r.id}, ${formatVal(r.secuencial)}, ${formatVal(r.establecimiento)}, ${formatVal(r.puntoEmision)}, ${formatVal(r.claveAcceso)}, ${formatVal(r.xmlNoFirmado)}, ${formatVal(r.xmlAutorizado)}, ${formatVal(r.pdfRIDE)}, ${formatVal(r.estado)}, ${formatVal(r.fechaEmision)}, ${r.tipoAmbiente}, ${r.subtotal0}, ${r.subtotalIva}, ${r.valorIva}, ${r.total}, ${formatVal(r.formaPago)}, ${formatVal(r.observaciones)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}, ${r.clientId}, ${r.issuerId}, ${formatVal(r.emissionPointId)}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"Invoice"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "Invoice"));\n\n`;
    }

    const invoiceItems = await db.invoiceItem.findMany();
    if (invoiceItems.length > 0) {
      sql += `-- InvoiceItems\n`;
      for (const r of invoiceItems) {
        sql += `INSERT INTO "InvoiceItem" ("id", "cantidad", "precioUnitario", "descuento", "total", "notaExtra1", "notaExtra2", "createdAt", "updatedAt", "invoiceId", "productId") VALUES (${r.id}, ${r.cantidad}, ${r.precioUnitario}, ${r.descuento}, ${r.total}, ${formatVal(r.notaExtra1)}, ${formatVal(r.notaExtra2)}, ${formatVal(r.createdAt)}, ${formatVal(r.updatedAt)}, ${r.invoiceId}, ${r.productId}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"InvoiceItem"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "InvoiceItem"));\n\n`;
    }

    const paymentRequests = await db.paymentRequest.findMany();
    if (paymentRequests.length > 0) {
      sql += `-- PaymentRequests\n`;
      for (const r of paymentRequests) {
        sql += `INSERT INTO "PaymentRequest" ("id", "ruc", "razonSocial", "monto", "tipo", "referencia", "bancoDestino", "estado", "fechaSolicitud", "fechaProcesado", "issuerId") VALUES (${r.id}, ${formatVal(r.ruc)}, ${formatVal(r.razonSocial)}, ${r.monto}, ${formatVal(r.tipo)}, ${formatVal(r.referencia)}, ${formatVal(r.bancoDestino)}, ${formatVal(r.estado)}, ${formatVal(r.fechaSolicitud)}, ${formatVal(r.fechaProcesado)}, ${r.issuerId}) ON CONFLICT ("id") DO NOTHING;\n`;
      }
      sql += `SELECT setval(pg_get_serial_sequence('"PaymentRequest"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "PaymentRequest"));\n\n`;
    }

    // Si también existe SQLite local, exportar lo que tenga para no perder nada
    const sqlitePath = path.join(process.cwd(), "prisma", "dev.db");
    if (fs.existsSync(sqlitePath)) {
      sql += `-- (Nota: Base de datos SQLite 'prisma/dev.db' preservada como respaldo local)\n`;
    }

    // Guardar archivo .sql físico en el proyecto
    const diskPath = path.join(process.cwd(), "backup_facturacion_sri.sql");
    fs.writeFileSync(diskPath, sql, "utf8");

    return new Response(sql, {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": 'attachment; filename="backup_facturacion_sri.sql"',
      },
    });
  } catch (error: any) {
    console.error("Error al exportar base de datos:", error);
    return NextResponse.json({ error: error.message || "Error al exportar base de datos" }, { status: 500 });
  }
}
