import { NextResponse } from "next/server";
import { db } from "@/lib/db";

const DEFAULT_PLANS = [
  {
    code: "PAY_PER_INVOICE",
    name: "Pago por Factura",
    description: "Ideal para emprendedores o facturación ocasional. Pagas solo por cada factura que emites.",
    billingType: "PAY_PER_INVOICE",
    price: 0.10,
    invoiceLimit: 0,
    isUnlimited: false,
    durationDays: 0,
    allowMultiEstablishment: false,
    features: [
      "Solo $0.10 por cada factura generada",
      "Sin cuotas fijas ni caducidad de saldo",
      "1 establecimiento principal (001)",
      "Emisión y autorización directa con el SRI",
      "RIDE PDF, XML y envío automático por correo",
    ].join("\n"),
    badge: "SIN COMPROMISO",
    highlighted: false,
    active: true,
    sortOrder: 1,
  },
  {
    code: "PRO_200",
    name: "Plan Pro 200",
    description: "Paquete completo para negocios en crecimiento con múltiples sucursales y soporte prioritario.",
    billingType: "PACKAGE",
    price: 30.0,
    invoiceLimit: 200,
    isUnlimited: false,
    durationDays: 365,
    allowMultiEstablishment: true,
    features: [
      "200 facturas electrónicas incluidas (acumulables)",
      "Múltiples establecimientos y sucursales ilimitadas",
      "Soporte técnico prioritario por WhatsApp",
      "Actualizaciones constantes de normativa SRI",
      "Reportes contables y exportación Excel/CSV",
      "Personalización con logo de tu empresa",
      "Acceso a API pública para e-commerce e integraciones",
    ].join("\n"),
    badge: "MÁS POPULAR",
    highlighted: true,
    active: true,
    sortOrder: 2,
  },
];

async function ensureDefaultPlans() {
  const count = await db.billingPlan.count();
  if (count === 0) {
    for (const plan of DEFAULT_PLANS) {
      await db.billingPlan.upsert({
        where: { code: plan.code },
        update: {},
        create: plan,
      });
    }
  }
}

/**
 * GET /api/plans
 * Retorna el catálogo de planes comerciales.
 * Si es admin (?all=true o x-admin-auth=true), incluye los inactivos.
 */
export async function GET(request: Request) {
  try {
    await ensureDefaultPlans();
    const { searchParams } = new URL(request.url);
    const includeInactive =
      searchParams.get("all") === "true" ||
      request.headers.get("x-admin-auth") === "true";

    const plans = await db.billingPlan.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });

    return NextResponse.json(plans);
  } catch (error: any) {
    console.error("GET /api/plans error:", error);
    return NextResponse.json({ error: "Error al obtener los planes." }, { status: 500 });
  }
}

/**
 * POST /api/plans
 * Permite al Admin crear nuevos planes dinámicos (ej. 500 facturas, Ilimitado, etc.)
 */
export async function POST(request: Request) {
  try {
    if (request.headers.get("x-admin-auth") !== "true") {
      return NextResponse.json({ error: "No autorizado. Solo el administrador puede crear planes." }, { status: 403 });
    }

    const body = await request.json();
    const {
      code,
      name,
      description,
      billingType = "PACKAGE",
      price,
      invoiceLimit = 0,
      isUnlimited = false,
      durationDays = 365,
      allowMultiEstablishment = true,
      features = "",
      badge = "",
      highlighted = false,
      active = true,
      sortOrder = 10,
    } = body;

    if (!name || price === undefined || price === null) {
      return NextResponse.json({ error: "El nombre y el precio del plan son obligatorios." }, { status: 400 });
    }

    const normalizedCode = (
      code ||
      name
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
    ) + (code ? "" : `_${Date.now().toString().slice(-4)}`);

    const parsedType = isUnlimited ? "UNLIMITED" : billingType;

    const created = await db.billingPlan.create({
      data: {
        code: normalizedCode,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        billingType: parsedType,
        price: Math.max(0, parseFloat(price)),
        invoiceLimit: isUnlimited || parsedType === "PAY_PER_INVOICE" ? 0 : Math.max(0, parseInt(invoiceLimit, 10) || 0),
        isUnlimited: Boolean(isUnlimited || parsedType === "UNLIMITED"),
        durationDays: Math.max(0, parseInt(durationDays, 10) || 365),
        allowMultiEstablishment: Boolean(allowMultiEstablishment),
        features: String(features || "").trim(),
        badge: badge ? String(badge).trim() : null,
        highlighted: Boolean(highlighted),
        active: Boolean(active),
        sortOrder: parseInt(sortOrder, 10) || 10,
      },
    });

    return NextResponse.json({ success: true, plan: created });
  } catch (error: any) {
    console.error("POST /api/plans error:", error);
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Ya existe un plan con ese código." }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || "Error al crear el plan." }, { status: 500 });
  }
}

