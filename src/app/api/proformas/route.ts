import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

let proformaTableEnsured = false;

export async function ensureProformaTable() {
  if (proformaTableEnsured) return;
  try {
    await db.$executeRawUnsafe(`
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
    `);
    await db.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "Proforma_issuerId_fechaEmision_idx" ON "Proforma"("issuerId", "fechaEmision");`
    );
    proformaTableEnsured = true;
  } catch (err) {
    console.error("ensureProformaTable warning:", err);
  }
}

async function resolveIssuer(request: Request) {
  const issuerIdHeader = request.headers.get("x-issuer-id");
  if (issuerIdHeader && issuerIdHeader !== "default" && issuerIdHeader !== "null" && issuerIdHeader !== "undefined") {
    return db.issuer.findUnique({ where: { id: parseInt(issuerIdHeader, 10) } });
  }
  return db.issuer.findFirst();
}

export async function GET(request: Request) {
  try {
    await ensureProformaTable();
    const issuer = await resolveIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }
    if (issuer.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Tu cuenta se encuentra suspendida. Comunícate con soporte para reactivar el servicio." },
        { status: 403 }
      );
    }

    const proformas = await db.proforma.findMany({
      where: { issuerId: issuer.id },
      orderBy: [{ fechaEmision: "desc" }, { id: "desc" }],
    });

    return NextResponse.json({
      proformas: proformas.map((p) => ({
        ...p,
        items: (() => {
          try {
            return JSON.parse(p.itemsJson);
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (error: any) {
    console.error("GET /api/proformas error:", error);
    return NextResponse.json({ error: "Error al listar proformas." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureProformaTable();
    const issuer = await resolveIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }
    if (issuer.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Tu cuenta se encuentra suspendida. Comunícate con soporte para reactivar el servicio." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const client = body?.client || {};
    const rawItems: any[] = Array.isArray(body?.items) ? body.items : [];

    if (!client.nombres || !client.identificacion) {
      return NextResponse.json(
        { error: "Ingresa la identificación y nombre/razón social del cliente." },
        { status: 400 }
      );
    }

    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Agrega al menos un producto o servicio a la proforma." },
        { status: 400 }
      );
    }

    let subtotal0 = 0;
    let subtotalIva = 0;
    let valorIva = 0;

    const cleanItems = rawItems.map((it, idx) => {
      const cantidad = parseFloat(String(it.cantidad || "1")) || 1;
      const precio = parseFloat(String(it.precio || "0")) || 0;
      const descuento = parseFloat(String(it.descuento || "0")) || 0;
      const iva = parseFloat(String(it.iva ?? "15")) || 0;
      const sub = Math.max(0, precio * cantidad - descuento);
      if (iva > 0) {
        subtotalIva += sub;
        valorIva += sub * (iva / 100);
      } else {
        subtotal0 += sub;
      }
      return {
        productId: it.productId ? String(it.productId) : "",
        codigoPrincipal: String(it.codigoPrincipal || `ITEM-${idx + 1}`),
        nombre: String(it.nombre || "Servicio / Producto").trim(),
        cantidad: String(cantidad),
        precio: String(precio),
        descuento: String(descuento),
        iva: String(iva),
        isDynamic: Boolean(it.isDynamic || !it.productId),
      };
    });

    const total = Number((subtotal0 + subtotalIva + valorIva).toFixed(2));
    const count = await db.proforma.count({ where: { issuerId: issuer.id } });
    const numero = `PRO-${String(count + 1).padStart(6, "0")}`;

    const created = await db.proforma.create({
      data: {
        issuerId: issuer.id,
        numero,
        clientIdentificacion: String(client.identificacion).trim(),
        clientNombres: String(client.nombres).trim().toUpperCase(),
        clientTipoIdentificacion: String(client.tipoIdentificacion || "05"),
        clientDireccion: String(client.direccion || "S/N").trim(),
        clientMail: String(client.mail || "").trim(),
        clientCelular: String(client.celular || "").trim(),
        validezDias: parseInt(String(body?.validezDias || "15"), 10) || 15,
        subtotal0: Number(subtotal0.toFixed(2)),
        subtotalIva: Number(subtotalIva.toFixed(2)),
        valorIva: Number(valorIva.toFixed(2)),
        total,
        estado: "PENDIENTE",
        observaciones: body?.observaciones ? String(body.observaciones).trim() : null,
        itemsJson: JSON.stringify(cleanItems),
      },
    });

    return NextResponse.json({
      success: true,
      proforma: { ...created, items: cleanItems },
    });
  } catch (error: any) {
    console.error("POST /api/proformas error:", error);
    return NextResponse.json({ error: "Error al crear la proforma." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureProformaTable();
    const issuer = await resolveIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }
    if (issuer.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Tu cuenta se encuentra suspendida. Comunícate con soporte para reactivar el servicio." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const id = parseInt(String(body?.id || ""), 10);
    const estado = String(body?.estado || "").toUpperCase();

    if (!id || !["PENDIENTE", "ACEPTADA", "FACTURADA", "ANULADA"].includes(estado)) {
      return NextResponse.json({ error: "Datos de actualización inválidos." }, { status: 400 });
    }

    const updated = await db.proforma.updateMany({
      where: { id, issuerId: issuer.id },
      data: { estado },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Proforma no encontrada." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("PATCH /api/proformas error:", error);
    return NextResponse.json({ error: "Error al actualizar proforma." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureProformaTable();
    const issuer = await resolveIssuer(request);
    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }
    if (issuer.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Tu cuenta se encuentra suspendida. Comunícate con soporte para reactivar el servicio." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    await db.proforma.deleteMany({
      where: { id, issuerId: issuer.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/proformas error:", error);
    return NextResponse.json({ error: "Error al eliminar proforma." }, { status: 500 });
  }
}
