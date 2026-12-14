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
 * Lista todos los establecimientos del emisor activo con su configuración completa de emisor,
 * puntos de emisión y siguiente secuencial. Todos comparten el mismo RUC y la misma Firma Electrónica (.p12).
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

    // Migración transparente: crear el establecimiento principal con todos los datos del emisor
    if (establishments.length === 0) {
      const mainCode = String(issuer.establecimiento || "001").padStart(3, "0");
      const created = await db.establishment.create({
        data: {
          issuerId: issuer.id,
          codigo: mainCode,
          puntoEmision: String(issuer.puntoEmision || "001").padStart(3, "0"),
          nombreComercial: issuer.nombreEmpresa || issuer.razonSocial || "Matriz Principal",
          razonSocial: issuer.razonSocial,
          direccion: issuer.direccion || "Dirección Matriz",
          direccionMatriz: issuer.direccion || "Dirección Matriz",
          email: issuer.email || null,
          telefono: issuer.celular || null,
          obligadoContabilidad: issuer.obligadoContabilidad,
          regimen: issuer.regimen || "REGIMEN GENERAL",
          ambiente: issuer.ambiente || 1,
          startSecuencial: issuer.startSecuencial || "000000001",
          logo: issuer.logo || null,
          esPrincipal: true,
          activo: true,
        },
      });
      establishments = [created];
    }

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
              puntoEmision: String(est.puntoEmision || "001").padStart(3, "0"),
              nombre: `Caja Principal - ${est.nombreComercial}`,
              secuencialInicio: est.startSecuencial || "000000001",
              activo: true,
            },
          });
          points = [defaultPoint];
        } else {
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
          // Valores efectivos resueltos con herencia del emisor (mismo RUC y misma Firma Electrónica)
          ruc: issuer.ruc,
          razonSocial: est.razonSocial || issuer.razonSocial,
          direccionMatriz: est.direccionMatriz || issuer.direccion,
          email: est.email || issuer.email,
          obligadoContabilidad: est.obligadoContabilidad ?? issuer.obligadoContabilidad,
          regimen: est.regimen || issuer.regimen,
          ambiente: est.ambiente ?? issuer.ambiente,
          logo: est.logo || issuer.logo || null,
          hasCustomLogo: Boolean(est.logo),
          emissionPoints: pointsWithNextSec,
          invoiceCount,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: enriched,
      allowMultiEstablishment: canUseMultiEstablishment(issuer),
      sharedIssuer: {
        ruc: issuer.ruc,
        razonSocial: issuer.razonSocial,
        firmaCargada: Boolean(issuer.firmaElectronica),
      },
    });
  } catch (error: any) {
    console.error("GET /api/establishments error:", error);
    return NextResponse.json({ error: "Error al obtener establecimientos." }, { status: 500 });
  }
}

/**
 * POST /api/establishments
 * Crea un nuevo establecimiento con configuración completa de emisor (bajo el mismo RUC y Firma .p12)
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
    const {
      codigo,
      puntoEmision = "001",
      nombreComercial,
      razonSocial,
      direccion,
      direccionMatriz,
      email,
      telefono,
      obligadoContabilidad,
      regimen,
      ambiente,
      secuencialInicio = "000000001",
      startSecuencial,
      logo,
    } = body;

    if (!codigo || !nombreComercial || !direccion) {
      return NextResponse.json(
        { error: "Código de establecimiento (3 dígitos), nombre comercial y dirección son obligatorios." },
        { status: 400 }
      );
    }

    const estCode = String(codigo).replace(/\D/g, "").padStart(3, "0").slice(-3);
    const peCode = String(puntoEmision || "001").replace(/\D/g, "").padStart(3, "0").slice(-3);
    const seqStart = String(startSecuencial || secuencialInicio || "1").replace(/\D/g, "").padStart(9, "0").slice(-9);

    if (estCode === "000") {
      return NextResponse.json({ error: "El código de establecimiento debe ser entre 001 y 999." }, { status: 400 });
    }

    const created = await db.$transaction(async (tx) => {
      const est = await tx.establishment.create({
        data: {
          issuerId: issuer.id,
          codigo: estCode,
          puntoEmision: peCode,
          nombreComercial: String(nombreComercial).trim(),
          razonSocial: razonSocial ? String(razonSocial).trim() : issuer.razonSocial,
          direccion: String(direccion).trim(),
          direccionMatriz: direccionMatriz ? String(direccionMatriz).trim() : issuer.direccion,
          email: email ? String(email).trim() : issuer.email,
          telefono: telefono ? String(telefono).trim() : null,
          obligadoContabilidad:
            obligadoContabilidad !== undefined ? Boolean(obligadoContabilidad) : issuer.obligadoContabilidad,
          regimen: regimen ? String(regimen).trim() : issuer.regimen,
          ambiente: ambiente !== undefined ? parseInt(ambiente, 10) || 1 : issuer.ambiente,
          startSecuencial: seqStart,
          logo: logo || null,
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
          secuencialInicio: seqStart,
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

      return { ...est, ruc: issuer.ruc, emissionPoints: [{ ...pt, siguienteSecuencial: seqStart }], invoiceCount: 0 };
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
 * Actualiza toda la configuración de emisor de un establecimiento específico.
 * Si es el establecimiento principal, sincroniza también los campos base en Issuer.
 */
