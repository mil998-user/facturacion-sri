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
 * POST /api/checkout
 * Checkout público de e-commerce para adquirir planes, recargas o firma electrónica + 1 año incluido.
 * Si el RUC ya existe, vincula el pedido a su cuenta; si es nuevo, crea la cuenta automáticamente.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customer, payment, items } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Tu carrito está vacío. Selecciona al menos un servicio." }, { status: 400 });
    }

    const ruc = String(customer?.ruc || "").replace(/\D/g, "");
    const razonSocial = String(customer?.razonSocial || customer?.nombre || "").trim();
    const email = String(customer?.email || "").trim();
    const celular = String(customer?.celular || "").trim();
    const direccion = String(customer?.direccion || "Ecuador").trim();
    const password = String(customer?.password || "").trim();

    if (ruc.length < 10 || ruc.length > 13) {
      return NextResponse.json({ error: "Ingresa un número de RUC (13 dígitos) o Cédula (10 dígitos) válido." }, { status: 400 });
    }
    if (!razonSocial || !email || !celular) {
      return NextResponse.json({ error: "Completa tu Nombre/Razón Social, Correo y Celular." }, { status: 400 });
    }

    const bancoDestino = String(payment?.bancoDestino || "").trim();
    const referencia = String(payment?.referencia || "").trim();
    const comprobanteBase64 = payment?.comprobanteBase64 ? String(payment.comprobanteBase64) : null;
    const cedulaFrontalBase64 = payment?.cedulaFrontalBase64 ? String(payment.cedulaFrontalBase64) : null;
    const cedulaPosteriorBase64 = payment?.cedulaPosteriorBase64 ? String(payment.cedulaPosteriorBase64) : null;

    if (!bancoDestino || !referencia) {
      return NextResponse.json({ error: "Selecciona el banco destino e ingresa el número de comprobante." }, { status: 400 });
    }

    const hasSignatureItem = items.some((i: any) => i.kind === "SIGNATURE");
    if (hasSignatureItem && (!cedulaFrontalBase64 || !cedulaPosteriorBase64 || !comprobanteBase64)) {
      return NextResponse.json(
        { error: "Para gestionar tu Firma Electrónica debes subir la foto de tu cédula (ambos lados) y el comprobante de pago." },
        { status: 400 }
      );
    }

    const sysConfig = await db.systemConfig.findFirst();

    // 1. Buscar o crear Emisor automáticamente
    let issuer = await db.issuer.findUnique({ where: { ruc } });
    let isNewAccount = false;

    if (!issuer) {
      if (password.length < 4) {
        return NextResponse.json(
          { error: "Como es tu primera compra con este RUC, define una contraseña (mínimo 4 caracteres) para crear tu cuenta." },
          { status: 400 }
        );
      }

      const nameParts = razonSocial.split(/\s+/);
      const nombres = nameParts.slice(0, Math.max(1, Math.ceil(nameParts.length / 2))).join(" ");
      const apellidos = nameParts.slice(Math.max(1, Math.ceil(nameParts.length / 2))).join(" ") || "SRI";
      const subEnds = new Date();
      subEnds.setDate(subEnds.getDate() + 30);

      issuer = await db.issuer.create({
        data: {
          ruc,
          nombres,
          apellidos,
          nombreEmpresa: razonSocial,
          razonSocial,
          direccion,
          email,
          celular,
          password,
          status: "ACTIVE",
          planType: "PAY_PER_INVOICE",
          planName: "Pago por Factura ($0.10)",
          monthlyFee: sysConfig?.monthlyPlanFee ?? 30.0,
          balance: sysConfig?.defaultBalance ?? 1.0,
          subscriptionEnds: subEnds,
          startSecuencial: "000000001",
        },
      });

      const est = await db.establishment.create({
        data: {
          issuerId: issuer.id,
          codigo: "001",
          puntoEmision: "001",
          nombreComercial: razonSocial,
          razonSocial,
          direccion,
          direccionMatriz: direccion,
          email,
          telefono: celular,
          obligadoContabilidad: false,
          regimen: "REGIMEN GENERAL",
          ambiente: 1,
          startSecuencial: "000000001",
          esPrincipal: true,
          activo: true,
        },
      });

      await db.emissionPoint.create({
        data: {
          issuerId: issuer.id,
          establishmentId: est.id,
          establecimiento: "001",
          puntoEmision: "001",
          nombre: "Caja Principal",
          secuencialInicio: "000000001",
          activo: true,
        },
      });

      isNewAccount = true;
    }

    // 2. Procesar cada ítem del carrito con precios validados desde servidor
    let grandTotal = 0;
    const createdPayments: any[] = [];
    const createdSignatures: any[] = [];

    for (const item of items) {
      if (item.kind === "SIGNATURE") {
        const tipoPersona = item.tipoPersona === "JURIDICA" ? "JURIDICA" : "NATURAL";
        const vigenciaAnios = [1, 2, 3, 4, 5].includes(parseInt(item.vigenciaAnios, 10))
          ? parseInt(item.vigenciaAnios, 10)
          : 1;
        const monto = resolveSignaturePrice(sysConfig, tipoPersona, vigenciaAnios);
        grandTotal += monto;

        const sigOrder = await db.signatureOrder.create({
          data: {
            issuerId: issuer.id,
            tipoPersona,
            vigenciaAnios,
            monto,
            ruc: issuer.ruc,
            razonSocial: issuer.razonSocial,
            nombreSolicitante: razonSocial,
            cedulaSolicitante: ruc.slice(0, 10),
            email,
            celular,
            bancoDestino,
            referenciaPago: referencia,
            comprobanteBase64,
            cedulaFrontalBase64,
            cedulaPosteriorBase64,
            estadoPago: "PENDIENTE",
            estadoFirma: "PENDIENTE_PAGO",
          },
        });
        createdSignatures.push(sigOrder);
      } else if (item.kind === "TOPUP") {
        const monto = Math.max(5.0, parseFloat(item.amount) || 5.0);
        grandTotal += monto;

        const payReq = await db.paymentRequest.create({
          data: {
            issuerId: issuer.id,
            ruc: issuer.ruc,
            razonSocial: issuer.razonSocial,
            monto,
            tipo: "TOPUP",
            planName: `Recarga Billetera ($${monto.toFixed(2)})`,
            referencia,
            bancoDestino,
            estado: "PENDIENTE",
          },
        });
        createdPayments.push(payReq);
      } else if (item.kind === "PLAN" && item.planId) {
        const plan = await db.billingPlan.findUnique({ where: { id: parseInt(item.planId, 10) } });
        if (!plan) continue;

        const isTopupPlan = plan.billingType === "PAY_PER_INVOICE";
        const monto = isTopupPlan ? Math.max(5.0, parseFloat(item.amount) || 10.0) : plan.price;
        grandTotal += monto;

        const payReq = await db.paymentRequest.create({
          data: {
            issuerId: issuer.id,
            ruc: issuer.ruc,
            razonSocial: issuer.razonSocial,
            monto,
            tipo: isTopupPlan ? "TOPUP" : plan.isUnlimited ? "UNLIMITED" : "PACKAGE",
            planId: isTopupPlan ? null : plan.id,
            planName: isTopupPlan ? `Recarga Pago por Factura ($${monto.toFixed(2)})` : plan.name,
            referencia,
            bancoDestino,
            estado: "PENDIENTE",
          },
        });
        createdPayments.push(payReq);
      }
    }

    if (createdPayments.length === 0 && createdSignatures.length === 0) {
      return NextResponse.json({ error: "No se encontraron ítems válidos en el carrito." }, { status: 400 });
    }

    const orderCode = `LF-${Date.now().toString().slice(-6)}`;

    return NextResponse.json({
      success: true,
      orderCode,
      isNewAccount,
      ruc: issuer.ruc,
      total: Number(grandTotal.toFixed(2)),
      createdPaymentsCount: createdPayments.length,
      createdSignaturesCount: createdSignatures.length,
    });
  } catch (error: any) {
    console.error("POST /api/checkout error:", error);
    return NextResponse.json({ error: error.message || "Error procesando el pedido." }, { status: 500 });
  }
}
