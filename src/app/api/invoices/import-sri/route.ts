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

function parseEcuadorDate(fechaStr?: string): Date {
  if (fechaStr && /^\d{2}\/\d{2}\/\d{4}$/.test(fechaStr.trim())) {
    const [dd, mm, yyyy] = fechaStr.trim().split("/").map((n) => parseInt(n, 10));
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yyyy >= 2000) {
      // Mediodía UTC (07:00 Ecuador) para evitar saltos de día por zona horaria
      return new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
    }
  }
  return new Date();
}

function safeFloat(val: unknown, fallback = 0): number {
  const n = parseFloat(String(val ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

export interface ImportItemResult {
  claveAcceso: string;
  secuencial: string;
  status: "imported" | "exists" | "not_authorized" | "wrong_ruc" | "not_invoice" | "error";
  clientName?: string;
  total?: number;
  fechaEmision?: string;
  message?: string;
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
    const rawClaves: unknown[] = Array.isArray(body?.clavesAcceso) ? body.clavesAcceso : [];

    // Limpiar, validar 49 dígitos y deduplicar manteniendo orden
    const uniqueClaves: string[] = [];
    const seen = new Set<string>();
    for (const item of rawClaves) {
      const cleaned = String(item || "").replace(/\D/g, "");
      if (cleaned.length === 49 && !seen.has(cleaned)) {
        seen.add(cleaned);
        uniqueClaves.push(cleaned);
      }
    }

    if (uniqueClaves.length === 0) {
      return NextResponse.json(
        { error: "No se recibieron claves de acceso válidas de 49 dígitos." },
        { status: 400 }
      );
    }

    // Proteger cada petición HTTP a máximo 25 claves (el frontend envía lotes de 5)
    const batch = uniqueClaves.slice(0, 25);

    // Pre-cargar puntos de emisión del emisor para vincular sin consultas repetidas
    const emissionPoints = await db.emissionPoint.findMany({
      where: { issuerId: issuer.id },
    });

    const results: ImportItemResult[] = [];
    let importedCount = 0;
    let existsCount = 0;
    let notAuthorizedCount = 0;
    let errorCount = 0;

    for (const claveAcceso of batch) {
      const tipoComp = claveAcceso.slice(8, 10);
      const rucClave = claveAcceso.slice(10, 23);
      const ambienteClave = claveAcceso[23] === "1" ? 1 : 2;
      const estabClave = claveAcceso.slice(24, 27);
      const ptoEmiClave = claveAcceso.slice(27, 30);
      const secClave = claveAcceso.slice(30, 39);
      const numeroFactura = `${estabClave}-${ptoEmiClave}-${secClave}`;

      // 1. Verificar que pertenezca al RUC del emisor actual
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

      // 2. Verificar que sea tipo comprobante 01 (Factura)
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

      // 3. Verificar si ya existe en la base de datos (idempotencia)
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
        // 4. Consultar autorización oficial al Web Service del SRI
        const aut = await sriClient.autorizacionComprobante(claveAcceso, ambienteClave);

        if (aut.estado !== "AUTORIZADO" || !aut.comprobanteXml) {
          notAuthorizedCount++;
          const msg =
            aut.mensajes?.[0]?.mensaje ||
            `Estado en el SRI: ${aut.estado || "NO AUTORIZADO"}`;
          results.push({
            claveAcceso,
            secuencial: numeroFactura,
            status: "not_authorized",
            message: msg,
          });
          continue;
        }

        // 5. Parsear XML oficial autorizado de la factura
        const parsed = xmlParser.parse(aut.comprobanteXml);
        const factura = parsed?.factura;
        if (!factura || !factura.infoFactura) {
          errorCount++;
          results.push({
            claveAcceso,
            secuencial: numeroFactura,
            status: "error",
            message: "El XML devuelto por el SRI no tiene estructura válida de factura.",
          });
          continue;
        }

        const infoTrib = factura.infoTributaria || {};
        const infoFac = factura.infoFactura || {};
        const estab = String(infoTrib.estab || estabClave).padStart(3, "0");
        const ptoEmi = String(infoTrib.ptoEmi || ptoEmiClave).padStart(3, "0");
        const secuencial = String(infoTrib.secuencial || secClave).padStart(9, "0");
        const fechaEmisionStr = String(infoFac.fechaEmision || "");
        const fechaEmision = parseEcuadorDate(fechaEmisionStr);

        // Extraer información adicional (correo, teléfono, etc.)
        const camposAdicionales = toArray(factura.infoAdicional?.campoAdicional);
        let clientEmail = "";
        let clientPhone = "";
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
        }

        const identificacionComprador = String(infoFac.identificacionComprador || "9999999999999").trim();
        const razonSocialComprador = String(infoFac.razonSocialComprador || "CONSUMIDOR FINAL").trim().toUpperCase();
        const tipoIdentificacionComprador = String(infoFac.tipoIdentificacionComprador || (identificacionComprador === "9999999999999" ? "07" : identificacionComprador.length === 13 ? "04" : "05")).trim();
        const direccionComprador = String(infoFac.direccionComprador || "S/N").trim();

        // Calcular subtotales e IVA desde totalConImpuestos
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
            // Código 2 = IVA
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

        // 6. Upsert Cliente + vínculo IssuerClient
        let clientObj = await db.client.findUnique({
          where: { identificacion: identificacionComprador },
        });

        if (clientObj) {
          // Actualizar solo datos faltantes o genéricos para no sobrescribir datos reales editados por el usuario
          const shouldUpdateEmail = clientEmail && (!clientObj.mail || clientObj.mail === "cliente@email.com");
          const shouldUpdatePhone = clientPhone && (!clientObj.celular || clientObj.celular === "0999999999");
          const shouldUpdateDir = direccionComprador && direccionComprador !== "S/N" && (!clientObj.direccion || clientObj.direccion === "S/N");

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

        // 7. Procesar ítems (<detalles><detalle>) y asegurar productos en catálogo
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

          // Determinar tarifa e IVA del ítem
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
            where: {
              issuerId_codigoPrincipal: {
                issuerId: issuer.id,
                codigoPrincipal,
              },
            },
          });

          if (!product) {
            product = await db.product.create({
              data: {
                issuerId: issuer.id,
                codigoPrincipal,
                nombre: descripcion,
                precio: precioUnitario,
                iva: itemIvaRate,
                descripcion: "Importado automáticamente desde factura SRI",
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

        // Vincular punto de emisión si existe uno con mismo estab/ptoEmi
        const matchedEp = emissionPoints.find(
          (ep) => ep.establecimiento === estab && ep.puntoEmision === ptoEmi
        );

        // 8. Crear factura histórica SIN descontar saldo/créditos ni retroceder secuencial
        await db.invoice.create({
          data: {
            issuerId: issuer.id,
            clientId: clientObj.id,
            emissionPointId: matchedEp?.id ?? null,
            establecimiento: estab,
            puntoEmision: ptoEmi,
            secuencial,
            claveAcceso,
            xmlAutorizado: aut.comprobanteXml,
            estado: "AUTORIZADA",
            fechaEmision,
            tipoAmbiente: ambienteClave,
            subtotal0: Number(subtotal0.toFixed(2)),
            subtotalIva: Number(subtotalIva.toFixed(2)),
            valorIva: Number(valorIva.toFixed(2)),
            total: Number(importeTotal.toFixed(2)),
            formaPago,
            observaciones: "Factura histórica importada directamente desde el SRI.",
            items: {
              create: itemsToCreate,
            },
          },
        });

        importedCount++;
        results.push({
          claveAcceso,
          secuencial: `${estab}-${ptoEmi}-${secuencial}`,
          status: "imported",
          clientName: razonSocialComprador,
          total: Number(importeTotal.toFixed(2)),
          fechaEmision: fechaEmisionStr,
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