export async function PUT(request: Request) {
  try {
    const issuer = await getAuthenticatedIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    const body = await request.json();
    const {
      id,
      puntoEmision,
      nombreComercial,
      razonSocial,
      direccion,
      direccionMatriz,
      email,
      telefono,
      obligadoContabilidad,
      regimen,
      ambiente,
      startSecuencial,
      logo,
      activo,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del establecimiento." }, { status: 400 });
    }

    const existing = await db.establishment.findFirst({
      where: { id: parseInt(id, 10), issuerId: issuer.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Establecimiento no encontrado." }, { status: 404 });
    }

    const cleanPe = puntoEmision ? String(puntoEmision).replace(/\D/g, "").padStart(3, "0").slice(-3) : undefined;
    const cleanSeq = startSecuencial ? String(startSecuencial).replace(/\D/g, "").padStart(9, "0").slice(-9) : undefined;
    const parsedAmbiente = ambiente !== undefined && ambiente !== null ? parseInt(ambiente, 10) : undefined;

    const updated = await db.$transaction(async (tx) => {
      const est = await tx.establishment.update({
        where: { id: existing.id },
        data: {
          ...(cleanPe ? { puntoEmision: cleanPe } : {}),
          ...(nombreComercial !== undefined ? { nombreComercial: String(nombreComercial).trim() } : {}),
          ...(razonSocial !== undefined ? { razonSocial: razonSocial ? String(razonSocial).trim() : null } : {}),
          ...(direccion !== undefined ? { direccion: String(direccion).trim() } : {}),
          ...(direccionMatriz !== undefined ? { direccionMatriz: direccionMatriz ? String(direccionMatriz).trim() : null } : {}),
          ...(email !== undefined ? { email: email ? String(email).trim() : null } : {}),
          ...(telefono !== undefined ? { telefono: telefono ? String(telefono).trim() : null } : {}),
          ...(obligadoContabilidad !== undefined ? { obligadoContabilidad: Boolean(obligadoContabilidad) } : {}),
          ...(regimen !== undefined ? { regimen: regimen ? String(regimen).trim() : null } : {}),
          ...(parsedAmbiente !== undefined ? { ambiente: parsedAmbiente } : {}),
          ...(cleanSeq ? { startSecuencial: cleanSeq } : {}),
          ...(logo !== undefined ? { logo: logo || null } : {}),
          ...(activo !== undefined && !existing.esPrincipal ? { activo: Boolean(activo) } : {}),
        },
      });

      // Actualizar secuencial en el punto de emisión por defecto del establecimiento
      if (cleanSeq) {
        const targetPe = cleanPe || est.puntoEmision || "001";
        await tx.emissionPoint.updateMany({
          where: { issuerId: issuer.id, establecimiento: est.codigo, puntoEmision: targetPe },
          data: { secuencialInicio: cleanSeq },
        });
      }

      // Si es el establecimiento principal, mantener sincronizado Issuer
      if (existing.esPrincipal) {
        await tx.issuer.update({
          where: { id: issuer.id },
          data: {
            ...(nombreComercial !== undefined ? { nombreEmpresa: String(nombreComercial).trim() } : {}),
            ...(razonSocial !== undefined && razonSocial ? { razonSocial: String(razonSocial).trim() } : {}),
            ...(direccion !== undefined ? { direccion: String(direccion).trim() } : {}),
            ...(email !== undefined && email ? { email: String(email).trim() } : {}),
            ...(telefono !== undefined && telefono ? { celular: String(telefono).trim() } : {}),
            ...(obligadoContabilidad !== undefined ? { obligadoContabilidad: Boolean(obligadoContabilidad) } : {}),
            ...(regimen !== undefined && regimen ? { regimen: String(regimen).trim() } : {}),
            ...(parsedAmbiente !== undefined ? { ambiente: parsedAmbiente } : {}),
            ...(cleanSeq ? { startSecuencial: cleanSeq } : {}),
            ...(logo !== undefined ? { logo: logo || null } : {}),
          },
        });
      }

      return est;
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("PUT /api/establishments error:", error);
    return NextResponse.json({ error: error.message || "Error al actualizar establecimiento." }, { status: 500 });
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
