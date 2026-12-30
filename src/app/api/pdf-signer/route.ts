import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import forge from "node-forge";
import { SignPdf } from "@signpdf/signpdf";
import { P12Signer } from "@signpdf/signer-p12";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";
import { db } from "@/lib/db";

interface PlacementInput {
  page: number; // 1-based
  xPct: number; // 0..1 desde izquierda
  yPct: number; // 0..1 desde arriba
  size?: "sm" | "md" | "lg";
}

function extractSignerInfoFromP12(p12Buffer: Buffer, passphrase: string) {
  const p12Der = forge.util.createBuffer(p12Buffer.toString("binary"));
  const p12Asn1 = forge.asn1.fromDer(p12Der);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, passphrase);

  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
  let commonName = "FIRMA ELECTRÓNICA";
  let validTo: Date | null = null;

  for (const bag of certBags) {
    if (bag?.cert) {
      const cnAttr = bag.cert.subject.getField("CN");
      if (cnAttr?.value) {
        commonName = String(cnAttr.value);
        validTo = bag.cert.validity?.notAfter || null;
        break;
      }
    }
  }

  return { commonName, validTo };
}

function getBoxDimensions(size: "sm" | "md" | "lg" = "md") {
  if (size === "sm") return { width: 172, height: 56, qrSize: 42, fontSize: 6.4 };
  if (size === "lg") return { width: 245, height: 74, qrSize: 56, fontSize: 8.0 };
  return { width: 210, height: 64, qrSize: 48, fontSize: 7.2 };
}

