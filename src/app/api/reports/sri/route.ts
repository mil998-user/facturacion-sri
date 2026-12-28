import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { db } from "@/lib/db";
import { buildZipBuffer } from "@/lib/zip-builder";

export const dynamic = "force-dynamic";

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const FORMA_PAGO_LABELS: Record<string, string> = {
  "01": "Sin utilización del sistema financiero (Efectivo)",
  "15": "Compensación de deudas",
  "16": "Tarjeta de débito",
  "17": "Dinero electrónico",
  "18": "Tarjeta prepago",
  "19": "Tarjeta de crédito",
  "20": "Otros con utilización del sistema financiero (Transferencia/Banco)",
  "21": "Endoso de títulos",
};

function escapeXmlCell(val: string | number | null | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDateEC(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function resolvePeriodRange(searchParams: URLSearchParams): {
  start: Date;
  end: Date;
  periodLabel: string;
  fileSlug: string;
} {
  const periodType = (searchParams.get("periodType") || "SEMESTRAL").toUpperCase();
  const now = new Date();
  const year = parseInt(searchParams.get("year") || String(now.getFullYear()), 10) || now.getFullYear();

  if (periodType === "MENSUAL") {
    const month = Math.min(12, Math.max(1, parseInt(searchParams.get("month") || String(now.getMonth() + 1), 10) || 1));
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    return {
      start,
      end,
      periodLabel: `${MONTH_NAMES[month - 1]} ${year}`,
      fileSlug: `${year}-${String(month).padStart(2, "0")}-${MONTH_NAMES[month - 1].toLowerCase()}`,
    };
  }

  if (periodType === "ANUAL") {
    const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
    return {
      start,
      end,
      periodLabel: `Año Fiscal ${year} (01/01/${year} al 31/12/${year})`,
      fileSlug: `anual-${year}`,
    };
  }

  if (periodType === "PERSONALIZADO") {
    const startStr = searchParams.get("startDate") || `${year}-01-01`;
    const endStr = searchParams.get("endDate") || `${year}-12-31`;
    const start = new Date(`${startStr}T00:00:00.000Z`);
    const end = new Date(`${endStr}T23:59:59.999Z`);
    return {
      start,
      end,
      periodLabel: `Del ${startStr} al ${endStr}`,
      fileSlug: `${startStr}_a_${endStr}`,
    };
  }

  // Default: SEMESTRAL
  const semester = searchParams.get("semester") === "1" ? 1 : 2;
  const start =
    semester === 1
      ? new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0))
      : new Date(Date.UTC(year, 6, 1, 0, 0, 0, 0));
  const end =
    semester === 1
      ? new Date(Date.UTC(year, 5, 30, 23, 59, 59, 999))
      : new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

  return {
    start,
    end,
    periodLabel:
      semester === 1
        ? `1er Semestre ${year} (Enero – Junio)`
        : `2do Semestre ${year} (Julio – Diciembre)`,
    fileSlug: `semestre-${semester}-${year}`,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "json").toLowerCase();
    const issuerIdParam = searchParams.get("issuerId") || request.headers.get("x-issuer-id");
    const establecimientoParam = searchParams.get("establecimiento") || "ALL";
    const puntoEmisionParam = searchParams.get("puntoEmision") || "ALL";

    const issuer =
      issuerIdParam && issuerIdParam !== "default" && issuerIdParam !== "null" && issuerIdParam !== "undefined"
        ? await db.issuer.findUnique({ where: { id: parseInt(issuerIdParam, 10) } })
        : await db.issuer.findFirst();

    if (!issuer) {
      return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
    }

    const { start, end, periodLabel, fileSlug } = resolvePeriodRange(searchParams);

    const where: any = {
      issuerId: issuer.id,
      fechaEmision: { gte: start, lte: end },
    };
    if (establecimientoParam && establecimientoParam !== "ALL") {
      where.establecimiento = establecimientoParam;
    }
    if (puntoEmisionParam && puntoEmisionParam !== "ALL") {
      where.puntoEmision = puntoEmisionParam;
    }

    const invoices = await db.invoice.findMany({
      where,
      select: {
        id: true,
        establecimiento: true,
        puntoEmision: true,
        secuencial: true,
        claveAcceso: true,
        fechaEmision: true,
        estado: true,
        subtotal0: true,
        subtotalIva: true,
        valorIva: true,
        total: true,
        formaPago: true,
        xmlAutorizado: format === "zip",
        client: {
          select: {
            identificacion: true,
            tipoIdentificacion: true,
            nombres: true,
            mail: true,
          },
        },
      },
      orderBy: [{ fechaEmision: "asc" }, { secuencial: "asc" }],
    });

    const authorized = invoices.filter((i) => i.estado === "AUTORIZADA");
    const nonAuthorized = invoices.filter((i) => i.estado !== "AUTORIZADA");

    let subtotal0 = 0;
    let subtotalIva = 0;
    let valorIva = 0;
    let total = 0;

    const monthlyMap = new Map<
      string,
      { key: string; label: string; count: number; subtotal0: number; subtotalIva: number; valorIva: number; total: number }
    >();
    const paymentMap = new Map<string, { code: string; label: string; count: number; total: number }>();
    const branchMap = new Map<string, { code: string; count: number; total: number }>();

    for (const inv of authorized) {
      subtotal0 += inv.subtotal0 || 0;
      subtotalIva += inv.subtotalIva || 0;
      valorIva += inv.valorIva || 0;
      total += inv.total || 0;

      const d = new Date(inv.fechaEmision);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const mKey = `${y}-${String(m + 1).padStart(2, "0")}`;
      const mEntry = monthlyMap.get(mKey) || {
        key: mKey,
        label: `${MONTH_NAMES[m]} ${y}`,
        count: 0,
        subtotal0: 0,
        subtotalIva: 0,
        valorIva: 0,
        total: 0,
      };
      mEntry.count += 1;
      mEntry.subtotal0 += inv.subtotal0 || 0;
      mEntry.subtotalIva += inv.subtotalIva || 0;
      mEntry.valorIva += inv.valorIva || 0;
      mEntry.total += inv.total || 0;
      monthlyMap.set(mKey, mEntry);

      const fpCode = inv.formaPago || "01";
      const fpEntry = paymentMap.get(fpCode) || {
        code: fpCode,
        label: FORMA_PAGO_LABELS[fpCode] || `Código ${fpCode}`,
        count: 0,
        total: 0,
      };
      fpEntry.count += 1;
      fpEntry.total += inv.total || 0;
      paymentMap.set(fpCode, fpEntry);

      const bCode = `${inv.establecimiento}-${inv.puntoEmision}`;
      const bEntry = branchMap.get(bCode) || { code: bCode, count: 0, total: 0 };
      bEntry.count += 1;
      bEntry.total += inv.total || 0;
      branchMap.set(bCode, bEntry);
    }

    const monthlyBreakdown = Array.from(monthlyMap.values()).sort((a, b) => a.key.localeCompare(b.key));
    const paymentBreakdown = Array.from(paymentMap.values()).sort((a, b) => b.total - a.total);
    const branchBreakdown = Array.from(branchMap.values()).sort((a, b) => a.code.localeCompare(b.code));

    // Años disponibles del emisor para poblar selector en UI
    const firstAndLast = await db.invoice.aggregate({
      where: { issuerId: issuer.id },
      _min: { fechaEmision: true },
      _max: { fechaEmision: true },
    });
    const minYear = firstAndLast._min.fechaEmision
      ? new Date(firstAndLast._min.fechaEmision).getUTCFullYear()
      : new Date().getFullYear();
    const maxYear = Math.max(
      new Date().getFullYear(),
      firstAndLast._max.fechaEmision ? new Date(firstAndLast._max.fechaEmision).getUTCFullYear() : new Date().getFullYear()
    );
    const availableYears: number[] = [];
    for (let y = maxYear; y >= minYear; y--) availableYears.push(y);

    // 1. FORMATO JSON (Vista previa en vivo en la pantalla Reportes SRI)
    if (format === "json") {
      return NextResponse.json({
        issuer: {
          ruc: issuer.ruc,
          razonSocial: issuer.razonSocial,
          nombreEmpresa: issuer.nombreEmpresa,
          regimen: issuer.regimen,
          obligadoContabilidad: issuer.obligadoContabilidad,
        },
        periodLabel,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        availableYears,
        summary: {
          totalInvoices: invoices.length,
          authorizedCount: authorized.length,
          nonAuthorizedCount: nonAuthorized.length,
          subtotal0: Number(subtotal0.toFixed(2)),
          subtotalIva: Number(subtotalIva.toFixed(2)),
          valorIva: Number(valorIva.toFixed(2)),
          total: Number(total.toFixed(2)),
        },
        monthlyBreakdown: monthlyBreakdown.map((m) => ({
          ...m,
          subtotal0: Number(m.subtotal0.toFixed(2)),
          subtotalIva: Number(m.subtotalIva.toFixed(2)),
          valorIva: Number(m.valorIva.toFixed(2)),
          total: Number(m.total.toFixed(2)),
        })),
        paymentBreakdown: paymentBreakdown.map((p) => ({
          ...p,
          total: Number(p.total.toFixed(2)),
        })),
        branchBreakdown: branchBreakdown.map((b) => ({
          ...b,
          total: Number(b.total.toFixed(2)),
        })),
      });
    }

    // 2. FORMATO EXCEL MULTI-HOJA (SpreadsheetML XML nativo de Excel — 3 hojas)
    if (format === "excel" || format === "xlsx") {
      const sheet1Rows = [
        ["REPORTE TRIBUTARIO PARA DECLARACIÓN SRI ECUADOR", ""],
        ["Contribuyente / Razón Social", issuer.razonSocial],
        ["Nombre Comercial", issuer.nombreEmpresa],
        ["RUC", issuer.ruc],
        ["Régimen Tributario", issuer.regimen || "REGIMEN GENERAL"],
        ["Obligado a Contabilidad", issuer.obligadoContabilidad ? "SI" : "NO"],
        ["Periodo Declarado", periodLabel],
        ["Fecha de Generación", formatDateEC(new Date())],
        ["", ""],
        ["RESUMEN DE VENTAS AUTORIZADAS (FORMULARIO 104 / RIMPE)", "VALOR (USD)"],
        ["Comprobantes Autorizados", authorized.length],
        ["Comprobantes Anulados / No Autorizados", nonAuthorized.length],
        ["Ventas Tarifa 0% IVA (Base Imponible 0%)", Number(subtotal0.toFixed(2))],
        ["Ventas Tarifa Gravada IVA (Base Imponible 15% / 5%)", Number(subtotalIva.toFixed(2))],
        ["Total IVA Generado / Recaudado", Number(valorIva.toFixed(2))],
        ["TOTAL VENTAS DEL PERIODO", Number(total.toFixed(2))],
        ["", ""],
        ["DESGLOSE POR FORMA DE PAGO", "TOTAL (USD)"],
        ...paymentBreakdown.map((p) => [`${p.code} - ${p.label} (${p.count} fact.)`, Number(p.total.toFixed(2))]),
      ];

      const renderRowXml = (cells: Array<string | number>, isHeader = false) =>
        `<Row>${cells
          .map((c) => {
            const isNum = typeof c === "number";
            const style = isHeader ? ' ss:StyleID="Header"' : isNum ? ' ss:StyleID="Num"' : "";
            const type = isNum ? "Number" : "String";
            return `<Cell${style}><Data ss:Type="${type}">${escapeXmlCell(c)}</Data></Cell>`;
          })
          .join("")}</Row>`;

      const sheet1Xml = sheet1Rows
        .map((r, idx) => renderRowXml(r, idx === 0 || idx === 9 || idx === 17))
        .join("\n");

      const sheet2Xml = [
        renderRowXml(["Mes", "Cant. Facturas", "Base 0% IVA", "Base Gravada IVA", "IVA Cobrado", "Total Ventas"], true),
        ...monthlyBreakdown.map((m) =>
          renderRowXml([
            m.label,
            m.count,
            Number(m.subtotal0.toFixed(2)),
            Number(m.subtotalIva.toFixed(2)),
            Number(m.valorIva.toFixed(2)),
            Number(m.total.toFixed(2)),
          ])
        ),
        renderRowXml(
          [
            "TOTAL PERIODO",
            authorized.length,
            Number(subtotal0.toFixed(2)),
            Number(subtotalIva.toFixed(2)),
            Number(valorIva.toFixed(2)),
            Number(total.toFixed(2)),
          ],
          true
        ),
      ].join("\n");

      const sheet3Xml = [
        renderRowXml(
          [
            "Fecha Emisión",
            "Número Factura",
            "Clave de Acceso (49 dígitos)",
            "Tipo ID",
            "Cédula / RUC",
            "Razón Social Cliente",
            "Base 0% IVA",
            "Base Gravada IVA",
            "IVA",
            "Total",
            "Forma Pago",
            "Estado SRI",
          ],
          true
        ),
        ...invoices.map((inv) =>
          renderRowXml([
            formatDateEC(new Date(inv.fechaEmision)),
            `${inv.establecimiento}-${inv.puntoEmision}-${inv.secuencial}`,
            inv.claveAcceso || "",
            inv.client?.tipoIdentificacion || "05",
            inv.client?.identificacion || "",
            inv.client?.nombres || "",
            Number((inv.subtotal0 || 0).toFixed(2)),
            Number((inv.subtotalIva || 0).toFixed(2)),
            Number((inv.valorIva || 0).toFixed(2)),
            Number((inv.total || 0).toFixed(2)),
            inv.formaPago || "01",
            inv.estado,
          ])
        ),
      ].join("\n");

      const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#09090B" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Num">
      <NumberFormat ss:Format="#,##0.00"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Resumen Declaracion SRI">
    <Table>${sheet1Xml}</Table>
  </Worksheet>
  <Worksheet ss:Name="Desglose Mensual">
    <Table>${sheet2Xml}</Table>
  </Worksheet>
  <Worksheet ss:Name="Detalle Facturas">
    <Table>${sheet3Xml}</Table>
  </Worksheet>
</Workbook>`;

      return new NextResponse(workbookXml, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.ms-excel; charset=utf-8",
          "Content-Disposition": `attachment; filename="Declaracion_SRI_${issuer.ruc}_${fileSlug}.xls"`,
        },
      });
    }

    // 3. FORMATO ZIP DE XMLs OFICIALES DEL PERIODO
    if (format === "zip") {
      const entries = authorized
        .filter((inv) => Boolean(inv.xmlAutorizado))
        .map((inv) => ({
          name: `${inv.establecimiento}-${inv.puntoEmision}-${inv.secuencial}_${inv.claveAcceso || inv.id}.xml`,
          content: inv.xmlAutorizado || "",
        }));

      if (entries.length === 0) {
        return NextResponse.json(
          { error: "No existen archivos XML autorizados disponibles en el periodo seleccionado." },
          { status: 404 }
        );
      }

      const zipBuf = buildZipBuffer(entries);
      return new NextResponse(new Uint8Array(zipBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="XMLs_SRI_${issuer.ruc}_${fileSlug}.zip"`,
        },
      });
    }

    // 4. FORMATO PDF TRIBUTARIO EJECUTIVO
    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 40 });
      const chunks: Buffer[] = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Cabecera
      doc.font("Helvetica-Bold").fontSize(15).fillColor("#09090b").text(issuer.razonSocial || issuer.nombreEmpresa, 40, 40);
      doc.font("Helvetica").fontSize(9).fillColor("#52525b");
      doc.text(`RUC: ${issuer.ruc} · Régimen: ${issuer.regimen || "RÉGIMEN GENERAL"} · Contabilidad: ${issuer.obligadoContabilidad ? "SI" : "NO"}`, 40, 60);
      doc.text(`Reporte Tributario para Declaración SRI — ${periodLabel}`, 40, 74);

      doc.moveTo(40, 92).lineTo(555, 92).strokeColor("#e4e4e7").stroke();

      // Tarjetas de resumen
      const boxY = 104;
      const cards = [
        { label: "VENTAS TARIFA 0%", val: `$${subtotal0.toFixed(2)}` },
        { label: "VENTAS GRAVADAS IVA", val: `$${subtotalIva.toFixed(2)}` },
        { label: "IVA RECAUDADO", val: `$${valorIva.toFixed(2)}` },
        { label: "TOTAL FACTURADO", val: `$${total.toFixed(2)}` },
      ];
      cards.forEach((c, idx) => {
        const x = 40 + idx * 130;
        doc.roundedRect(x, boxY, 122, 48, 5).fillAndStroke("#f8fafc", "#e4e4e7");
        doc.font("Helvetica-Bold").fontSize(7.5).fillColor("#71717a").text(c.label, x + 8, boxY + 9, { width: 106 });
        doc.font("Helvetica-Bold").fontSize(13).fillColor(idx === 3 ? "#0f766e" : "#09090b").text(c.val, x + 8, boxY + 23, { width: 106 });
      });

      // Tabla desglose mensual
      let y = boxY + 66;
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#09090b").text(`Resumen Mensual (${authorized.length} facturas autorizadas)`, 40, y);
      y += 16;
      doc.rect(40, y, 515, 18).fill("#09090b");
      doc.font("Helvetica-Bold").fontSize(8).fillColor("#ffffff");
      doc.text("MES", 46, y + 5, { width: 120 });
      doc.text("FACTURAS", 170, y + 5, { width: 65, align: "right" });
      doc.text("BASE 0%", 245, y + 5, { width: 70, align: "right" });
      doc.text("BASE IVA", 322, y + 5, { width: 70, align: "right" });
      doc.text("IVA", 398, y + 5, { width: 65, align: "right" });
      doc.text("TOTAL", 470, y + 5, { width: 78, align: "right" });

      y += 22;
      doc.font("Helvetica").fontSize(8.5).fillColor("#18181b");
      for (const m of monthlyBreakdown) {
        if (y > 740) {
          doc.addPage();
          y = 45;
        }
        doc.text(m.label, 46, y, { width: 120 });
        doc.text(String(m.count), 170, y, { width: 65, align: "right" });
        doc.text(`$${m.subtotal0.toFixed(2)}`, 245, y, { width: 70, align: "right" });
        doc.text(`$${m.subtotalIva.toFixed(2)}`, 322, y, { width: 70, align: "right" });
        doc.text(`$${m.valorIva.toFixed(2)}`, 398, y, { width: 65, align: "right" });
        doc.font("Helvetica-Bold").text(`$${m.total.toFixed(2)}`, 470, y, { width: 78, align: "right" });
        doc.font("Helvetica");
        y += 16;
      }

      // Detalle de comprobantes
      y += 16;
      if (y > 700) {
        doc.addPage();
        y = 45;
      }
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#09090b").text(`Detalle de Comprobantes (${invoices.length})`, 40, y);
      y += 16;

      const drawDetailHeader = () => {
        doc.rect(40, y, 515, 18).fill("#18181b");
        doc.font("Helvetica-Bold").fontSize(7.5).fillColor("#ffffff");
        doc.text("FECHA", 45, y + 5, { width: 52 });
        doc.text("NÚMERO", 100, y + 5, { width: 85 });
        doc.text("IDENTIF.", 188, y + 5, { width: 68 });
        doc.text("CLIENTE", 258, y + 5, { width: 135 });
        doc.text("BASE 0%", 395, y + 5, { width: 45, align: "right" });
        doc.text("IVA", 445, y + 5, { width: 42, align: "right" });
        doc.text("TOTAL", 492, y + 5, { width: 58, align: "right" });
        y += 22;
        doc.font("Helvetica").fontSize(7.5).fillColor("#18181b");
      };

      drawDetailHeader();

      for (const inv of invoices) {
        if (y > 760) {
          doc.addPage();
          y = 45;
          drawDetailHeader();
        }
        doc.text(formatDateEC(new Date(inv.fechaEmision)), 45, y, { width: 52 });
        doc.text(`${inv.establecimiento}-${inv.puntoEmision}-${inv.secuencial}`, 100, y, { width: 85 });
        doc.text(inv.client?.identificacion || "", 188, y, { width: 68 });
        doc.text((inv.client?.nombres || "").slice(0, 28), 258, y, { width: 135 });
        doc.text(`$${(inv.subtotal0 || 0).toFixed(2)}`, 395, y, { width: 45, align: "right" });
        doc.text(`$${(inv.valorIva || 0).toFixed(2)}`, 445, y, { width: 42, align: "right" });
        doc.font("Helvetica-Bold").text(`$${(inv.total || 0).toFixed(2)}`, 492, y, { width: 58, align: "right" });
        doc.font("Helvetica");
        y += 14;
      }

      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Declaracion_SRI_${issuer.ruc}_${fileSlug}.pdf"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/reports/sri error:", error);
    return NextResponse.json({ error: "Error al generar reporte tributario SRI." }, { status: 500 });
  }
}
