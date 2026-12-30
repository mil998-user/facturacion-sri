import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
import { generateInvoiceXml } from "@/lib/sri/xml-generator";
import { getEcuadorDateParts } from "@/lib/sri/sri-utils";
import { signDocument } from "@/lib/sri/sri-signer";
import { SriClient } from "@/lib/sri/sri-client";
import { generateRidePdf } from "@/lib/sri/ride-generator";
import { sendInvoiceEmail } from "@/lib/email";

// Instancia del cliente SOAP del SRI
const sriClient = new SriClient();

/**
 * GET /api/invoices
 * Retorna todas las facturas registradas en el sistema del emisor activo o globalmente
 */
export async function GET(request: Request) {
  try {
    const issuerIdHeader = request.headers.get("x-issuer-id");
    const userRoleHeader = request.headers.get("x-user-role");
    const headerEmissionPointId = request.headers.get("x-emission-point-id");
    const headerPuntoEmision = request.headers.get("x-punto-emision");

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const status = searchParams.get("status") || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, parseInt(searchParams.get("limit") || "15", 10));
    const isAll = searchParams.get("all") === "true";
    const isSummary = searchParams.get("summary") === "true";

    const where: any = {};

    if (issuerIdHeader && issuerIdHeader !== "default" && issuerIdHeader !== "null" && issuerIdHeader !== "undefined") {
      where.issuerId = parseInt(issuerIdHeader, 10);
    }

    if (status && status !== "ALL") {
      where.estado = status;
    }

    // Aislamiento estricto para cajeros / operadores
    if (userRoleHeader === "OPERATOR") {
      if (headerEmissionPointId && headerEmissionPointId !== "undefined" && headerEmissionPointId !== "null") {
        where.emissionPointId = parseInt(headerEmissionPointId, 10);
      } else if (headerPuntoEmision && headerPuntoEmision !== "ALL") {
        where.puntoEmision = headerPuntoEmision;
      } else {
        const puntoEmisionParam = searchParams.get("puntoEmision");
        if (puntoEmisionParam && puntoEmisionParam !== "ALL") {
          where.puntoEmision = puntoEmisionParam;
        }
      }
    } else {
      // Rol Administrador / Empresa (Acceso a todas las cajas o filtro voluntario)
      const puntoEmisionParam = searchParams.get("puntoEmision");
      if (puntoEmisionParam && puntoEmisionParam !== "ALL") {
        where.puntoEmision = puntoEmisionParam;
      }
    }

    const establecimientoParam = searchParams.get("establecimiento");
    if (establecimientoParam && establecimientoParam !== "ALL") {
      where.establecimiento = establecimientoParam;
    }

    if (startDate || endDate) {
      where.fechaEmision = {};
      if (startDate) {
        where.fechaEmision.gte = new Date(`${startDate}T00:00:00.000Z`);
      }
      if (endDate) {
        where.fechaEmision.lte = new Date(`${endDate}T23:59:59.999Z`);
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { secuencial: { contains: q } },
        { claveAcceso: { contains: q } },
        { client: { identificacion: { contains: q } } },
        { client: { nombres: { contains: q } } },
        { client: { mail: { contains: q } } },
      ];
    }

    const total = await db.invoice.count({ where });

    if (isSummary) {
      const summaryInvoices = await db.invoice.findMany({
        where,
        select: {
          id: true,
          secuencial: true,
          establecimiento: true,
          puntoEmision: true,
          estado: true,
          fechaEmision: true,
          subtotal0: true,
          subtotalIva: true,
          valorIva: true,
          total: true,
          formaPago: true,
          client: {
            select: {
              id: true,
              nombres: true,
              identificacion: true,
            },
          },
          items: {
            select: {
              cantidad: true,
              total: true,
              product: {
                select: {
                  id: true,
                  codigoPrincipal: true,
                  nombre: true,
                },
              },
            },
          },
        },
        orderBy: [
          { fechaEmision: "desc" },
          { secuencial: "desc" },
          { id: "desc" },
        ],
      });

      return NextResponse.json({
        invoices: summaryInvoices,
        total: summaryInvoices.length,
      });
    }

    const take = isAll ? undefined : limit;
    const skip = isAll ? undefined : (page - 1) * limit;

    const invoices = await db.invoice.findMany({
      where,
      select: {
        id: true,
        secuencial: true,
        establecimiento: true,
        puntoEmision: true,
        claveAcceso: true,
        estado: true,
        fechaEmision: true,
        tipoAmbiente: true,
        subtotal0: true,
        subtotalIva: true,
        valorIva: true,
        total: true,
        formaPago: true,
        observaciones: true,
        createdAt: true,
        updatedAt: true,
        clientId: true,
        issuerId: true,
        emissionPointId: true,
        client: {
          select: {
            id: true,
            nombres: true,
            tipoIdentificacion: true,
            identificacion: true,
            direccion: true,
            mail: true,
            celular: true,
            telefono: true,
          },
        },
        issuer: {
          select: {
            id: true,
            ruc: true,
            razonSocial: true,
            nombreEmpresa: true,
            establecimiento: true,
            puntoEmision: true,
            email: true,
            celular: true,
            direccion: true,
            logo: true,
          },
        },
        emissionPoint: {
          select: {
            id: true,
            establecimiento: true,
            puntoEmision: true,
            nombre: true,
            username: true,
            activo: true,
          },
        },
        items: {
          select: {
            id: true,
            cantidad: true,
            precioUnitario: true,
            descuento: true,
            total: true,
            notaExtra1: true,
            notaExtra2: true,
            productId: true,
            product: {
              select: {
                id: true,
                nombre: true,
                codigoPrincipal: true,
                precio: true,
                iva: true,
              },
            },
          },
        },
      },
      orderBy: [
        { fechaEmision: "desc" },
        { secuencial: "desc" },
        { id: "desc" },
      ],
      take,
      skip,
    });

    const totalPages = isAll ? 1 : Math.ceil(total / limit) || 1;

    return NextResponse.json({
      invoices,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error: any) {
    console.error("GET /api/invoices error:", error);
    return NextResponse.json({ error: "Fallo al obtener el listado de facturas." }, { status: 500 });
  }
}

/**
 * POST /api/invoices
 * Emite una nueva factura electrónica ejecutando todo el flujo del SRI:
 * Validación de Membresía/Saldo -> Generación XML -> Firma .p12 -> Recepción WS -> Autorización WS -> Cobro SaaS -> Generación RIDE -> Envío de Correo
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      clientId,
      client,
      items,
      pagos,
      observaciones,
      establecimiento: reqEstablecimiento,
      puntoEmision: reqPuntoEmision,
      emissionPointId: reqEmissionPointId,
    } = body;

    if (!clientId && !client) {
      return NextResponse.json({ error: "Parámetros inválidos. Se requiere clientId o los datos del client." }, { status: 400 });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Parámetros inválidos. Se requiere una lista de items." }, { status: 400 });
    }

    // 1. Obtener Emisor (Configuración) vía cabecera o primero disponible
    const issuerIdHeader = request.headers.get("x-issuer-id");
    let issuer = null;

    if (issuerIdHeader && issuerIdHeader !== "default" && issuerIdHeader !== "null" && issuerIdHeader !== "undefined") {
      issuer = await db.issuer.findUnique({
        where: { id: parseInt(issuerIdHeader, 10) },
      });
    } else {
      issuer = await db.issuer.findFirst();
    }

    if (!issuer || !issuer.firmaElectronica || !issuer.codigoSri) {
      return NextResponse.json({
        error: "Por favor configure primero los datos del Emisor, incluyendo su firma electrónica (.p12) y contraseña en la pestaña de Configuración.",
      }, { status: 400 });
    }

    // --- VALIDACIÓN TRIBUTARIA/MEMBRESÍA COMERCIAL ---
    if (issuer.status === "SUSPENDED") {
      return NextResponse.json({
        error: "Su cuenta se encuentra suspendida. Por favor, póngase en contacto con el administrador para activarla.",
      }, { status: 403 });
    }

    // Consultar tarifas globales del sistema
    const sysConfig = await db.systemConfig.findFirst();
    const pricePerInvoice = sysConfig?.pricePerInvoice ?? 0.10;

    // Helper: la fecha de vigencia cubre todo el día indicado hasta las 23:59:59
    const isSubscriptionExpired = (endsAt: Date | string | null | undefined) => {
      if (!endsAt) return false;
      const end = new Date(endsAt);
      if (isNaN(end.getTime())) return false;
      end.setHours(23, 59, 59, 999);
      return end < new Date();
    };

    if (issuer.planType === "MONTHLY" || issuer.planType === "UNLIMITED") {
      if (isSubscriptionExpired(issuer.subscriptionEnds)) {
        return NextResponse.json({
          error: "Su plan ha expirado por fecha de vigencia. Por favor, renueve su plan para seguir facturando.",
        }, { status: 403 });
      }
    } else if (issuer.planType === "PACKAGE" || issuer.planType === "PACKAGE_200") {
      if (isSubscriptionExpired(issuer.subscriptionEnds)) {
        return NextResponse.json({
          error: "Su plan por paquete ha expirado por falta de pago o vigencia vencida. Renueve su plan para seguir facturando.",
        }, { status: 403 });
      }
      if (!issuer.unlimitedInvoices && (issuer.invoiceCredits ?? 0) < 1) {
        return NextResponse.json({
          error: "Ha consumido todas las facturas de su paquete. Adquiera un nuevo paquete o recargue saldo para continuar.",
        }, { status: 403 });
      }
    } else if (issuer.planType === "ANNUAL_SIGNATURE") {
      if (isSubscriptionExpired(issuer.subscriptionEnds)) {
        return NextResponse.json({
          error: "Su año de facturación incluido con la Firma Electrónica ha expirado. Renueve su plan para continuar.",
        }, { status: 403 });
      }
      if (!issuer.unlimitedInvoices && (issuer.invoiceCredits ?? 0) < 1) {
        return NextResponse.json({
          error: "Ha agotado el cupo de facturas incluido en su plan anual. Adquiera un paquete adicional para seguir facturando.",
        }, { status: 403 });
      }
    } else if (issuer.planType === "PAY_PER_INVOICE") {
      if (issuer.balance < pricePerInvoice) {
        return NextResponse.json({
          error: `Saldo insuficiente en su billetera ($${pricePerInvoice.toFixed(2)} mínimo requerido por factura). Recargue saldo para seguir facturando.`,
        }, { status: 403 });
      }
    }

    // 2. Obtener o Crear/Actualizar Cliente dinámicamente en caliente
    let clientObj = null;
    if (client) {
      const c = client;
      if (!c.identificacion || !c.nombres || !c.direccion) {
        return NextResponse.json({ error: "Datos del cliente incompletos (identificación, Razón Social o dirección faltante)." }, { status: 400 });
      }

      const existing = await db.client.findUnique({
        where: { identificacion: c.identificacion },
      });

      if (existing) {
        clientObj = await db.client.update({
          where: { id: existing.id },
          data: {
            nombres: c.nombres.toUpperCase(),
            tipoIdentificacion: c.tipoIdentificacion || "05",
            direccion: c.direccion,
            mail: c.mail || "cliente@email.com",
            celular: c.celular || "0999999999",
            telefono: c.telefono || null,
          },
        });
      } else {
        clientObj = await db.client.create({
          data: {
            identificacion: c.identificacion,
            nombres: c.nombres.toUpperCase(),
            tipoIdentificacion: c.tipoIdentificacion || "05",
            direccion: c.direccion,
            mail: c.mail || "cliente@email.com",
            celular: c.celular || "0999999999",
            telefono: c.telefono || null,
          },
        });
      }
    } else {
      clientObj = await db.client.findUnique({
        where: { id: parseInt(clientId, 10) },
      });
    }

    if (!clientObj) {
      return NextResponse.json({ error: "El cliente seleccionado o provisto no es válido." }, { status: 400 });
    }

    // Vincular cliente a la cartera de la empresa emisora para que quede visible en su sección de Clientes
    if (clientObj && issuer) {
      await db.issuerClient.upsert({
        where: {
          issuerId_clientId: {
            issuerId: issuer.id,
            clientId: clientObj.id,
          },
        },
        create: {
          issuerId: issuer.id,
          clientId: clientObj.id,
        },
        update: {},
      });
    }

    // 3. Registrar productos dinámicos (ítems rápidos sin registrar) en caliente
    const processedItems: any[] = [];
    for (const item of items) {
      if (item.isDynamic) {
        // Generar un código único
        const cleanName = item.nombre.toUpperCase();
        const isTemporary = !item.saveToCatalog;
        const codePrefix = isTemporary ? "TEMP-" : "PROD-";
        const randCode = codePrefix + Math.floor(1000 + Math.random() * 9000);
        
        // Crear producto dinámico en la base de datos para satisfacer la relación de clave foránea
        const tempProduct = await db.product.create({
          data: {
            nombre: cleanName,
            codigoPrincipal: item.codigoPrincipal || randCode,
            precio: parseFloat(item.precio),
            iva: parseFloat(item.iva !== undefined ? item.iva : "12"),
            descripcion: item.descripcion || (isTemporary ? "Producto temporal creado en factura" : "Producto manual guardado en catálogo"),
            imagen: item.imagen || null,
            issuerId: issuer.id,
          },
        });

        processedItems.push({
          productId: tempProduct.id,
          cantidad: parseFloat(item.cantidad),
          descuento: parseFloat(item.descuento || "0"),
          notaExtra1: item.notaExtra1 || null,
          notaExtra2: item.notaExtra2 || null,
        });
      } else {
        processedItems.push({
          productId: parseInt(item.productId, 10),
          cantidad: parseFloat(item.cantidad),
          descuento: parseFloat(item.descuento || "0"),
          notaExtra1: item.notaExtra1 || null,
          notaExtra2: item.notaExtra2 || null,
        });
      }
    }

    // 4. Determinar Punto de Emisión y Establecimiento
    let activeEstablecimiento = String(reqEstablecimiento || issuer.establecimiento || "001").padStart(3, "0");
    let activePuntoEmision = String(reqPuntoEmision || issuer.puntoEmision || "001").padStart(3, "0");
    let activeEmissionPointId: number | null = null;
    let startSec = issuer.startSecuencial || "1";

    if (reqEmissionPointId) {
      const foundEP = await db.emissionPoint.findFirst({
        where: { id: parseInt(reqEmissionPointId, 10), issuerId: issuer.id, activo: true }
      });
      if (foundEP) {
        activeEstablecimiento = foundEP.establecimiento;
        activePuntoEmision = foundEP.puntoEmision;
        activeEmissionPointId = foundEP.id;
        startSec = foundEP.secuencialInicio || "1";
      }
    } else {
      const foundEP = await db.emissionPoint.findFirst({
        where: { issuerId: issuer.id, establecimiento: activeEstablecimiento, puntoEmision: activePuntoEmision, activo: true }
      });
      if (foundEP) {
        activeEmissionPointId = foundEP.id;
        startSec = foundEP.secuencialInicio || "1";
      }
    }

    // 5. Generar el Secuencial de la Factura (Autoincrementado por punto de emisión)
    const existingInvoices = await db.invoice.findMany({
      where: { 
        issuerId: issuer.id,
        establecimiento: activeEstablecimiento,
        puntoEmision: activePuntoEmision,
      },
      select: { secuencial: true },
    });

    let maxSecInDb = 0;
    for (const inv of existingInvoices) {
      const num = parseInt(inv.secuencial, 10);
      if (!isNaN(num) && num > maxSecInDb) {
        maxSecInDb = num;
      }
    }

    const configuredStartSec = parseInt(startSec || "1", 10) || 1;
    const nextSecNum = Math.max(configuredStartSec, maxSecInDb + 1);
    const secuencial = String(nextSecNum).padStart(9, "0");

    // 6. Cargar productos procesados, calcular subtotales y totales
    const productIds = processedItems.map((i) => i.productId);
    const dbProducts = await db.product.findMany({
      where: { id: { in: productIds } },
    });

    const productsMap = new Map(dbProducts.map((p) => [p.id, p]));

    let subtotal0 = 0;
    let subtotalIva = 0;
    let totalDescuento = 0;
    let valorIva = 0;

    const xmlItems: any[] = [];
    const dbItemsData: any[] = [];

    for (const item of processedItems) {
      const product = productsMap.get(item.productId);
      if (!product) {
        return NextResponse.json({ error: `El producto con ID ${item.productId} no existe.` }, { status: 400 });
      }

      const cantidad = item.cantidad;
      const descuento = item.descuento;
      const subtotalItem = product.precio * cantidad;
      const baseImponible = subtotalItem - descuento;
      
      const itemIvaVal = baseImponible * (product.iva / 100);

      if (product.iva === 0) {
        subtotal0 += baseImponible;
      } else {
        subtotalIva += baseImponible;
        valorIva += itemIvaVal;
      }
      totalDescuento += descuento;

      // Guardar item en formato XML
      xmlItems.push({
        nombre: product.nombre,
        codigoPrincipal: product.codigoPrincipal,
        descripcion: product.descripcion,
        precioUnitario: product.precio,
        cantidad,
        descuento,
        ivaPercentage: product.iva,
      });

      // Guardar item para insertar en DB
      dbItemsData.push({
        productId: product.id,
        cantidad,
        precioUnitario: product.precio,
        descuento,
        total: baseImponible + itemIvaVal,
        notaExtra1: item.notaExtra1 || null,
        notaExtra2: item.notaExtra2 || null,
      });
    }

    const total = subtotal0 + subtotalIva + valorIva;
    const cleanFormaPago = pagos && pagos.length > 0 ? pagos[0].formaPago : (body.formaPago || "01");

    // 7. Guardar Factura en DB con estado CREADA
    let invoice = await db.invoice.create({
      data: {
        secuencial,
        establecimiento: activeEstablecimiento,
        puntoEmision: activePuntoEmision,
        emissionPointId: activeEmissionPointId,
        fechaEmision: new Date(),
        tipoAmbiente: issuer.ambiente,
        subtotal0,
        subtotalIva,
        valorIva,
        total,
        formaPago: cleanFormaPago,
        observaciones: observaciones || null,
        clientId: clientObj.id,
        issuerId: issuer.id,
        estado: "CREADA",
        items: {
          create: dbItemsData,
        },
      },
    });

    // Buscar configuración completa del Establecimiento activo (bajo el mismo RUC y Firma Electrónica del Emisor)
    const activeEstablishmentObj = await db.establishment.findFirst({
      where: { issuerId: issuer.id, codigo: activeEstablecimiento },
    });
    const effectiveRazonSocial = activeEstablishmentObj?.razonSocial || issuer.razonSocial;
    const effectiveNombreComercial = activeEstablishmentObj?.nombreComercial || issuer.nombreEmpresa;
    const effectiveDirMatriz = activeEstablishmentObj?.direccionMatriz || issuer.direccion;
    const direccionEstablecimientoFinal = activeEstablishmentObj?.direccion || issuer.direccion;
    const effectiveObligado = activeEstablishmentObj?.obligadoContabilidad ?? issuer.obligadoContabilidad;
    const effectiveRegimen = activeEstablishmentObj?.regimen || issuer.regimen;
    // En el establecimiento principal, el ambiente de Configuración Emisor (issuer.ambiente) siempre prevalece;
    // en sucursales secundarias usa el suyo o hereda el del emisor.
    const effectiveAmbiente = activeEstablishmentObj?.esPrincipal
      ? issuer.ambiente
      : (activeEstablishmentObj?.ambiente ?? issuer.ambiente);
    const effectiveLogo = activeEstablishmentObj?.logo || issuer.logo;
    const effectiveEmail = activeEstablishmentObj?.email || issuer.email;

    // Asegurar que la factura guarde el mismo tipoAmbiente efectivo
    if (invoice.tipoAmbiente !== effectiveAmbiente) {
      await db.invoice.update({
        where: { id: invoice.id },
        data: { tipoAmbiente: effectiveAmbiente },
      });
    }

    // 8. Generar el XML de la factura y su Clave de Acceso
    const xmlGenResult = generateInvoiceXml({
      secuencial,
      ambiente: effectiveAmbiente,
      establecimiento: activeEstablecimiento,
      puntoEmision: activePuntoEmision,
      fechaEmision: invoice.fechaEmision,
      formaPago: cleanFormaPago,
      pagos: pagos || undefined,
      emisor: {
        ruc: issuer.ruc,
        razonSocial: effectiveRazonSocial,
        nombreComercial: effectiveNombreComercial,
        direccionMatriz: effectiveDirMatriz,
        direccionEstablecimiento: direccionEstablecimientoFinal,
        obligadoContabilidad: effectiveObligado,
        regimen: effectiveRegimen,
      },
      comprador: {
        nombres: clientObj.nombres,
        tipoIdentificacion: clientObj.tipoIdentificacion,
        identificacion: clientObj.identificacion,
        direccion: clientObj.direccion,
        email: clientObj.mail,
      },
      items: xmlGenResultItemsMapeo(xmlItems),
    });

    const { xml: xmlUnsigned, claveAcceso } = xmlGenResult;

    // Actualizar la factura con la clave de acceso generada
    invoice = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        claveAcceso,
        xmlNoFirmado: xmlUnsigned,
      },
    });

    // 8. Firmar Digitalmente el XML
    const signResult = signDocument(xmlUnsigned, issuer.firmaElectronica, issuer.codigoSri);
    if (!signResult.success || !signResult.xmlSigned || !signResult.xmlSignedBase64) {
      await db.invoice.update({
        where: { id: invoice.id },
        data: { estado: "RECHAZADA" },
      });
      return NextResponse.json({
        error: `Error de firma digital: ${signResult.error || "No se pudo firmar el documento."}`,
        invoiceId: invoice.id,
        estado: "RECHAZADA",
      }, { status: 400 });
    }

    // Actualizar estado a FIRMADA
    invoice = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        estado: "FIRMADA",
      },
    });

    // 9. Enviar Comprobante al Web Service de Recepción del SRI (SOAP) usando el MISMO effectiveAmbiente del XML
    const recepcionResponse = await sriClient.validarComprobante(signResult.xmlSignedBase64, effectiveAmbiente);
    
    if (recepcionResponse.estado === "DEVUELTA" || recepcionResponse.estado === "ERROR") {
      const errorMsg = recepcionResponse.mensajes
        .map((m) => `${m.mensaje}${m.informacionAdicional ? ` (${m.informacionAdicional})` : ""}`)
        .join(" | ");

      await db.invoice.update({
        where: { id: invoice.id },
        data: {
          estado: "DEVUELTA",
        },
      });

      return NextResponse.json({
        error: `El SRI rechazó la recepción del comprobante: ${errorMsg}`,
        mensajes: recepcionResponse.mensajes,
        invoiceId: invoice.id,
        estado: "DEVUELTA",
        claveAcceso,
      }, { status: 400 });
    }

    // Actualizar a estado RECIBIDA
    invoice = await db.invoice.update({
      where: { id: invoice.id },
      data: { estado: "RECIBIDA" },
    });

    // 10. Consultar Estado en el Web Service de Autorización del SRI (SOAP)
    let autorizacionResponse = null;
    for (let intento = 1; intento <= 3; intento++) {
      await new Promise((res) => setTimeout(res, 2000));
      
      autorizacionResponse = await sriClient.autorizacionComprobante(claveAcceso, effectiveAmbiente);
      
      if (autorizacionResponse.estado === "AUTORIZADO") {
        break;
      }
      if (autorizacionResponse.estado === "NO AUTORIZADO") {
        break;
      }
    }

    if (!autorizacionResponse || autorizacionResponse.estado !== "AUTORIZADO") {
      const errorMsg = autorizacionResponse?.mensajes
        .map((m) => `${m.mensaje}${m.informacionAdicional ? ` (${m.informacionAdicional})` : ""}`)
        .join(" | ") || "Procesamiento demorado en el SRI.";

      // --- ACTUALIZAR EL SECUENCIAL DE INICIO DEL EMISOR EN LA DB ---
      const nextStartSecuencial = String(nextSecNum + 1).padStart(9, "0");
      await db.issuer.update({
        where: { id: issuer.id },
        data: { startSecuencial: nextStartSecuencial },
      });

      return NextResponse.json({
        warning: `Factura RECIBIDA por el SRI, pero la autorización está pendiente: ${errorMsg}`,
        invoiceId: invoice.id,
        estado: "RECIBIDA",
        claveAcceso,
      });
    }

    // 11. Factura Autorizada con Éxito! Guardar los datos de autorización
    const xmlAutorizadoStr = autorizacionResponse.comprobanteXml || signResult.xmlSigned;
    
    // Generar PDF RIDE
    const formaPagoMap: { [key: string]: string } = {
      "01": "SIN UTILIZACION DEL SISTEMA FINANCIERO",
      "15": "COMPENSACION DE DEUDAS",
      "16": "TARJETA DE DEBITO",
      "17": "DINERO ELECTRONICO",
      "18": "TARJETA PREPAGO",
      "19": "TARJETA DE CREDITO",
      "20": "OTROS CON UTILIZACION DEL SISTEMA FINANCIERO",
      "21": "ENDOSO DE TITULOS",
    };
    
    let formaPagoText = "";
    if (pagos && Array.isArray(pagos) && pagos.length > 0) {
      formaPagoText = pagos
        .map((p) => `${formaPagoMap[p.formaPago] || "OTROS"} ($${parseFloat(p.total).toFixed(2)})`)
        .join(" | ");
    } else {
      formaPagoText = formaPagoMap[cleanFormaPago] || "SIN UTILIZACION DEL SISTEMA FINANCIERO";
    }

    const formattedItems = dbProducts.map((p) => {
      const reqItem = processedItems.find((i) => i.productId === p.id);
      const cant = reqItem.cantidad;
      const desc = reqItem.descuento;
      const totalSinImp = p.precio * cant - desc;
      const totalConImp = totalSinImp * (1 + p.iva / 100);
      return {
        codigoPrincipal: p.codigoPrincipal,
        nombre: p.nombre,
        cantidad: cant,
        precioUnitario: p.precio,
        descuento: desc,
        total: totalConImp,
      };
    });

    const fechaEmisionFormatted = getEcuadorDateParts(invoice.fechaEmision).fechaSlash;

    // Generar Buffer del PDF
    const pdfBuffer = await generateRidePdf({
      secuencial,
      establecimiento: activeEstablecimiento,
      puntoEmision: activePuntoEmision,
      claveAcceso,
      numeroAutorizacion: autorizacionResponse.numeroAutorizacion,
      fechaAutorizacion: autorizacionResponse.fechaAutorizacion,
      ambiente: effectiveAmbiente,
      tipoEmision: "1",
      fechaEmision: fechaEmisionFormatted,
      formaPagoText,
      subtotal0,
      subtotalIva,
      valorIva,
      ivaPercentage: dbProducts[0]?.iva || 12,
      total,
      emisor: {
        ruc: issuer.ruc,
        razonSocial: effectiveRazonSocial,
        nombreComercial: effectiveNombreComercial,
        direccionMatriz: effectiveDirMatriz,
        direccionEstablecimiento: direccionEstablecimientoFinal,
        obligadoContabilidad: effectiveObligado,
        regimen: effectiveRegimen,
        logo: effectiveLogo, // Logo propio del establecimiento o del emisor
      },
      comprador: {
        nombres: clientObj.nombres,
        identificacion: clientObj.identificacion,
        tipoIdentificacion: clientObj.tipoIdentificacion,
        direccion: clientObj.direccion,
        email: clientObj.mail,
      },
      items: formattedItems,
    });

    const pdfBase64 = pdfBuffer.toString("base64");

    invoice = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        estado: "AUTORIZADA",
        xmlAutorizado: xmlAutorizadoStr,
        pdfRIDE: null,
      },
    });

    // --- ACTUALIZAR EL SECUENCIAL DE INICIO DEL PUNTO DE EMISIÓN EN LA DB ---
    const nextStartSecuencial = String(nextSecNum + 1).padStart(9, "0");
    if (activeEmissionPointId) {
      await db.emissionPoint.update({
        where: { id: activeEmissionPointId },
        data: { secuencialInicio: nextStartSecuencial },
      });
    }

    if (activePuntoEmision === (issuer.puntoEmision || "001") && activeEstablecimiento === (issuer.establecimiento || "001")) {
      await db.issuer.update({
        where: { id: issuer.id },
        data: {
          startSecuencial: nextStartSecuencial,
        },
      });
    }

    // --- COBRO SAAS: DEDUCIR TARIFA O CRÉDITO DE FACTURA SEGÚN EL PLAN ---
    if (issuer.planType === "PAY_PER_INVOICE") {
      await db.issuer.update({
        where: { id: issuer.id },
        data: {
          balance: {
            decrement: pricePerInvoice,
          },
        },
      });
    } else if (
      issuer.planType === "PACKAGE" ||
      issuer.planType === "PACKAGE_200" ||
      (issuer.planType === "ANNUAL_SIGNATURE" && !issuer.unlimitedInvoices)
    ) {
      await db.issuer.update({
        where: { id: issuer.id },
        data: {
          invoiceCredits: {
            decrement: 1,
          },
        },
      });
    }

    // 12. Enviar Factura por Correo Electrónico (Segundo plano no bloqueante para respuesta instantánea en POS)
    sendInvoiceEmail({
      to: clientObj.mail,
      issuerEmail: effectiveEmail,
      ruc: issuer.ruc,
      claveAcceso: claveAcceso,
      invoiceNumber: `${activeEstablecimiento}-${activePuntoEmision}-${secuencial}`,
      xmlContent: xmlAutorizadoStr,
      pdfBuffer: pdfBuffer,
      businessName: effectiveNombreComercial || effectiveRazonSocial,
      customerName: clientObj.nombres,
    }).catch((emailErr) => {
      console.warn("Fallo al enviar correo de la factura en segundo plano:", emailErr);
    });

    return NextResponse.json({
      success: true,
      invoiceId: invoice.id,
      secuencial,
      estado: "AUTORIZADA",
      claveAcceso,
      numeroAutorizacion: autorizacionResponse.numeroAutorizacion,
    });
  } catch (error: any) {
    console.error("POST /api/invoices error:", error);
    return NextResponse.json({ error: `Fallo interno del servidor en facturación: ${error.message || error}` }, { status: 500 });
  }
}

// Auxiliar para mapeo tipado
function xmlGenResultItemsMapeo(items: any[]): any[] {
  return items.map((item) => ({
    nombre: item.nombre,
    codigoPrincipal: item.codigoPrincipal,
    descripcion: item.descripcion,
    precioUnitario: item.precioUnitario,
    cantidad: item.cantidad,
    descuento: item.descuento,
    ivaPercentage: item.ivaPercentage,
  }));
}
