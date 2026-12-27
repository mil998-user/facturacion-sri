import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { db } from "@/lib/db";
import { SriClient } from "@/lib/sri/sri-client";

const sriClient = new SriClient();
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  parseTagValue: false,
  removeNSPrefix: true,
});

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function parseEcuadorDate(fechaStr?: string, claveFallback?: string): Date {
  if (fechaStr && /^\d{2}\/\d{2}\/\d{4}$/.test(fechaStr.trim())) {
    const [dd, mm, yyyy] = fechaStr.trim().split("/").map((n) => parseInt(n, 10));
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yyyy >= 2000) {
      return new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
    }
  }
  if (claveFallback && /^\d{8}/.test(claveFallback)) {
    const dd = parseInt(claveFallback.slice(0, 2), 10);
    const mm = parseInt(claveFallback.slice(2, 4), 10);
    const yyyy = parseInt(claveFallback.slice(4, 8), 10);
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yyyy >= 2000) {
      return new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
    }
  }
  return new Date();
}

function safeFloat(val: unknown, fallback = 0): number {
  const n = parseFloat(String(val ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

function inferTipoIdentificacion(id: string): string {
  const clean = id.trim();
  if (clean === "9999999999999") return "07";
  if (/^\d{13}$/.test(clean)) return "04";
  if (/^\d{10}$/.test(clean)) return "05";
  return "06";
}

function isPlaceholderEmail(val?: string | null): boolean {
  const s = (val || "").trim().toLowerCase();
  return !s || s === "cliente@email.com" || s === "sin@correo.com" || s === "s/n";
}

function isPlaceholderPhone(val?: string | null): boolean {
  const s = (val || "").trim();
  return !s || s === "0999999999" || s === "9999999999" || s === "0000000000" || s.toLowerCase() === "s/n";
}

function isPlaceholderAddress(val?: string | null): boolean {
  const s = (val || "").trim().toLowerCase();
  return !s || s === "s/n" || s === "sin direccion" || s === "sin dirección" || s === "n/a" || s === "-";
}

export interface PdfFallbackRecord {
  claveAcceso: string;
  fecha?: string;
  persona?: string;
  identificacion?: string;
  neto?: number;
  impuesto?: number;
  total?: number;
  estadoFiscal?: string;
}

export interface BulkClientRecord {
  identificacion: string;
  nombres: string;
  mail?: string;
  celular?: string;
  direccion?: string;
  tipoIdentificacion?: string;
}

export interface ImportItemResult {
  claveAcceso: string;
  secuencial: string;
  status: "imported" | "updated" | "imported_pdf" | "exists" | "not_authorized" | "wrong_ruc" | "not_invoice" | "error";
  clientName?: string;
  total?: number;
  fechaEmision?: string;
  message?: string;
}

async function importFromFacturaXml(
  issuer: { id: number; ruc: string },
  emissionPoints: Array<{ id: number; establecimiento: string; puntoEmision: string }>,
  rawXml: string,
  updateExisting = false
): Promise<ImportItemResult> {
  // Soporta XML envuelto en <autorizacion><comprobante><![CDATA[...]]></comprobante></autorizacion> o <factura> directo
  const outerParsed = xmlParser.parse(rawXml);
  let facturaXmlStr = rawXml;
  let factura = outerParsed?.factura;

  if (!factura && outerParsed?.autorizacion?.comprobante) {
    facturaXmlStr = String(outerParsed.autorizacion.comprobante);
    const innerParsed = xmlParser.parse(facturaXmlStr);
    factura = innerParsed?.factura;
  }

  if (!factura || !factura.infoFactura || !factura.infoTributaria) {
    return {
      claveAcceso: "",
      secuencial: "XML",
      status: "error",
      message: "El archivo XML no corresponde a una Factura electrónica válida del SRI.",
    };
  }

  const infoTrib = factura.infoTributaria;
  const infoFac = factura.infoFactura;
  const claveAcceso = String(infoTrib.claveAcceso || "").replace(/\D/g, "");
  const codDoc = String(infoTrib.codDoc || claveAcceso.slice(8, 10)).padStart(2, "0");
  const estab = String(infoTrib.estab || "001").padStart(3, "0");
  const ptoEmi = String(infoTrib.ptoEmi || "001").padStart(3, "0");
  const secuencial = String(infoTrib.secuencial || "000000001").padStart(9, "0");
  const numeroFactura = `${estab}-${ptoEmi}-${secuencial}`;
  const rucXml = String(infoTrib.ruc || claveAcceso.slice(10, 23));
  const ambienteClave = String(infoTrib.ambiente || claveAcceso[23] || "2") === "1" ? 1 : 2;

  if (claveAcceso.length !== 49) {
    return {
      claveAcceso,
      secuencial: numeroFactura,
      status: "error",
      message: "Clave de acceso inválida dentro del XML.",
    };
  }

  if (codDoc !== "01") {
    return {
      claveAcceso,
      secuencial: numeroFactura,
      status: "not_invoice",
      message: `Comprobante tipo ${codDoc} omitido (solo se importan Facturas tipo 01).`,
    };
  }

  if (rucXml !== issuer.ruc) {
    return {
      claveAcceso,
      secuencial: numeroFactura,
      status: "wrong_ruc",
      message: `El RUC del XML (${rucXml}) no coincide con tu empresa (${issuer.ruc}).`,
    };
  }

  const existing = await db.invoice.findUnique({
    where: { claveAcceso },
    select: { id: true, total: true, xmlAutorizado: true },
  });

  if (existing && !updateExisting) {
    return {
      claveAcceso,
      secuencial: numeroFactura,
      status: "exists",
      total: existing.total,
      message: "Ya existe en tu historial.",
    };
  }

  const fechaEmisionStr = String(infoFac.fechaEmision || "");
  const fechaEmision = parseEcuadorDate(fechaEmisionStr, claveAcceso);

  const camposAdicionales = toArray(factura.infoAdicional?.campoAdicional);
  let clientEmail = "";
  let clientPhone = "";
  let clientAddressExtra = "";
  for (const campo of camposAdicionales) {
    const nombre = String(campo?.["@_nombre"] || "").toLowerCase();
    const valor = String(campo?.["#text"] ?? (typeof campo === "string" ? campo : "")).trim();
    if (!valor) continue;
    if (!clientEmail && (nombre.includes("correo") || nombre.includes("email") || nombre.includes("mail") || valor.includes("@"))) {
      if (valor.includes("@")) clientEmail = valor;
    }
    if (!clientPhone && (nombre.includes("tel") || nombre.includes("cel") || nombre.includes("movil") || nombre.includes("phone"))) {
      clientPhone = valor;
    }
    if (!clientAddressExtra && (nombre.includes("dir") || nombre.includes("ciudad"))) {
      clientAddressExtra = valor;
    }
  }

  const identificacionComprador = String(infoFac.identificacionComprador || "9999999999999").trim();
  const razonSocialComprador = String(infoFac.razonSocialComprador || "CONSUMIDOR FINAL").trim().toUpperCase();
  const tipoIdentificacionComprador = String(
    infoFac.tipoIdentificacionComprador || inferTipoIdentificacion(identificacionComprador)
  ).trim();
  const direccionComprador = String(infoFac.direccionComprador || clientAddressExtra || "S/N").trim();

  const totalImpuestos = toArray(infoFac.totalConImpuestos?.totalImpuesto);
  let subtotal0 = 0;
  let subtotalIva = 0;
  let valorIva = 0;

  for (const imp of totalImpuestos) {
    const codigo = String(imp?.codigo || "");
    const codigoPorcentaje = String(imp?.codigoPorcentaje || "");
    const base = safeFloat(imp?.baseImponible, 0);
    const val = safeFloat(imp?.valor, 0);

    if (codigo === "2") {
      if (val > 0 || (codigoPorcentaje !== "0" && codigoPorcentaje !== "6" && codigoPorcentaje !== "7")) {
        subtotalIva += base;
        valorIva += val;
      } else {
        subtotal0 += base;
      }
    }
  }

  const totalSinImpuestos = safeFloat(infoFac.totalSinImpuestos, 0);
  const importeTotal = safeFloat(infoFac.importeTotal, totalSinImpuestos + valorIva);
  if (subtotal0 === 0 && subtotalIva === 0 && totalSinImpuestos > 0) {
    subtotal0 = totalSinImpuestos;
  }

  const pagos = toArray(infoFac.pagos?.pago);
  const formaPago = String(pagos[0]?.formaPago || "01").trim();

  let clientObj = await db.client.findUnique({
    where: { identificacion: identificacionComprador },
  });

  if (clientObj) {
    const shouldUpdateEmail = !isPlaceholderEmail(clientEmail) && isPlaceholderEmail(clientObj.mail);
    const shouldUpdatePhone = !isPlaceholderPhone(clientPhone) && isPlaceholderPhone(clientObj.celular);
    const shouldUpdateDir = !isPlaceholderAddress(direccionComprador) && isPlaceholderAddress(clientObj.direccion);

    if (shouldUpdateEmail || shouldUpdatePhone || shouldUpdateDir) {
      clientObj = await db.client.update({
        where: { id: clientObj.id },
        data: {
          mail: shouldUpdateEmail ? clientEmail : clientObj.mail,
          celular: shouldUpdatePhone ? clientPhone : clientObj.celular,
          direccion: shouldUpdateDir ? direccionComprador : clientObj.direccion,
        },
      });
    }
  } else {
    clientObj = await db.client.create({
      data: {
        identificacion: identificacionComprador,
        nombres: razonSocialComprador,
        tipoIdentificacion: tipoIdentificacionComprador,
        direccion: direccionComprador || "S/N",
        mail: clientEmail || "cliente@email.com",
        celular: clientPhone || "0999999999",
      },
    });
  }

  await db.issuerClient.upsert({
    where: { issuerId_clientId: { issuerId: issuer.id, clientId: clientObj.id } },
    create: { issuerId: issuer.id, clientId: clientObj.id },
    update: {},
  });

  const detallesRaw = toArray(factura.detalles?.detalle);
  const itemsToCreate: Array<{
    productId: number;
    cantidad: number;
    precioUnitario: number;
    descuento: number;
    total: number;
  }> = [];

  for (let idx = 0; idx < detallesRaw.length; idx++) {
    const det = detallesRaw[idx];
    const rawCode = String(det?.codigoPrincipal || det?.codigoAuxiliar || `IMP-${idx + 1}`).trim();
    const codigoPrincipal = (rawCode || `IMP-${idx + 1}`).slice(0, 60);
    const descripcion = String(det?.descripcion || "Producto / Servicio").trim().slice(0, 250);
    const cantidad = safeFloat(det?.cantidad, 1) || 1;
    const precioUnitario = safeFloat(det?.precioUnitario, 0);
    const descuento = safeFloat(det?.descuento, 0);
    const precioTotalSinImp = safeFloat(det?.precioTotalSinImpuesto, precioUnitario * cantidad - descuento);

    const itemImps = toArray(det?.impuestos?.impuesto);
    let itemIvaRate = 0;
    let itemIvaVal = 0;
    for (const imp of itemImps) {
      if (String(imp?.codigo || "") === "2") {
        itemIvaRate = safeFloat(imp?.tarifa, 0);
        itemIvaVal += safeFloat(imp?.valor, 0);
      }
    }

    let product = await db.product.findUnique({
      where: { issuerId_codigoPrincipal: { issuerId: issuer.id, codigoPrincipal } },
    });

    if (!product) {
      product = await db.product.create({
        data: {
          issuerId: issuer.id,
          codigoPrincipal,
          nombre: descripcion,
          precio: precioUnitario,
          iva: itemIvaRate,
          descripcion: "Importado automáticamente desde XML oficial del SRI",
        },
      });
    }

    itemsToCreate.push({
      productId: product.id,
      cantidad,
      precioUnitario,
      descuento,
      total: Number((precioTotalSinImp + itemIvaVal).toFixed(2)),
    });
  }

  const matchedEp = emissionPoints.find(
    (ep) => ep.establecimiento === estab && ep.puntoEmision === ptoEmi
  );

  if (existing) {
    // Modo reparación: actualizar factura existente con datos reales del XML y reemplazar ítems genéricos
    await db.$transaction([
      db.invoiceItem.deleteMany({ where: { invoiceId: existing.id } }),
      db.invoice.update({
        where: { id: existing.id },
        data: {
          clientId: clientObj.id,
          emissionPointId: matchedEp?.id ?? undefined,
          establecimiento: estab,
          puntoEmision: ptoEmi,
          secuencial,
          xmlAutorizado: facturaXmlStr,
          estado: "AUTORIZADA",
          fechaEmision,
          tipoAmbiente: ambienteClave,
          subtotal0: Number(subtotal0.toFixed(2)),
          subtotalIva: Number(subtotalIva.toFixed(2)),
          valorIva: Number(valorIva.toFixed(2)),
          total: Number(importeTotal.toFixed(2)),
          formaPago,
          observaciones: "Factura histórica completa sincronizada desde XML oficial SRI.",
          items: { create: itemsToCreate },
        },
      }),
    ]);

    return {
      claveAcceso,
      secuencial: numeroFactura,
      status: "updated",
      clientName: razonSocialComprador,
      total: Number(importeTotal.toFixed(2)),
      fechaEmision: fechaEmisionStr,
      message: "Corregida con XML oficial, montos reales e ítems detallados.",
    };
  }

  await db.invoice.create({
    data: {
      issuerId: issuer.id,
      clientId: clientObj.id,
      emissionPointId: matchedEp?.id ?? null,
      establecimiento: estab,
      puntoEmision: ptoEmi,
      secuencial,
      claveAcceso,
      xmlAutorizado: facturaXmlStr,
      estado: "AUTORIZADA",
      fechaEmision,
      tipoAmbiente: ambienteClave,
      subtotal0: Number(subtotal0.toFixed(2)),
      subtotalIva: Number(subtotalIva.toFixed(2)),
      valorIva: Number(valorIva.toFixed(2)),
      total: Number(importeTotal.toFixed(2)),
      formaPago,
      observaciones: "Factura histórica importada con XML oficial del SRI.",
      items: { create: itemsToCreate },
    },
  });

  return {
    claveAcceso,
    secuencial: numeroFactura,
    status: "imported",
    clientName: razonSocialComprador,
    total: Number(importeTotal.toFixed(2)),
    fechaEmision: fechaEmisionStr,
  };
}

export async function POST(request: Request) {
  try {
    const issuerIdHeader = request.headers.get("x-issuer-id");
    const issuer = issuerIdHeader
      ? await db.issuer.findUnique({ where: { id: parseInt(issuerIdHeader, 10) } })
      : await db.issuer.findFirst();

    if (!issuer) {
      return NextResponse.json(
        { error: "No se encontró el emisor activo para realizar la importación." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const allowPdfFallback: boolean = body?.allowPdfFallback !== false;
    const updateExisting: boolean = Boolean(body?.updateExisting);

    // 0) Sincronización / enriquecimiento masivo de Clientes (sin duplicar ni perder datos reales)
    if (Array.isArray(body?.clients) && body.clients.length > 0) {
      const clientBatch: BulkClientRecord[] = body.clients.slice(0, 100);
      let created = 0;
      let updated = 0;
      let skipped = 0;

      for (const c of clientBatch) {
        const identificacion = String(c?.identificacion || "").trim();
        const nombres = String(c?.nombres || "").trim().toUpperCase();
        if (!identificacion || !nombres) {
          skipped++;
          continue;
        }

        const cleanMail = String(c?.mail || "").trim();
        const cleanCel = String(c?.celular || "").trim();
        const cleanDir = String(c?.direccion || "").trim();
        const tipoId = String(c?.tipoIdentificacion || inferTipoIdentificacion(identificacion)).trim();

        const existingClient = await db.client.findUnique({
          where: { identificacion },
        });

        let clientId: number;
        if (existingClient) {
          const nextMail = !isPlaceholderEmail(cleanMail) ? cleanMail : existingClient.mail;
          const nextCel = !isPlaceholderPhone(cleanCel) ? cleanCel : existingClient.celular;
          const nextDir = !isPlaceholderAddress(cleanDir) ? cleanDir : existingClient.direccion;
          const nextNombres = nombres.length > existingClient.nombres.length ? nombres : existingClient.nombres;

          await db.client.update({
            where: { id: existingClient.id },
            data: {
              nombres: nextNombres,
              tipoIdentificacion: tipoId || existingClient.tipoIdentificacion,
              mail: nextMail,
              celular: nextCel,
              direccion: nextDir,
            },
          });
          clientId = existingClient.id;
          updated++;
        } else {
          const newClient = await db.client.create({
            data: {
              identificacion,
              nombres,
              tipoIdentificacion: tipoId,
              mail: !isPlaceholderEmail(cleanMail) ? cleanMail : "cliente@email.com",
              celular: !isPlaceholderPhone(cleanCel) ? cleanCel : "0999999999",
              direccion: !isPlaceholderAddress(cleanDir) ? cleanDir : "S/N",
            },
          });
          clientId = newClient.id;
          created++;
        }

        await db.issuerClient.upsert({
          where: { issuerId_clientId: { issuerId: issuer.id, clientId } },
          create: { issuerId: issuer.id, clientId },
          update: {},
        });
      }

      return NextResponse.json({
        success: true,
        clientsSummary: { processed: clientBatch.length, created, updated, skipped },
      });
    }

    const emissionPoints = await db.emissionPoint.findMany({
      where: { issuerId: issuer.id },
    });

    const results: ImportItemResult[] = [];
    let importedCount = 0;
    let updatedCount = 0;
    let importedPdfCount = 0;
    let existsCount = 0;
    let notAuthorizedCount = 0;
    let errorCount = 0;

    // A) Importación directa de archivos XML oficiales del SRI (con opción de reparar existentes)
    if (Array.isArray(body?.xmlFiles) && body.xmlFiles.length > 0) {
      const xmlBatch = body.xmlFiles.slice(0, 25);
      for (const fileObj of xmlBatch) {
        try {
          const resItem = await importFromFacturaXml(
            issuer,
            emissionPoints,
            String(fileObj?.content || ""),
            updateExisting
          );
          if (resItem.status === "imported") importedCount++;
          else if (resItem.status === "updated") updatedCount++;
          else if (resItem.status === "exists") existsCount++;
          else errorCount++;
          results.push(resItem);
        } catch (err: any) {
          errorCount++;
          results.push({
            claveAcceso: "",
            secuencial: fileObj?.fileName || "XML",
            status: "error",
            message: err?.message || "Error al procesar archivo XML.",
          });
        }
      }

      // Limpiar producto temporal HIST-SRI si ya no tiene ítems referenciándolo
      if (body?.cleanupPlaceholder) {
        const histProd = await db.product.findUnique({
          where: { issuerId_codigoPrincipal: { issuerId: issuer.id, codigoPrincipal: "HIST-SRI" } },
          select: { id: true, _count: { select: { invoiceItems: true } } },
        });
        if (histProd && histProd._count.invoiceItems === 0) {
          await db.product.delete({ where: { id: histProd.id } }).catch(() => {});
        }
      }

      return NextResponse.json({
        success: true,
        summary: {
          processed: xmlBatch.length,
          imported: importedCount,
          updated: updatedCount,
          importedPdf: importedPdfCount,
          exists: existsCount,
          notAuthorized: notAuthorizedCount,
          errors: errorCount,
        },
        results,
      });
    }

    // B) Importación por claves de acceso (con respaldo estructurado de PDF si SRI archivó el comprobante)
    const normalizedRecords: PdfFallbackRecord[] = [];
    const seen = new Set<string>();

    if (Array.isArray(body?.records) && body.records.length > 0) {
      for (const rec of body.records) {
        const cleaned = String(rec?.claveAcceso || "").replace(/\D/g, "");
        if (cleaned.length === 49 && !seen.has(cleaned)) {
          seen.add(cleaned);
          normalizedRecords.push({
            claveAcceso: cleaned,
            fecha: rec?.fecha,
            persona: rec?.persona,
            identificacion: rec?.identificacion,
            neto: typeof rec?.neto === "number" ? rec.neto : undefined,
            impuesto: typeof rec?.impuesto === "number" ? rec.impuesto : undefined,
            total: typeof rec?.total === "number" ? rec.total : undefined,
            estadoFiscal: rec?.estadoFiscal,
          });
        }
      }
    } else if (Array.isArray(body?.clavesAcceso)) {
      for (const item of body.clavesAcceso) {
        const cleaned = String(item || "").replace(/\D/g, "");
        if (cleaned.length === 49 && !seen.has(cleaned)) {
          seen.add(cleaned);
          normalizedRecords.push({ claveAcceso: cleaned });
        }
      }
    }

    if (normalizedRecords.length === 0) {
      return NextResponse.json(
        { error: "No se recibieron claves de acceso válidas de 49 dígitos." },
        { status: 400 }
      );
    }

    const batch = normalizedRecords.slice(0, 25);

    let historicalProduct: { id: number } | null = null;
    const getHistoricalProduct = async () => {
      if (historicalProduct) return historicalProduct;
      const code = "HIST-SRI";
      let prod = await db.product.findUnique({
        where: { issuerId_codigoPrincipal: { issuerId: issuer.id, codigoPrincipal: code } },
        select: { id: true },
      });
      if (!prod) {
        prod = await db.product.create({
          data: {
            issuerId: issuer.id,
            codigoPrincipal: code,
            nombre: "Factura histórica importada (Resumen PDF)",
            precio: 0,
            iva: 0,
            descripcion: "Ítem resumen creado automáticamente para facturas históricas archivadas en el SRI.",
          },
          select: { id: true },
        });
      }
      historicalProduct = prod;
      return prod;
    };

    for (const rec of batch) {
      const claveAcceso = rec.claveAcceso;
      const tipoComp = claveAcceso.slice(8, 10);
      const rucClave = claveAcceso.slice(10, 23);
      const ambienteClave = claveAcceso[23] === "1" ? 1 : 2;
      const estabClave = claveAcceso.slice(24, 27);
      const ptoEmiClave = claveAcceso.slice(27, 30);
      const secClave = claveAcceso.slice(30, 39);
      const numeroFactura = `${estabClave}-${ptoEmiClave}-${secClave}`;

      if (rucClave !== issuer.ruc) {
        errorCount++;
        results.push({
          claveAcceso,
          secuencial: numeroFactura,
          status: "wrong_ruc",
          message: `El RUC de la clave (${rucClave}) no coincide con tu empresa (${issuer.ruc}).`,
        });
        continue;
      }

      if (tipoComp !== "01") {
        errorCount++;
        results.push({
          claveAcceso,
          secuencial: numeroFactura,
          status: "not_invoice",
          message: `Comprobante tipo ${tipoComp} omitido (solo se importan Facturas tipo 01).`,
        });
        continue;
      }

      const alreadyExists = await db.invoice.findUnique({
        where: { claveAcceso },
        select: { id: true, total: true },
      });

      if (alreadyExists) {
        existsCount++;
        results.push({
          claveAcceso,
          secuencial: numeroFactura,
          status: "exists",
          total: alreadyExists.total,
          message: "Ya existe en tu historial.",
        });
        continue;
      }

      try {
        const estadoPdf = String(rec.estadoFiscal || "").toUpperCase();
        const isAuthorizedOrCompletedInPdf =
          estadoPdf === "AUTORIZADO" ||
          estadoPdf === "AUTORIZADA" ||
          estadoPdf === "COMPLETADO" ||
          estadoPdf === "COMPLETADA" ||
          estadoPdf === "";

        const isValidHistoricalPdf =
          allowPdfFallback &&
          Boolean(rec.persona || rec.identificacion) &&
          isAuthorizedOrCompletedInPdf;

        const invoiceDateFromKey = parseEcuadorDate(rec.fecha, claveAcceso);
        const ageDays = (Date.now() - invoiceDateFromKey.getTime()) / (1000 * 60 * 60 * 24);

        let aut: Awaited<ReturnType<typeof sriClient.autorizacionComprobante>> | null = null;
        if (!isValidHistoricalPdf || ageDays <= 95) {
          aut = await sriClient.autorizacionComprobante(claveAcceso, ambienteClave);
          if (aut.estado === "AUTORIZADO" && aut.comprobanteXml) {
            const xmlRes = await importFromFacturaXml(issuer, emissionPoints, aut.comprobanteXml, updateExisting);
            if (xmlRes.status === "imported") importedCount++;
            else if (xmlRes.status === "updated") updatedCount++;
            else if (xmlRes.status === "exists") existsCount++;
            else errorCount++;
            results.push(xmlRes);
            continue;
          }
        }

        if (isValidHistoricalPdf) {
          const identificacion = String(rec.identificacion || "9999999999999").trim();
          const nombres = String(rec.persona || "CONSUMIDOR FINAL").trim().toUpperCase();
          const tipoId = inferTipoIdentificacion(identificacion);
          const fechaEmision = parseEcuadorDate(rec.fecha, claveAcceso);
          const neto = safeFloat(rec.neto, 0);
          const impuesto = safeFloat(rec.impuesto, 0);
          const total = safeFloat(rec.total, neto + impuesto);
          const subtotalIva = impuesto > 0 ? neto : 0;
          const subtotal0 = impuesto > 0 ? 0 : neto;

          let clientObj = await db.client.findUnique({
            where: { identificacion },
          });

          if (!clientObj) {
            clientObj = await db.client.create({
              data: {
                identificacion,
                nombres,
                tipoIdentificacion: tipoId,
                direccion: "S/N",
                mail: "cliente@email.com",
                celular: "0999999999",
              },
            });
          }

          await db.issuerClient.upsert({
            where: { issuerId_clientId: { issuerId: issuer.id, clientId: clientObj.id } },
            create: { issuerId: issuer.id, clientId: clientObj.id },
            update: {},
          });

          const histProd = await getHistoricalProduct();
          const matchedEp = emissionPoints.find(
            (ep) => ep.establecimiento === estabClave && ep.puntoEmision === ptoEmiClave
          );

          await db.invoice.create({
            data: {
              issuerId: issuer.id,
              clientId: clientObj.id,
              emissionPointId: matchedEp?.id ?? null,
              establecimiento: estabClave,
              puntoEmision: ptoEmiClave,
              secuencial: secClave,
              claveAcceso,
              xmlAutorizado: null,
              estado: "AUTORIZADA",
              fechaEmision,
              tipoAmbiente: ambienteClave,
              subtotal0: Number(subtotal0.toFixed(2)),
              subtotalIva: Number(subtotalIva.toFixed(2)),
              valorIva: Number(impuesto.toFixed(2)),
              total: Number(total.toFixed(2)),
              formaPago: "01",
              observaciones: `Factura histórica importada desde reporte PDF (archivada en Web Service SRI · Estado origen: ${estadoPdf || "AUTORIZADO"}).`,
              items: {
                create: [
                  {
                    productId: histProd.id,
                    cantidad: 1,
                    precioUnitario: Number(neto.toFixed(2)),
                    descuento: 0,
                    total: Number(total.toFixed(2)),
                  },
                ],
              },
            },
          });

          importedPdfCount++;
          results.push({
            claveAcceso,
            secuencial: numeroFactura,
            status: "imported_pdf",
            clientName: nombres,
            total: Number(total.toFixed(2)),
            fechaEmision: rec.fecha || `${claveAcceso.slice(0, 2)}/${claveAcceso.slice(2, 4)}/${claveAcceso.slice(4, 8)}`,
            message: "Importada desde reporte PDF (SRI ya archivó el XML por antigüedad).",
          });
          continue;
        }

        notAuthorizedCount++;
        const sriMsg =
          aut?.mensajes?.[0]?.informacionAdicional ||
          aut?.mensajes?.[0]?.mensaje ||
          `Comprobante no disponible en Web Service SRI (${aut?.estado || "NO AUTORIZADO"}).`;
        results.push({
          claveAcceso,
          secuencial: numeroFactura,
          status: "not_authorized",
          clientName: rec.persona,
          message: estadoPdf ? `Estado en reporte: ${estadoPdf} · ${sriMsg}` : sriMsg,
        });
      } catch (err: any) {
        errorCount++;
        results.push({
          claveAcceso,
          secuencial: numeroFactura,
          status: "error",
          message: err?.message || "Error inesperado al importar comprobante.",
        });
      }
    }

    return NextResponse.json({
      success: true,
      summary: {
        processed: batch.length,
        imported: importedCount,
        updated: updatedCount,
        importedPdf: importedPdfCount,
        exists: existsCount,
        notAuthorized: notAuthorizedCount,
        errors: errorCount,
      },
      results,
    });
  } catch (error: any) {
    console.error("Error en POST /api/invoices/import-sri:", error);
    return NextResponse.json(
      { error: "Fallo interno al importar facturas desde el SRI: " + (error?.message || error) },
      { status: 500 }
    );
  }
}
