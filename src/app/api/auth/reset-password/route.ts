import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, verifyResetChallengeToken } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const challengeToken = String(body?.challengeToken || "").trim();
    const code = String(body?.code || "").replace(/\D/g, "");
    const newPassword = String(body?.newPassword || "");

    if (!challengeToken || code.length !== 6) {
      return NextResponse.json(
        { error: "Ingresa el código de 6 dígitos enviado a tu correo." },
        { status: 400 }
      );
    }

    if (newPassword.length < 4) {
      return NextResponse.json(
        { error: "La nueva contraseña debe tener al menos 4 caracteres." },
        { status: 400 }
      );
    }

    // Decodificar issuerId del token para consultar el password actual (validación single-use)
    const [encoded] = challengeToken.split(".");
    if (!encoded) {
      return NextResponse.json({ error: "Token inválido." }, { status: 400 });
    }

    let issuerId: number;
    try {
      const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
      issuerId = parseInt(String(parsed?.issuerId), 10);
    } catch {
      return NextResponse.json({ error: "Token de recuperación malformado." }, { status: 400 });
    }

    const issuer = await db.issuer.findUnique({ where: { id: issuerId } });
    if (!issuer) {
      return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
    }

    const check = verifyResetChallengeToken(challengeToken, code, issuer.password);
    if (!check.valid) {
      return NextResponse.json({ error: check.reason || "Código inválido." }, { status: 400 });
    }

    await db.issuer.update({
      where: { id: issuer.id },
      data: { password: hashPassword(newPassword) },
    });

    return NextResponse.json({
      success: true,
      message: "Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión.",
    });
  } catch (error: any) {
    console.error("Error en POST /api/auth/reset-password:", error);
    return NextResponse.json(
      { error: "Error al restablecer la contraseña." },
      { status: 500 }
    );
  }
}
