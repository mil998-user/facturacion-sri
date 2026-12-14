import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";

/**
 * Firma parámetros para subida autenticada (Signed Upload) en Cloudinary REST API
 */
function signCloudinaryParams(params: Record<string, string>, apiSecret: string) {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto
    .createHash("sha1")
    .update(`${sorted}${apiSecret}`)
    .digest("hex");
}

/**
 * POST /api/upload
 * Sube imágenes (cédulas, comprobantes, logos, productos) a Cloudinary para no saturar la BD/servidor.
 * - action === "test": verifica conectividad con las credenciales configuradas (o las enviadas en el body).
 * - Por defecto: sube `file` (Data URL Base64) a Cloudinary y retorna `{ url, provider: "cloudinary" }`.
 *   Si Cloudinary aún no tiene Cloud Name o API Key configurados, hace fallback seguro a Base64.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sysConfig = await db.systemConfig.findFirst();

    const cloudName = String(body.cloudinaryCloudName || sysConfig?.cloudinaryCloudName || process.env.CLOUDINARY_CLOUD_NAME || "").trim();
    const apiKey = String(body.cloudinaryApiKey || sysConfig?.cloudinaryApiKey || process.env.CLOUDINARY_API_KEY || "").trim();
    const apiSecret = String(
      body.cloudinaryApiSecret ||
        sysConfig?.cloudinaryApiSecret ||
        process.env.CLOUDINARY_API_SECRET ||
        ""
    ).trim();
    const baseFolder = String(sysConfig?.cloudinaryFolder || "lojafac-sri").trim();

    // --- ACCIÓN: PROBAR CONEXIÓN CLOUDINARY (ADMIN) ---
    if (body.action === "test") {
      if (!cloudName || !apiKey || !apiSecret) {
        return NextResponse.json(
          { error: "Completa Cloud Name, API Key y API Secret para probar la conexión con Cloudinary." },
          { status: 400 }
        );
      }

      // Ping a la API de recursos de Cloudinary con Basic Auth
      const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
      const pingRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/ping`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      const pingJson = await pingRes.json().catch(() => ({}));

      if (!pingRes.ok) {
        return NextResponse.json(
          { error: pingJson?.error?.message || `Cloudinary respondió ${pingRes.status}. Verifica Cloud Name, API Key y API Secret.` },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Conexión exitosa con Cloudinary (Cloud: ${cloudName}).`,
      });
    }

    // --- SUBIDA DE IMAGEN ---
    const fileData = body.file;
    const subFolder = String(body.folder || "general").replace(/[^a-zA-Z0-9/_-]/g, "");

    if (!fileData || typeof fileData !== "string") {
      return NextResponse.json({ error: "No se recibió ningún archivo para subir." }, { status: 400 });
    }

    // Si Cloudinary no está completamente configurado aún, retornar fallback Base64 sin romper el flujo
    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json({
        success: true,
        url: fileData,
        provider: "inline-fallback",
        warning: "Cloudinary pendiente de Cloud Name / API Key en Admin -> Ajustes.",
      });
    }

    const timestamp = String(Math.floor(Date.now() / 1000));
    const folder = `${baseFolder}/${subFolder}`;
    const signature = signCloudinaryParams({ folder, timestamp }, apiSecret);

    const formData = new FormData();
    formData.append("file", fileData);
    formData.append("api_key", apiKey);
    formData.append("timestamp", timestamp);
    formData.append("folder", folder);
    formData.append("signature", signature);

    const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: "POST",
      body: formData,
    });

    const uploadJson = await uploadRes.json();
    if (!uploadRes.ok || !uploadJson.secure_url) {
      console.error("Cloudinary upload error:", uploadJson);
      // Fallback seguro si falla la red o cuota de Cloudinary
      return NextResponse.json({
        success: true,
        url: fileData,
        provider: "inline-fallback",
        warning: uploadJson?.error?.message || "No se pudo subir a Cloudinary; guardado en modo respaldo.",
      });
    }

    return NextResponse.json({
      success: true,
      url: uploadJson.secure_url,
      publicId: uploadJson.public_id,
      provider: "cloudinary",
    });
  } catch (error: any) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json({ error: error.message || "Error al procesar la subida multimedia." }, { status: 500 });
  }
}
