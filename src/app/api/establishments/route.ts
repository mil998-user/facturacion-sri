import { NextResponse } from "next/server";
import { db } from "@/lib/db";

async function getAuthenticatedIssuer(request: Request) {
  const issuerIdHeader = request.headers.get("x-issuer-id");
  if (issuerIdHeader && issuerIdHeader !== "default" && issuerIdHeader !== "null") {
    const issuer = await db.issuer.findUnique({
      where: { id: parseInt(issuerIdHeader, 10) },
    });
    if (issuer) return issuer;
  }
  return await db.issuer.findFirst({ orderBy: { id: "asc" } });
}

function canUseMultiEstablishment(issuer: {
  allowMultiEstablishment?: boolean;
  planType?: string;
}) {
  if (issuer.allowMultiEstablishment) return true;
  return ["PACKAGE", "PACKAGE_200", "UNLIMITED", "ANNUAL_SIGNATURE", "MONTHLY"].includes(
    issuer.planType || ""
  );
}

/**
 * GET /api/establishments
 * Lista todos los establecimientos del emisor activo con sus puntos de emisión y siguiente secuencial.
 * Crea automáticamente el establecimiento principal (001) si aún no existe.
 */
export async function GET(request: Request) {
  try {
    const issuer = await getAuthenticatedIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    let establishments = await db.establishment.findMany({
      where: { issuerId: issuer.id },
      orderBy: [{ esPrincipal: "desc" }, { codigo: "asc" }],
    });

    // Migración transparente: si no tiene establecimientos aún, crear el principal desde los datos del emisor
    if (establishments.length === 0) {
      const mainCode = String(issuer.establecimiento || "001").padStart(3, "0");
      const created = await db.establishment.create({
        data: {
          issuerId: issuer.id,
          codigo: mainCode,
          nombreComercial: issuer.nombreEmpresa || issuer.razonSocial || "Matriz Principal",
          direccion: issuer.direccion || "Dirección Matriz",
          telefono: issuer.celular || null,
          esPrincipal: true,
          activo: true,
        },
      });
      establishments = [created];
    }

    // Asegurar que exista al menos un punto de emisión por establecimiento y calcular secuencial real
    const enriched = await Promise.all(
      establishments.map(async (est) => {
        let points = await db.emissionPoint.findMany({
          where: {
            issuerId: issuer.id,
            establecimiento: est.codigo,
          },
          orderBy: { puntoEmision: "asc" },
        });

        if (points.length === 0) {
          const defaultPoint = await db.emissionPoint.create({
            data: {
              issuerId: issuer.id,
              establishmentId: est.id,
              establecimiento: est.codigo,
              puntoEmision: est.esPrincipal ? String(issuer.puntoEmision || "001").padStart(3, "0") : "001",
              nombre: `Caja Principal - ${est.nombreComercial}`,
              secuencialInicio: est.esPrincipal ? issuer.startSecuencial || "000000001" : "000000001",
              activo: true,
            },
          });
          points = [defaultPoint];
        } else {
          // Vincular puntos huérfanos con establishmentId si no lo tienen
          const orphans = points.filter((p) => !p.establishmentId);
          if (orphans.length > 0) {
            await db.emissionPoint.updateMany({
              where: { id: { in: orphans.map((p) => p.id) } },
              data: { establishmentId: est.id },
            });
          }
        }

        const pointsWithNextSec = await Promise.all(
          points.map(async (pt) => {
            const lastInvoice = await db.invoice.findFirst({
              where: {
                issuerId: issuer.id,
                establecimiento: pt.establecimiento,
                puntoEmision: pt.puntoEmision,
                estado: { in: ["AUTORIZADA", "RECIBIDA"] },
              },
              orderBy: { secuencial: "desc" },
            });

            let nextSecNum = parseInt(pt.secuencialInicio || "1", 10);
            if (lastInvoice) {
              nextSecNum = Math.max(parseInt(lastInvoice.secuencial, 10) + 1, nextSecNum);
            }

            return {
              ...pt,
              siguienteSecuencial: String(nextSecNum).padStart(9, "0"),
            };
          })
        );

        const invoiceCount = await db.invoice.count({
          where: {
            issuerId: issuer.id,
            establecimiento: est.codigo,
          },
        });

        return {
          ...est,
          emissionPoints: pointsWithNextSec,
          invoiceCount,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: enriched,
      allowMultiEstablishment: canUseMultiEstablishment(issuer),
    });
  } catch (error: any) {
    console.error("GET /api/establishments error:", error);
    return NextResponse.json({ error: "Error al obtener establecimientos." }, { status: 500 });
  }
}

/**
 * POST /api/establishments
 * Crea un nuevo establecimiento (sucursal) + su punto de emisión inicial 001
 */
export async function POST(request: Request) {
  try {
    const issuer = await getAuthenticatedIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    const existingCount = await db.establishment.count({ where: { issuerId: issuer.id } });
    if (existingCount >= 1 && !canUseMultiEstablishment(issuer)) {
      return NextResponse.json(
        {
          error:
            "Tu plan actual (Pago por Factura) solo incluye 1 establecimiento. Actualiza al Plan Pro ($30 / 200 facturas) o al Plan Firma Electrónica para crear múltiples establecimientos.",
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { codigo, nombreComercial, direccion, telefono, puntoEmision = "001", secuencialInicio = "000000001" } = body;

    if (!codigo || !nombreComercial || !direccion) {
      return NextResponse.json(
        { error: "Código de establecimiento (3 dígitos), nombre comercial y dirección son obligatorios." },
        { status: 400 }
      );
    }

    const estCode = String(codigo).replace(/\D/g, "").padStart(3, "0").slice(-3);
    const peCode = String(puntoEmision || "001").replace(/\D/g, "").padStart(3, "0").slice(-3);
    const seqStart = String(secuencialInicio || "1").replace(/\D/g, "").padStart(9, "0").slice(-9);

    if (estCode === "000") {
      return NextResponse.json({ error: "El código de establecimiento debe ser entre 001 y 999." }, { status: 400 });
    }

    const created = await db.$transaction(async (tx) => {
      const est = await tx.establishment.create({
        data: {
          issuerId: issuer.id,
          codigo: estCode,
          nombreComercial: String(nombreComercial).trim(),
          direccion: String(direccion).trim(),
          telefono: telefono ? String(telefono).trim() : null,
          esPrincipal: existingCount === 0,
          activo: true,
        },
      });

      const pt = await tx.emissionPoint.upsert({
        where: {
          issuerId_establecimiento_puntoEmision: {
            issuerId: issuer.id,
            establecimiento: estCode,
            puntoEmision: peCode,
          },
        },
        update: {
          establishmentId: est.id,
          activo: true,
        },
        create: {
          issuerId: issuer.id,
          establishmentId: est.id,
          establecimiento: estCode,
          puntoEmision: peCode,
          nombre: `Caja ${peCode} - ${String(nombreComercial).trim()}`,
          secuencialInicio: seqStart,
          activo: true,
        },
      });

      return { ...est, emissionPoints: [{ ...pt, siguienteSecuencial: seqStart }], invoiceCount: 0 };
    });

    return NextResponse.json({ success: true, data: created });
  } catch (error: any) {
    console.error("POST /api/establishments error:", error);
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Ya existe un establecimiento con ese código (ej. 002)." }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || "Error al crear establecimiento." }, { status: 500 });
  }
}

/**
 * PUT /api/establishments
 * Actualiza un establecimiento existente
 */
export async function PUT(request: Request) {
  try {
    const issuer = await getAuthenticatedIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    const body = await request.json();
    const { id, nombreComercial, direccion, telefono, activo } = body;
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del establecimiento." }, { status: 400 });
    }

    const existing = await db.establishment.findFirst({
      where: { id: parseInt(id, 10), issuerId: issuer.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Establecimiento no encontrado." }, { status: 404 });
    }

    const updated = await db.establishment.update({
      where: { id: existing.id },
      data: {
        ...(nombreComercial !== undefined ? { nombreComercial: String(nombreComercial).trim() } : {}),
        ...(direccion !== undefined ? { direccion: String(direccion).trim() } : {}),
        ...(telefono !== undefined ? { telefono: telefono ? String(telefono).trim() : null } : {}),
        ...(activo !== undefined && !existing.esPrincipal ? { activo: Boolean(activo) } : {}),
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("PUT /api/establishments error:", error);
    return NextResponse.json({ error: "Error al actualizar establecimiento." }, { status: 500 });
  }
}

/**
 * DELETE /api/establishments?id=X
 */
export async function DELETE(request: Request) {
  try {
    const issuer = await getAuthenticatedIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del establecimiento." }, { status: 400 });
    }

    const existing = await db.establishment.findFirst({
      where: { id: parseInt(id, 10), issuerId: issuer.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Establecimiento no encontrado." }, { status: 404 });
    }
    if (existing.esPrincipal) {
      return NextResponse.json({ error: "No puedes eliminar el establecimiento principal." }, { status: 400 });
    }

    const invoicesCount = await db.invoice.count({
      where: { issuerId: issuer.id, establecimiento: existing.codigo },
    });

    if (invoicesCount > 0) {
      await db.establishment.update({ where: { id: existing.id }, data: { activo: false } });
      return NextResponse.json({
        success: true,
        message: "El establecimiento tiene facturas emitidas; fue desactivado para conservar tu historial SRI.",
      });
    }

    await db.establishment.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/establishments error:", error);
    return NextResponse.json({ error: "Error al eliminar establecimiento." }, { status: 500 });
  }
}
