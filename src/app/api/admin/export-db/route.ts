import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function formatVal(val: any): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (val instanceof Date) return `'${val.toISOString()}'`;
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function buildInserts(tableName: string, rows: Record<string, any>[]): string {
  if (!rows || rows.length === 0) return `-- Tabla "${tableName}": 0 registros\n\n`;
  let out = `-- Tabla "${tableName}" (${rows.length} registros)\n`;
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(", ");
  for (const r of rows) {
    const valList = cols.map((c) => formatVal(r[c])).join(", ");
    out += `INSERT INTO "${tableName}" (${colList}) VALUES (${valList}) ON CONFLICT DO NOTHING;\n`;
  }
  out += `SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX("id") FROM "${tableName}"), 1), true);\n\n`;
  return out;
}

/**
 * GET /api/admin/export-db
 * Exporta todas las tablas y registros actuales en formato PostgreSQL (.sql) seguro e idempotente.
 */
export async function GET() {
  try {
    let sql = `-- ============================================================================\n`;
    sql += `-- RESPALDO COMPLETO POSTGRESQL - FACTURACION SRI (LOJAFAC)\n`;
    sql += `-- Fecha: ${new Date().toISOString()}\n`;
    sql += `-- Seguro e idempotente (ON CONFLICT DO NOTHING)\n`;
    sql += `-- ============================================================================\n\n`;
    sql += `SET client_encoding = 'UTF8';\nSET standard_conforming_strings = on;\n\n`;

    const tables: Array<[string, Record<string, any>[]]> = [
      ["SystemConfig", await db.systemConfig.findMany({ orderBy: { id: "asc" } })],
      ["BankAccount", await db.bankAccount.findMany({ orderBy: { id: "asc" } })],
      ["BillingPlan", await db.billingPlan.findMany({ orderBy: { id: "asc" } })],
      ["Issuer", await db.issuer.findMany({ orderBy: { id: "asc" } })],
      ["Establishment", await db.establishment.findMany({ orderBy: { id: "asc" } })],
      ["Client", await db.client.findMany({ orderBy: { id: "asc" } })],
      ["IssuerClient", await db.issuerClient.findMany({ orderBy: { id: "asc" } })],
      ["Product", await db.product.findMany({ orderBy: { id: "asc" } })],
      ["EmissionPoint", await db.emissionPoint.findMany({ orderBy: { id: "asc" } })],
      ["Invoice", await db.invoice.findMany({ orderBy: { id: "asc" } })],
      ["InvoiceItem", await db.invoiceItem.findMany({ orderBy: { id: "asc" } })],
      ["PaymentRequest", await db.paymentRequest.findMany({ orderBy: { id: "asc" } })],
      ["SignatureOrder", await db.signatureOrder.findMany({ orderBy: { id: "asc" } })],
    ];

    for (const [name, rows] of tables) {
      sql += buildInserts(name, rows);
    }

    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(sql, {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="backup_lojafac_${stamp}.sql"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/admin/export-db error:", error);
    return NextResponse.json({ error: error.message || "Error al exportar base de datos." }, { status: 500 });
  }
}
