import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { db } from "@/lib/db";
import { ensureProformaTable } from "../route";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureProformaTable();
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);

    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID de la proforma." }, { status: 400 });
    }

    const proforma = await db.proforma.findUnique({
      where: { id },
      include: { issuer: true },
    });

    if (!proforma) {
      return NextResponse.json({ error: "Proforma no encontrada." }, { status: 404 });
    }

    let items: Array<{
      codigoPrincipal?: string;
      nombre: string;
      cantidad: string;
      precio: string;
      descuento: string;
      iva: string;
    }> = [];
    try {
      items = JSON.parse(proforma.itemsJson);
    } catch {
      items = [];
    }

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 45 });
      const chunks: Buffer[] = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const issuer = proforma.issuer;
      const fechaStr = new Date(proforma.fechaEmision).toLocaleDateString("es-EC", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      // Encabezado
      doc.font("Helvetica-Bold").fontSize(16).fillColor("#09090b").text(issuer.razonSocial || issuer.nombreEmpresa, 45, 45, { width: 320 });
      doc.font("Helvetica").fontSize(9).fillColor("#52525b");
      doc.text(`RUC: ${issuer.ruc}`, 45, 68);
      doc.text(`Dirección: ${issuer.direccion || "Ecuador"}`, 45, 81, { width: 320 });
      doc.text(`Correo: ${issuer.email} · Tel: ${issuer.celular || "—"}`, 45, 96);

      // Caja derecha: PROFORMA
      doc.roundedRect(380, 42, 170, 72, 6).fillAndStroke("#f4f4f5", "#e4e4e7");
      doc.font("Helvetica-Bold").fontSize(12).fillColor("#09090b").text("PROFORMA / COTIZACIÓN", 388, 52, { width: 154, align: "center" });
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f766e").text(proforma.numero, 388, 70, { width: 154, align: "center" });
      doc.font("Helvetica").fontSize(8.5).fillColor("#52525b").text(`Fecha: ${fechaStr} · Validez: ${proforma.validezDias} días`, 388, 90, { width: 154, align: "center" });

      // Datos del cliente
      const clientY = 132;
      doc.roundedRect(45, clientY, 505, 58, 6).strokeColor("#e4e4e7").stroke();
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#09090b").text("CLIENTE:", 56, clientY + 10);
      doc.font("Helvetica").fontSize(9).fillColor("#27272a").text(proforma.clientNombres, 115, clientY + 10, { width: 250 });
      doc.font("Helvetica-Bold").text("CÉDULA / RUC:", 375, clientY + 10);
      doc.font("Helvetica").text(proforma.clientIdentificacion, 450, clientY + 10);

      doc.font("Helvetica-Bold").text("DIRECCIÓN:", 56, clientY + 26);
      doc.font("Helvetica").text(proforma.clientDireccion || "S/N", 115, clientY + 26, { width: 250 });
      doc.font("Helvetica-Bold").text("TELÉFONO:", 375, clientY + 26);
      doc.font("Helvetica").text(proforma.clientCelular || "—", 450, clientY + 26);

      doc.font("Helvetica-Bold").text("CORREO:", 56, clientY + 42);
      doc.font("Helvetica").text(proforma.clientMail || "—", 115, clientY + 42, { width: 350 });

      // Tabla de ítems
      let y = clientY + 76;
      doc.rect(45, y, 505, 22).fill("#09090b");
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#ffffff");
      doc.text("CANT.", 52, y + 7, { width: 40 });
      doc.text("DESCRIPCIÓN", 98, y + 7, { width: 235 });
      doc.text("P. UNIT", 340, y + 7, { width: 60, align: "right" });
      doc.text("IVA", 408, y + 7, { width: 45, align: "right" });
      doc.text("SUBTOTAL", 460, y + 7, { width: 82, align: "right" });

      y += 28;
      doc.fillColor("#18181b").font("Helvetica").fontSize(9);

      for (const it of items) {
        const cant = parseFloat(it.cantidad) || 1;
        const price = parseFloat(it.precio) || 0;
        const desc = parseFloat(it.descuento) || 0;
        const iva = parseFloat(it.iva) || 0;
        const sub = Math.max(0, cant * price - desc);

        doc.text(String(cant), 52, y, { width: 40 });
        doc.text(it.nombre, 98, y, { width: 235 });
        doc.text(`$${price.toFixed(2)}`, 340, y, { width: 60, align: "right" });
        doc.text(`${iva}%`, 408, y, { width: 45, align: "right" });
        doc.font("Helvetica-Bold").text(`$${sub.toFixed(2)}`, 460, y, { width: 82, align: "right" });
        doc.font("Helvetica");

        y += 22;
        doc.moveTo(45, y - 4).lineTo(550, y - 4).strokeColor("#f4f4f5").stroke();
      }

      // Totales
      const totalsY = y + 12;
      doc.roundedRect(355, totalsY, 195, 86, 6).fillAndStroke("#f8fafc", "#e4e4e7");
      doc.font("Helvetica").fontSize(9).fillColor("#52525b");
      doc.text("Subtotal 0%:", 368, totalsY + 12);
      doc.text(`$${proforma.subtotal0.toFixed(2)}`, 460, totalsY + 12, { width: 78, align: "right" });

      doc.text("Subtotal IVA:", 368, totalsY + 28);
      doc.text(`$${proforma.subtotalIva.toFixed(2)}`, 460, totalsY + 28, { width: 78, align: "right" });

      doc.text("IVA:", 368, totalsY + 44);
      doc.text(`$${proforma.valorIva.toFixed(2)}`, 460, totalsY + 44, { width: 78, align: "right" });

      doc.font("Helvetica-Bold").fontSize(11).fillColor("#09090b");
      doc.text("TOTAL:", 368, totalsY + 64);
      doc.fillColor("#0f766e").text(`$${proforma.total.toFixed(2)}`, 460, totalsY + 64, { width: 78, align: "right" });

      if (proforma.observaciones) {
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#09090b").text("Observaciones:", 45, totalsY + 4);
        doc.font("Helvetica").fontSize(8.5).fillColor("#52525b").text(proforma.observaciones, 45, totalsY + 18, { width: 290 });
      }

      doc.font("Helvetica").fontSize(8).fillColor("#a1a1aa").text(
        "Documento informativo sin validez tributaria. Para emitir factura electrónica autorizada por el SRI, confirme su aceptación.",
        45,
        760,
        { width: 505, align: "center" }
      );

      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${proforma.numero}.pdf"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/proformas/pdf error:", error);
    return NextResponse.json({ error: "Error al generar PDF de proforma." }, { status: 500 });
  }
}