function wrapTextLines(
  text: string,
  maxWidth: number,
  font: any,
  fontSize: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Última línea: agregar el resto de palabras
        const restIdx = words.indexOf(word);
        current = words.slice(restIdx).join(" ");
        break;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * POST /api/pdf-signer
 * Firma electrónicamente un documento PDF con firma única o múltiple en varias hojas.
 * Acepta únicamente archivos PDF válidos (%PDF-) y aplica:
 * 1) Estampado visual con QR + nombre del titular + fecha Ecuador en cada hoja seleccionada.
 * 2) Firma criptográfica PAdES (PKCS#7) con el certificado .p12 del emisor o uno temporal.
 */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const placementsRaw = String(formData.get("placements") || "[]");
    const reason = String(formData.get("reason") || "Firmado electrónicamente").trim();
    const location = String(formData.get("location") || "Ecuador").trim();
    const useAccountP12 = String(formData.get("useAccountP12") || "true") === "true";
    const customP12File = formData.get("customP12") as File | null;
    const customP12Password = String(formData.get("customP12Password") || "").trim();

    if (!file) {
      return NextResponse.json({ error: "Debes subir un archivo PDF para firmar." }, { status: 400 });
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "El archivo PDF no puede superar los 15 MB." }, { status: 400 });
    }

    const pdfBytes = Buffer.from(await file.arrayBuffer());
    const header = pdfBytes.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      return NextResponse.json(
        { error: "Formato inválido. Únicamente se permiten archivos PDF auténticos (.pdf)." },
        { status: 400 }
      );
    }

    let placements: PlacementInput[] = [];
    try {
      placements = JSON.parse(placementsRaw);
    } catch {
      return NextResponse.json({ error: "Coordenadas de firma inválidas." }, { status: 400 });
    }

    if (!Array.isArray(placements) || placements.length === 0) {
      return NextResponse.json(
        { error: "Coloca al menos una firma sobre el documento antes de continuar." },
        { status: 400 }
      );
    }

    // Obtener certificado .p12 y clave
    let p12Buffer: Buffer | null = null;
    let p12Password = "";

    if (useAccountP12) {
      const issuerIdHeader = request.headers.get("x-issuer-id");
      const issuer = issuerIdHeader
        ? await db.issuer.findUnique({ where: { id: parseInt(issuerIdHeader, 10) } })
        : await db.issuer.findFirst({ orderBy: { id: "asc" } });

      if (issuer?.status === "SUSPENDED") {
        return NextResponse.json(
          { error: "Tu cuenta se encuentra suspendida. Comunícate con soporte para reactivar el servicio." },
          { status: 403 }
        );
      }

      if (!issuer?.firmaElectronica || !issuer?.codigoSri) {
        return NextResponse.json(
          {
            error:
              "Tu cuenta aún no tiene cargada una firma electrónica (.p12). Súbela en Configuración Emisor o elige 'Usar otro archivo .p12'.",
          },
          { status: 400 }
        );
      }

      const cleanBase64 = issuer.firmaElectronica.includes(",")
        ? issuer.firmaElectronica.split(",")[1]
        : issuer.firmaElectronica;
      p12Buffer = Buffer.from(cleanBase64, "base64");
      p12Password = issuer.codigoSri;
    } else {
      if (!customP12File || !customP12Password) {
        return NextResponse.json(
          { error: "Adjunta el archivo .p12 e ingresa su contraseña para firmar." },
          { status: 400 }
        );
      }
      p12Buffer = Buffer.from(await customP12File.arrayBuffer());
      p12Password = customP12Password;
    }

    // Validar .p12 y extraer titular
    let signerCommonName = "FIRMA ELECTRÓNICA";
    try {
      const info = extractSignerInfoFromP12(p12Buffer, p12Password);
      signerCommonName = info.commonName;
      if (info.validTo && info.validTo < new Date()) {
        return NextResponse.json(
          { error: `Tu certificado .p12 expiró el ${info.validTo.toLocaleDateString()}. Renueva tu firma para continuar.` },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "No se pudo abrir el certificado .p12. Verifica que el archivo y la contraseña sean correctos." },
        { status: 400 }
      );
    }

    // Fecha actual en hora de Ecuador
    const fechaEcuador = new Date().toLocaleString("es-EC", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    // 1. Cargar PDF y estampar cada sello visual con QR en las hojas seleccionadas
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const pages = pdfDoc.getPages();
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const qrPayload = `FIRMADO POR: ${signerCommonName}\nFECHA: ${fechaEcuador}\nMOTIVO: ${reason}\nUBICACION: ${location}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 160,
      color: { dark: "#09090b", light: "#ffffff" },
    });
    const qrImage = await pdfDoc.embedPng(Buffer.from(qrDataUrl.split(",")[1], "base64"));

    for (const pl of placements) {
      const pageIdx = Math.max(0, Math.min(pages.length - 1, (parseInt(String(pl.page), 10) || 1) - 1));
      const page = pages[pageIdx];
      const { width: pageW, height: pageH } = page.getSize();
      const dim = getBoxDimensions(pl.size || "md");

      const xRaw = Number(pl.xPct) * pageW;
      const yFromTop = Number(pl.yPct) * pageH;
      const x = Math.max(8, Math.min(pageW - dim.width - 8, xRaw - dim.width / 2));
      const y = Math.max(8, Math.min(pageH - dim.height - 8, pageH - yFromTop - dim.height / 2));

      // Caja limpia de sello de firma
      page.drawRectangle({
        x,
        y,
        width: dim.width,
        height: dim.height,
        color: rgb(1, 1, 1),
        opacity: 0.94,
        borderColor: rgb(0.15, 0.15, 0.18),
        borderWidth: 0.8,
      });

      // QR a la izquierda
      const qrPad = (dim.height - dim.qrSize) / 2;
      page.drawImage(qrImage, {
        x: x + qrPad,
        y: y + qrPad,
        width: dim.qrSize,
        height: dim.qrSize,
      });

      // Textos a la derecha del QR (con salto de línea automático para mostrar el nombre completo sin cortar)
      const textX = x + qrPad + dim.qrSize + 7;
      const availableWidth = dim.width - (textX - x) - 7;

      let nameFontSize = dim.fontSize + 0.3;
      let nameLines = wrapTextLines(signerCommonName, availableWidth, fontBold, nameFontSize, 2);

      // Si la segunda línea aún excede el ancho disponible, reducir ligeramente la fuente hasta que quepa completa
      while (
        nameFontSize > 5.0 &&
        nameLines.some((line) => fontBold.widthOfTextAtSize(line, nameFontSize) > availableWidth)
      ) {
        nameFontSize -= 0.35;
        nameLines = wrapTextLines(signerCommonName, availableWidth, fontBold, nameFontSize, 2);
      }

      const lineStep = nameFontSize + 2.2;
      const topY = y + dim.height - 11;

      page.drawText("Firmado electrónicamente por:", {
        x: textX,
        y: topY,
        size: dim.fontSize - 0.8,
        font: fontRegular,
        color: rgb(0.38, 0.38, 0.42),
      });

      nameLines.forEach((line, idx) => {
        page.drawText(line, {
          x: textX,
          y: topY - 9.5 - idx * lineStep,
          size: nameFontSize,
          font: fontBold,
          color: rgb(0.04, 0.04, 0.06),
        });
      });

      const afterNameY = topY - 10 - nameLines.length * lineStep - 1.5;

      page.drawText(`Fecha: ${fechaEcuador}`, {
        x: textX,
        y: afterNameY,
        size: dim.fontSize - 0.9,
        font: fontRegular,
        color: rgb(0.25, 0.25, 0.28),
      });

      if (reason || location) {
        const footerText = `${reason}${location ? ` · ${location}` : ""}`;
        let footerFontSize = dim.fontSize - 1.1;
        while (footerFontSize > 4.6 && fontRegular.widthOfTextAtSize(footerText, footerFontSize) > availableWidth) {
          footerFontSize -= 0.3;
        }
        page.drawText(footerText, {
          x: textX,
          y: Math.max(y + 6, afterNameY - 9),
          size: footerFontSize,
          font: fontRegular,
          color: rgb(0.45, 0.45, 0.5),
        });
      }
    }

    // 2. Incrustar placeholder criptográfico PAdES (24 KB para certificados .p12 ecuatorianos con cadena CA completa) y firmar
    pdflibAddPlaceholder({
      pdfDoc,
      reason,
      contactInfo: location,
      name: signerCommonName,
      location,
      signatureLength: 24576,
    });

    const pdfWithPlaceholder = Buffer.from(await pdfDoc.save({ useObjectStreams: false }));
    const signer = new P12Signer(p12Buffer, { passphrase: p12Password });
    const signPdf = new SignPdf();
    const signedPdfBuffer = await signPdf.sign(pdfWithPlaceholder, signer);

    const safeFileName = (file.name || "documento.pdf")
      .replace(/\.pdf$/i, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_");

    return new Response(new Uint8Array(signedPdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}_firmado.pdf"`,
        "X-Signer-Name": encodeURIComponent(signerCommonName),
        "X-Signatures-Count": String(placements.length),
      },
    });
  } catch (error: any) {
    console.error("POST /api/pdf-signer error:", error);
    return NextResponse.json(
      { error: error.message || "No se pudo firmar el documento PDF. Verifica que el PDF no esté protegido contra escritura." },
      { status: 500 }
    );
  }
}