/**
 * PUT /api/plans
 * Permite al Admin editar un plan existente
 */
export async function PUT(request: Request) {
  try {
    if (request.headers.get("x-admin-auth") !== "true") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const body = await request.json();
    const { id, ...fields } = body;
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del plan." }, { status: 400 });
    }

    const data: any = {};
    if (fields.name !== undefined) data.name = String(fields.name).trim();
    if (fields.description !== undefined) data.description = fields.description ? String(fields.description).trim() : null;
    if (fields.billingType !== undefined) data.billingType = String(fields.billingType);
    if (fields.price !== undefined) data.price = Math.max(0, parseFloat(fields.price));
    if (fields.isUnlimited !== undefined) data.isUnlimited = Boolean(fields.isUnlimited);
    if (fields.invoiceLimit !== undefined) data.invoiceLimit = Math.max(0, parseInt(fields.invoiceLimit, 10) || 0);
    if (fields.durationDays !== undefined) data.durationDays = Math.max(0, parseInt(fields.durationDays, 10) || 0);
    if (fields.allowMultiEstablishment !== undefined) data.allowMultiEstablishment = Boolean(fields.allowMultiEstablishment);
    if (fields.features !== undefined) data.features = String(fields.features);
    if (fields.badge !== undefined) data.badge = fields.badge ? String(fields.badge).trim() : null;
    if (fields.highlighted !== undefined) data.highlighted = Boolean(fields.highlighted);
    if (fields.active !== undefined) data.active = Boolean(fields.active);
    if (fields.sortOrder !== undefined) data.sortOrder = parseInt(fields.sortOrder, 10) || 0;

    if (data.isUnlimited) {
      data.billingType = "UNLIMITED";
      data.invoiceLimit = 0;
    }

    const updated = await db.billingPlan.update({
      where: { id: parseInt(id, 10) },
      data,
    });

    // Sincronizar precio base en SystemConfig si se editó PAY_PER_INVOICE o PRO_200
    if (updated.code === "PAY_PER_INVOICE") {
      await db.systemConfig.updateMany({ data: { pricePerInvoice: updated.price } });
    } else if (updated.code === "PRO_200") {
      await db.systemConfig.updateMany({
        data: { monthlyPlanFee: updated.price, packagePlanInvoices: updated.invoiceLimit || 200 },
      });
    }

    return NextResponse.json({ success: true, plan: updated });
  } catch (error: any) {
    console.error("PUT /api/plans error:", error);
    return NextResponse.json({ error: error.message || "Error al actualizar el plan." }, { status: 500 });
  }
}

/**
 * DELETE /api/plans?id=X
 * Permite al Admin eliminar un plan personalizado
 */
export async function DELETE(request: Request) {
  try {
    if (request.headers.get("x-admin-auth") !== "true") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del plan." }, { status: 400 });
    }

    const plan = await db.billingPlan.findUnique({ where: { id: parseInt(id, 10) } });
    if (!plan) {
      return NextResponse.json({ error: "Plan no encontrado." }, { status: 404 });
    }
    if (plan.code === "PAY_PER_INVOICE") {
      return NextResponse.json({ error: "El plan base Pago por Factura no puede eliminarse; solo puedes editar su precio." }, { status: 400 });
    }

    await db.billingPlan.delete({ where: { id: plan.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/plans error:", error);
    return NextResponse.json({ error: "Error al eliminar el plan." }, { status: 500 });
  }
}
