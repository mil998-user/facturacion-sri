import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function resolveSignaturePrice(
  config: {
    signaturePriceNatural1Y: number;
    signaturePriceNatural2Y: number;
    signaturePriceNatural3Y: number;
    signaturePriceNatural4Y: number;
    signaturePriceNatural5Y: number;
    signaturePriceJuridica1Y: number;
    signaturePriceJuridica2Y: number;
    signaturePriceJuridica3Y: number;
    signaturePriceJuridica4Y: number;
    signaturePriceJuridica5Y: number;
  } | null,
  tipoPersona: string,
  vigenciaAnios: number
) {
  const isJuridica = tipoPersona === "JURIDICA";
  if (vigenciaAnios === 5) {
    return isJuridica ? (config?.signaturePriceJuridica5Y ?? 115.0) : (config?.signaturePriceNatural5Y ?? 85.0);
  }
  if (vigenciaAnios === 4) {
    return isJuridica ? (config?.signaturePriceJuridica4Y ?? 95.0) : (config?.signaturePriceNatural4Y ?? 70.0);
  }
  if (vigenciaAnios === 3) {
    return isJuridica ? (config?.signaturePriceJuridica3Y ?? 75.0) : (config?.signaturePriceNatural3Y ?? 55.0);
  }
  if (vigenciaAnios === 2) {
    return isJuridica ? (config?.signaturePriceJuridica2Y ?? 55.0) : (config?.signaturePriceNatural2Y ?? 40.0);
  }
  return isJuridica ? (config?.signaturePriceJuridica1Y ?? 35.0) : (config?.signaturePriceNatural1Y ?? 25.0);
}

/**
 * GET /api/signatures
 * Lista solicitudes de compra de Firma Electrónica (Admin ve todas; Emisor ve las suyas)
 */
export async function GET(request: Request) {
  try {
    const isAdmin = request.headers.get("x-admin-auth") === "true";
    const issuerIdHeader = request.headers.get("x-issuer-id");

    if (isAdmin) {
      const orders = await db.signatureOrder.findMany({
        orderBy: { fechaSolicitud: "desc" },
        include: {
          issuer: {
            select: { id: true, ruc: true, razonSocial: true, nombreEmpresa: true, planType: true, subscriptionEnds: true },
          },
        },
      });
      return NextResponse.json(orders);
    }

    if (!issuerIdHeader || issuerIdHeader === "default" || issuerIdHeader === "null") {
      return NextResponse.json([]);
    }

    const orders = await db.signatureOrder.findMany({
      where: { issuerId: parseInt(issuerIdHeader, 10) },
      orderBy: { fechaSolicitud: "desc" },
    });

    return NextResponse.json(orders);
  } catch (error: any) {
    console.error("GET /api/signatures error:", error);
    return NextResponse.json({ error: "Error al obtener solicitudes de firma electrónica." }, { status: 500 });
  }
}

