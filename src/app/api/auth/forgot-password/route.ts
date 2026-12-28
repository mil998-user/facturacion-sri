import { NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { createResetChallengeToken } from "@/lib/auth";
import { sendEmailViaGmailApi } from "@/lib/email";

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***@***";
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}***@${domain}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const identifier = String(body?.identifier || "").trim();

    if (!identifier) {
      return NextResponse.json(
        { error: "Ingresa tu RUC o correo electrónico registrado." },
        { status: 400 }
      );
    }

    const issuer = await db.issuer.findFirst({
      where: {
        OR: [
          { ruc: identifier },
          { email: { equals: identifier, mode: "insensitive" } },
        ],
      },
    });

    if (!issuer || !issuer.email) {
      return NextResponse.json(
        { error: "No encontramos una empresa registrada con ese RUC o correo electrónico." },
        { status: 404 }
      );
    }

    const sysConfig = await db.systemConfig.findFirst();
    const brandName = sysConfig?.systemName || "Lojafac";

    // Generar código seguro de 6 dígitos
    const code = String(crypto.randomInt(100000, 999999));
    const challengeToken = createResetChallengeToken(issuer.id, code, issuer.password);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #09090b;">
        <h2 style="margin: 0 0 8px; font-size: 20px;">Recuperación de contraseña</h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #52525b;">
          Hola <strong>${issuer.razonSocial || issuer.nombreEmpresa}</strong>, recibimos una solicitud para restablecer tu contraseña en <strong>${brandName}</strong>.
        </p>
        <div style="background: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #71717a; margin-bottom: 8px;">
            Tu código de verificación (válido por 15 minutos)
          </div>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 0.25em; font-family: monospace; color: #09090b;">
            ${code}
          </div>
        </div>
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Si no solicitaste este cambio, puedes ignorar este correo de forma segura.
        </p>
      </div>
    `;

    const mailOptions = {
      to: issuer.email,
      subject: `${code} es tu código para restablecer tu contraseña — ${brandName}`,
      html,
    };

    // Intentar primero Gmail API HTTPS y luego SMTP tradicional como respaldo
    let sent = false;
    const gmailRes = await sendEmailViaGmailApi(mailOptions);
    if (gmailRes.success) {
      sent = true;
    } else if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || "587", 10),
        secure: process.env.SMTP_PORT === "465",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: `"${brandName}" <${process.env.SMTP_USER}>`,
        ...mailOptions,
      });
      sent = true;
    }

    if (!sent) {
      return NextResponse.json(
        { error: "No pudimos enviar el correo de verificación en este momento. Contacta a soporte por WhatsApp." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      challengeToken,
      maskedEmail: maskEmail(issuer.email),
    });
  } catch (error: any) {
    console.error("Error en POST /api/auth/forgot-password:", error);
    return NextResponse.json(
      { error: "Error al solicitar recuperación de contraseña." },
      { status: 500 }
    );
  }
}
