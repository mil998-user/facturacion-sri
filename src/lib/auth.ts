import crypto from "crypto";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "lojafac_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 días

export interface SessionPayload {
  role: "ISSUER" | "OPERATOR" | "SUPERADMIN";
  issuerId?: number;
  emissionPointId?: number;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.ADMIN_MASTER_PASSWORD ||
    process.env.DATABASE_URL ||
    "lojafac-session-fallback-secret-2026"
  );
}

export function getMasterAdminPassword(): string {
  return (process.env.ADMIN_MASTER_PASSWORD || "1104759574.1998").trim();
}

/**
 * Hashea una contraseña usando scrypt nativo de Node con salt aleatorio de 16 bytes.
 */
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function isPasswordHashed(stored?: string | null): boolean {
  return Boolean(stored && stored.startsWith("scrypt$"));
}

/**
 * Verifica una contraseña contra un hash scrypt o texto plano legacy.
 * Si coincide con texto plano legacy, devuelve needsRehash=true para migrarla en caliente.
 */
export function verifyPassword(
  plain: string,
  stored?: string | null
): { valid: boolean; needsRehash: boolean } {
  if (!plain || !stored) return { valid: false, needsRehash: false };

  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, hashHex] = parts;
    try {
      const derived = crypto.scryptSync(plain, salt, 64);
      const expected = Buffer.from(hashHex, "hex");
      if (derived.length !== expected.length) return { valid: false, needsRehash: false };
      return { valid: crypto.timingSafeEqual(derived, expected), needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Compatibilidad con cuentas existentes en texto plano (migración transparente al iniciar sesión)
  const a = Buffer.from(plain, "utf8");
  const b = Buffer.from(stored, "utf8");
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { valid, needsRehash: valid };
}

export function verifyAdminPassword(
  inputPassword?: string | null,
  dbAdminPassword?: string | null
): boolean {
  const clean = (inputPassword || "").trim();
  if (!clean) return false;
  if (clean === getMasterAdminPassword()) return true;
  if (dbAdminPassword) {
    return verifyPassword(clean, dbAdminPassword).valid;
  }
  return false;
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const cookieHeader = req.headers.get("cookie") || "";
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";");
  for (const raw of cookies) {
    const idx = raw.indexOf("=");
    if (idx === -1) continue;
    const name = raw.slice(0, idx).trim();
    if (name === SESSION_COOKIE_NAME) {
      const value = decodeURIComponent(raw.slice(idx + 1).trim());
      return verifySessionToken(value);
    }
  }
  return null;
}

export function attachSessionCookie(
  res: NextResponse,
  payload: Omit<SessionPayload, "exp">
): NextResponse {
  const token = createSessionToken(payload);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function isAdminRequest(
  req: Request,
  bodyAdminPassword?: string | null,
  dbAdminPassword?: string | null
): boolean {
  const session = getSessionFromRequest(req);
  if (session?.role === "SUPERADMIN") return true;
  return verifyAdminPassword(bodyAdminPassword, dbAdminPassword);
}

export interface ResetChallengePayload {
  issuerId: number;
  codeHash: string;
  passwordFingerprint: string;
  exp: number;
}

export function createResetChallengeToken(
  issuerId: number,
  code: string,
  currentStoredPassword: string
): string {
  const codeHash = crypto.createHash("sha256").update(`${issuerId}:${code}`).digest("hex");
  const payload: ResetChallengePayload = {
    issuerId,
    codeHash,
    passwordFingerprint: crypto.createHash("sha256").update(currentStoredPassword).digest("hex").slice(0, 16),
    exp: Date.now() + 15 * 60 * 1000, // 15 minutos
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`reset:${encoded}`)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyResetChallengeToken(
  token: string,
  code: string,
  currentStoredPassword: string
): { valid: boolean; issuerId?: number; reason?: string } {
  if (!token || !token.includes(".")) return { valid: false, reason: "Token de recuperación inválido." };
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return { valid: false, reason: "Token de recuperación incompleto." };

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(`reset:${encoded}`)
      .digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: "La solicitud de recuperación no es válida." };
    }

    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as ResetChallengePayload;
    if (!parsed || parsed.exp < Date.now()) {
      return { valid: false, reason: "El código ha expirado (validez 15 minutos). Solicita uno nuevo." };
    }

    const expectedFp = crypto.createHash("sha256").update(currentStoredPassword).digest("hex").slice(0, 16);
    if (parsed.passwordFingerprint !== expectedFp) {
      return { valid: false, reason: "Este código ya fue utilizado. Inicia sesión con tu nueva contraseña." };
    }

    const inputCodeHash = crypto.createHash("sha256").update(`${parsed.issuerId}:${code.trim()}`).digest("hex");
    if (inputCodeHash !== parsed.codeHash) {
      return { valid: false, reason: "El código de 6 dígitos es incorrecto." };
    }

    return { valid: true, issuerId: parsed.issuerId };
  } catch {
    return { valid: false, reason: "No se pudo verificar el código de recuperación." };
  }
}