/**
 * POST /api/signatures
 * Acciones:
 * - create-order: Emisor solicita compra de firma electrónica (con 1 año de facturación incluido)
 * - approve-order: Admin aprueba compra -> ACTIVA INMEDIATAMENTE 1 AÑO DE FACTURACIÓN + cupo configurable
 * - deliver-signature: Admin marca firma como entregada y opcionalmente instala el .p12 en el emisor
 * - reject-order: Admin rechaza solicitud
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;
    const isAdmin = request.headers.get("x-admin-auth") === "true";
    const issuerIdHeader = request.headers.get("x-issuer-id");

    // --- 1. CREAR SOLICITUD DE FIRMA ELECTRÓNICA (EMISOR) ---
    if (action === "create-order") {
      if (!issuerIdHeader || issuerIdHeader === "default" || issuerIdHeader === "null") {
        return NextResponse.json({ error: "Debe iniciar sesión para solicitar su firma electrónica." }, { status: 401 });
      }

      const issuerId = parseInt(issuerIdHeader, 10);
      const issuer = await db.issuer.findUnique({ where: { id: issuerId } });
      if (!issuer) {
        return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
      }

      const {
        tipoPersona = "NATURAL",
        vigenciaAnios = 1,
        nombreSolicitante,
        cedulaSolicitante,
        email,
        celular,
        bancoDestino,
        referenciaPago,
        comprobanteBase64,
        cedulaFrontalBase64,
        cedulaPosteriorBase64,
      } = body;

      if (!nombreSolicitante || !cedulaSolicitante || !bancoDestino || !referenciaPago) {
        return NextResponse.json(
          { error: "Completa el nombre, cédula, banco destino y número de referencia del pago." },
          { status: 400 }
        );
      }

      if (!cedulaFrontalBase64 || !cedulaPosteriorBase64 || !comprobanteBase64) {
        return NextResponse.json(
          { error: "Debes adjuntar la foto de tu cédula (ambos lados) y el comprobante de pago para gestionar tu firma electrónica." },
          { status: 400 }
        );
      }

      const sysConfig = await db.systemConfig.findFirst();
      const years = [1, 2, 3, 4, 5].includes(parseInt(vigenciaAnios, 10)) ? parseInt(vigenciaAnios, 10) : 1;
      const personType = tipoPersona === "JURIDICA" ? "JURIDICA" : "NATURAL";
      const monto = resolveSignaturePrice(sysConfig, personType, years);

      const order = await db.signatureOrder.create({
        data: {
          issuerId: issuer.id,
          tipoPersona: personType,
          vigenciaAnios: years,
          monto,
          ruc: issuer.ruc,
          razonSocial: issuer.razonSocial,
          nombreSolicitante: String(nombreSolicitante).trim(),
          cedulaSolicitante: String(cedulaSolicitante).trim(),
          email: String(email || issuer.email).trim(),
          celular: String(celular || issuer.celular).trim(),
          bancoDestino: String(bancoDestino).trim(),
          referenciaPago: String(referenciaPago).trim(),
          comprobanteBase64: comprobanteBase64 || null,
          cedulaFrontalBase64: cedulaFrontalBase64 || null,
          cedulaPosteriorBase64: cedulaPosteriorBase64 || null,
          estadoPago: "PENDIENTE",
          estadoFirma: "PENDIENTE_PAGO",
        },
      });

      return NextResponse.json({ success: true, order });
    }

    // --- 2. APROBAR COMPRA DE FIRMA -> ACTIVACIÓN INMEDIATA DE 1 AÑO DE FACTURACIÓN (ADMIN) ---
    if (action === "approve-order") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Solo el administrador puede aprobar compras de firma." }, { status: 403 });
      }

      const { orderId, notasAdmin } = body;
      if (!orderId) {
        return NextResponse.json({ error: "Se requiere orderId." }, { status: 400 });
      }

      const order = await db.signatureOrder.findUnique({ where: { id: parseInt(orderId, 10) } });
      if (!order || order.estadoPago !== "PENDIENTE") {
        return NextResponse.json({ error: "La solicitud no existe o ya fue procesada." }, { status: 400 });
      }

      const issuer = await db.issuer.findUnique({ where: { id: order.issuerId } });
      if (!issuer) {
        return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
      }

      const sysConfig = await db.systemConfig.findFirst();
      const includedMonths = sysConfig?.signatureIncludedMonths ?? 12;
      const includedInvoices = sysConfig?.signatureIncludedInvoices ?? 200; // 0 = ilimitado

      const now = new Date();
      const currentEnds = new Date(issuer.subscriptionEnds);
      const newEnds = currentEnds > now ? new Date(currentEnds) : new Date(now);
      newEnds.setMonth(newEnds.getMonth() + includedMonths);

      const result = await db.$transaction(async (tx) => {
        const updatedOrder = await tx.signatureOrder.update({
          where: { id: order.id },
          data: {
            estadoPago: "APROBADO",
            estadoFirma: "EN_TRAMITE",
            fechaAprobacion: now,
            notasAdmin: notasAdmin ? String(notasAdmin).trim() : order.notasAdmin,
          },
        });

        const issuerUpdateData: any = {
          status: "ACTIVE",
          planType: "ANNUAL_SIGNATURE",
          planName: `Firma Electrónica (${order.vigenciaAnios} ${order.vigenciaAnios === 1 ? "Año" : "Años"}) + Facturación ${includedMonths} Meses`,
          subscriptionEnds: newEnds,
          allowMultiEstablishment: true,
        };

        if (includedInvoices <= 0) {
          issuerUpdateData.unlimitedInvoices = true;
        } else {
          issuerUpdateData.unlimitedInvoices = false;
          issuerUpdateData.invoiceCredits = { increment: includedInvoices };
        }

        const updatedIssuer = await tx.issuer.update({
          where: { id: issuer.id },
          data: issuerUpdateData,
        });

        return { updatedOrder, updatedIssuer };
      });

      return NextResponse.json({
        success: true,
        order: result.updatedOrder,
        message: `Compra aprobada. Facturación activada inmediatamente por ${includedMonths} meses (${includedInvoices <= 0 ? "facturas ilimitadas" : `+${includedInvoices} facturas`}).`,
      });
    }

    // --- 3. MARCAR FIRMA ENTREGADA (Y OPCIONALMENTE CARGAR .P12 AL EMISOR) ---
    if (action === "deliver-signature") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Solo el administrador puede completar la entrega." }, { status: 403 });
      }

      const { orderId, firmaElectronica, codigoSri, notasAdmin } = body;
      const order = await db.signatureOrder.findUnique({ where: { id: parseInt(orderId, 10) } });
      if (!order) {
        return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
      }

      const updatedOrder = await db.$transaction(async (tx) => {
        if (firmaElectronica && codigoSri) {
          await tx.issuer.update({
            where: { id: order.issuerId },
            data: {
              firmaElectronica: String(firmaElectronica).trim(),
              codigoSri: String(codigoSri).trim(),
            },
          });
        }

        return await tx.signatureOrder.update({
          where: { id: order.id },
          data: {
            estadoFirma: "ENTREGADA",
            fechaEntrega: new Date(),
            ...(notasAdmin !== undefined ? { notasAdmin: String(notasAdmin).trim() } : {}),
          },
        });
      });

      return NextResponse.json({ success: true, order: updatedOrder });
    }

    // --- 4. RECHAZAR SOLICITUD ---
    if (action === "reject-order") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Solo el administrador puede rechazar solicitudes." }, { status: 403 });
      }

      const { orderId, notasAdmin } = body;
      const updatedOrder = await db.signatureOrder.update({
        where: { id: parseInt(orderId, 10) },
        data: {
          estadoPago: "RECHAZADO",
          estadoFirma: "RECHAZADA",
          notasAdmin: notasAdmin ? String(notasAdmin).trim() : "Pago no verificado",
        },
      });

      return NextResponse.json({ success: true, order: updatedOrder });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error: any) {
    console.error("POST /api/signatures error:", error);
    return NextResponse.json({ error: error.message || "Error al procesar solicitud de firma." }, { status: 500 });
  }
}
