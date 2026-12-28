"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as "login" | "register" | "admin") || "login";

  const [activeTab, setActiveTab] = useState<"login" | "register" | "admin">(
    ["login", "register", "admin"].includes(initialTab) ? initialTab : "login"
  );

  const [systemConfig, setSystemConfig] = useState<{
    systemName?: string;
    systemLogo?: string | null;
    loginTitle?: string;
    loginSubtitle?: string;
    defaultBalance?: number;
    adminWhatsapp?: string;
    pricePerInvoice?: number;
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "err" | "ok"; text: string } | null>(null);

  const [plans, setPlans] = useState<Array<{
    id: number;
    code: string;
    name: string;
    billingType: string;
    price: number;
    invoiceLimit: number;
    isUnlimited: boolean;
    durationDays: number;
    allowMultiEstablishment: boolean;
    badge?: string | null;
  }>>([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>(
    searchParams.get("plan") || "PAY_PER_INVOICE"
  );

  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    ruc: "",
    razonSocial: "",
    email: "",
    celular: "",
    password: "",
  });
  const [adminPassword, setAdminPassword] = useState("");

  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  // Recuperación de contraseña (2 pasos)
  const [forgotStep, setForgotStep] = useState<"none" | "request" | "verify">("none");
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotChallengeToken, setForgotChallengeToken] = useState("");
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [showForgotPass, setShowForgotPass] = useState(false);

  useEffect(() => {
    const tab = searchParams.get("tab");
    const plan = searchParams.get("plan");
    if (tab === "register") {
      router.replace(plan ? `/registro?plan=${encodeURIComponent(plan)}` : "/registro");
      return;
    }
    if (tab && (tab === "login" || tab === "admin")) {
      setActiveTab(tab);
      setFeedback(null);
    }
  }, [searchParams, router]);

  useEffect(() => {
    fetch("/api/system-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error) {
          setSystemConfig(data.data || data);
        }
      })
      .catch(() => {});

    fetch("/api/plans")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.plans || [];
        setPlans(list);
      })
      .catch(() => {});

    const activeId = localStorage.getItem("activeIssuerId");
    const isAdmin = localStorage.getItem("isAdminLoggedIn") === "true";
    if (activeId || isAdmin) {
      router.push("/");
    }
  }, [router]);

  const brandName = systemConfig?.systemName || "Lojafac";
  const defaultBalance = typeof systemConfig?.defaultBalance === "number" ? systemConfig.defaultBalance : 1.0;
  const pricePerInvoice = systemConfig?.pricePerInvoice ?? 0.1;
  const whatsappNumber = (systemConfig?.adminWhatsapp || "593999999999").replace(/\D/g, "");

  // 1. Inicio de Sesión (Emisor / Cajero)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!loginForm.identifier.trim() || !loginForm.password) {
      setFeedback({ type: "err", text: "Ingresa tu RUC, correo electrónico o usuario de caja y tu contraseña." });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/issuer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          identifier: loginForm.identifier.trim(),
          ruc: loginForm.identifier.trim(),
          password: loginForm.password,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        localStorage.setItem("activeIssuerId", String(data.issuer.id));
        localStorage.removeItem("isAdminLoggedIn");
        if (data.role === "OPERATOR" && data.emissionPoint) {
          localStorage.setItem("userRole", "OPERATOR");
          localStorage.setItem("operatorEmissionPoint", JSON.stringify(data.emissionPoint));
        } else {
          localStorage.setItem("userRole", "ADMIN");
          localStorage.removeItem("operatorEmissionPoint");
        }
        window.location.href = "/";
      } else {
        setFeedback({ type: "err", text: data.error || "Credenciales incorrectas. Verifica tus datos." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error al conectar con el servidor: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1b. Recuperación de contraseña: Paso 1 (Enviar código de 6 dígitos)
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!forgotIdentifier.trim()) {
      setFeedback({ type: "err", text: "Ingresa tu RUC o correo electrónico registrado." });
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotChallengeToken(data.challengeToken);
        setForgotMaskedEmail(data.maskedEmail);
        setForgotStep("verify");
        setFeedback({
          type: "ok",
          text: `Enviamos un código de 6 dígitos a ${data.maskedEmail}. Revisa tu bandeja de entrada o spam.`,
        });
      } else {
        setFeedback({ type: "err", text: data.error || "No se pudo enviar el código de recuperación." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error de conexión: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1c. Recuperación de contraseña: Paso 2 (Validar código y guardar nueva contraseña)
  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (forgotCode.trim().length !== 6) {
      setFeedback({ type: "err", text: "Ingresa el código de 6 dígitos." });
      return;
    }
    if (forgotNewPassword.length < 4) {
      setFeedback({ type: "err", text: "La nueva contraseña debe tener al menos 4 caracteres." });
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken: forgotChallengeToken,
          code: forgotCode.trim(),
          newPassword: forgotNewPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStep("none");
        setForgotCode("");
        setForgotNewPassword("");
        setLoginForm({ identifier: forgotIdentifier.trim(), password: "" });
        setFeedback({
          type: "ok",
          text: data.message || "Contraseña actualizada correctamente. Ahora inicia sesión.",
        });
      } else {
        setFeedback({ type: "err", text: data.error || "Código incorrecto o expirado." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error de conexión: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Registro de Empresa (Simplificado: 5 campos + Plan)
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const f = registerForm;
    if (!f.ruc || !f.razonSocial.trim() || !f.email.trim() || !f.celular.trim() || !f.password) {
      setFeedback({ type: "err", text: "Completa los 5 campos obligatorios para crear tu cuenta." });
      return;
    }
    if (f.ruc.length !== 13) {
      setFeedback({ type: "err", text: "El RUC en Ecuador debe tener exactamente 13 dígitos numéricos." });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/issuer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          ruc: f.ruc,
          razonSocial: f.razonSocial.trim(),
          nombreEmpresa: f.razonSocial.trim(),
          email: f.email.trim(),
          celular: f.celular.trim(),
          password: f.password,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        const wantsPaidPlan = selectedPlanCode !== "PAY_PER_INVOICE";
        setFeedback({
          type: "ok",
          text: wantsPaidPlan
            ? "Cuenta creada con éxito. Llevándote a activar tu plan elegido..."
            : `Cuenta creada con éxito. Acreditamos $${defaultBalance.toFixed(2)} USD de cortesía. Ingresando...`,
        });
        localStorage.setItem("activeIssuerId", String(data.issuer.id));
        localStorage.setItem("userRole", "ADMIN");
        localStorage.removeItem("operatorEmissionPoint");
        localStorage.removeItem("isAdminLoggedIn");
        if (wantsPaidPlan) {
          sessionStorage.setItem("postAuthTab", "plans_signature");
        }
        setTimeout(() => {
          window.location.href = "/";
        }, 650);
      } else {
        setFeedback({ type: "err", text: data.error || "No se pudo completar el registro. Verifica si el RUC ya existe." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error al registrar: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Acceso Administrador
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!adminPassword.trim()) {
      setFeedback({ type: "err", text: "Ingresa la contraseña de administración." });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/issuer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "admin-login",
          adminPassword: adminPassword.trim(),
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        localStorage.setItem("isAdminLoggedIn", "true");
        localStorage.setItem("adminPassword", adminPassword.trim());
        localStorage.removeItem("activeIssuerId");
        window.location.href = "/";
      } else {
        setFeedback({ type: "err", text: data.error || "Contraseña de administrador incorrecta." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error al conectar: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 grid grid-cols-1 lg:grid-cols-12">
      {/* COLUMNA IZQUIERDA: IDENTIDAD FINTECH SOBRIA */}
      <aside className="hidden lg:flex lg:col-span-5 bg-zinc-950 text-white p-12 flex-col justify-between border-r border-zinc-900">
        <div className="flex items-center gap-3">
          {systemConfig?.systemLogo ? (
            <img
              src={systemConfig.systemLogo}
              alt={brandName}
              className="h-9 w-auto max-w-[140px] object-contain rounded-lg bg-white p-1"
            />
          ) : (
            <div className="h-9 w-9 rounded-lg bg-white text-zinc-950 flex items-center justify-center font-semibold text-base">
              {brandName.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-base font-semibold tracking-tight">{brandName}</p>
            <p className="text-[11px] text-zinc-400">Facturación Electrónica SRI Ecuador</p>
          </div>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Autorización SRI en tiempo real
            </span>
            <h1 className="text-3xl font-semibold tracking-tight leading-[1.15]">
              {systemConfig?.loginTitle && systemConfig.loginTitle !== "Lojafac"
                ? systemConfig.loginTitle
                : "Control total de tus comprobantes y sucursales."}
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {systemConfig?.loginSubtitle ||
                "Emite facturas electrónicas autorizadas por el SRI, gestiona múltiples establecimientos bajo un mismo RUC y descarga RIDE PDF y XML al instante."}
            </p>
          </div>

          <ul className="space-y-3.5 text-xs text-zinc-300">
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Una sola firma electrónica (.p12) compartida para todos tus establecimientos.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Pago por factura desde ${pricePerInvoice.toFixed(2)} o paquetes con múltiples sucursales.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Tutoriales interactivos paso a paso dentro de la plataforma.</span>
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500 pt-6 border-t border-zinc-800">
          <span>© {new Date().getFullYear()} {brandName}</span>
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            Soporte WhatsApp
          </a>
        </div>
      </aside>

      {/* COLUMNA DERECHA: PANEL DE ACCESO */}
      <main className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10">
        {/* Top bar */}
        <div className="max-w-lg w-full mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver al inicio
          </Link>

          <div className="flex lg:hidden items-center gap-2">
            <div className="h-7 w-7 rounded-md bg-zinc-950 text-white flex items-center justify-center font-semibold text-xs">
              {brandName.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-semibold text-zinc-950">{brandName}</span>
          </div>
        </div>

        {/* Contenedor central */}
        <div className="max-w-lg w-full mx-auto my-8">
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-2xs">
            {/* Segmented Control: Iniciar sesión / Admin */}
            <div className="grid grid-cols-2 bg-zinc-100 p-1 rounded-xl gap-1">
              {[
                { id: "login" as const, label: "Iniciar sesión" },
                { id: "admin" as const, label: "Admin" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setFeedback(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
                    activeTab === t.id
                      ? "bg-white text-zinc-950 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Banner de feedback inline */}
            {feedback && (
              <div
                className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
                  feedback.type === "ok"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}
              >
                {feedback.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* TAB 1: LOGIN EMISOR / CAJERO O RECUPERACIÓN */}
            {activeTab === "login" && forgotStep === "none" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Acceso a tu cuenta</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Ingresa con tu RUC, correo electrónico o usuario de caja delegado.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    RUC, Correo o Usuario de Caja
                  </label>
                  <input
                    type="text"
                    required
                    value={loginForm.identifier}
                    onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                    placeholder="1104759574001 o correo@empresa.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-zinc-700">Contraseña</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep("request");
                        setForgotIdentifier(loginForm.identifier);
                        setFeedback(null);
                      }}
                      className="text-[11px] font-medium text-zinc-500 hover:text-emerald-700 underline underline-offset-2 cursor-pointer"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPass ? "text" : "password"}
                      required
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass(!showLoginPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  <span>{isSubmitting ? "Verificando..." : "Ingresar al sistema"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                  <p className="text-center text-xs font-medium text-zinc-500">
                    ¿Aún no tienes cuenta en {brandName}?
                  </p>
                  <Link
                    href="/registro"
                    className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition"
                  >
                    <span>Crear cuenta nueva</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </form>
            )}

            {/* RECUPERACIÓN DE CONTRASEÑA - PASO 1 */}
            {activeTab === "login" && forgotStep === "request" && (
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Recuperar contraseña</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Te enviaremos un código de 6 dígitos al correo electrónico registrado en tu cuenta.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">RUC o Correo electrónico</label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="1104759574001 o correo@empresa.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep("none");
                      setFeedback(null);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
                  >
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isSubmitting ? "Enviando código..." : "Enviar código al correo"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* RECUPERACIÓN DE CONTRASEÑA - PASO 2 */}
            {activeTab === "login" && forgotStep === "verify" && (
              <form onSubmit={handleConfirmReset} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Ingresa el código recibido</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Enviado a <strong className="text-zinc-900">{forgotMaskedEmail}</strong> (válido por 15 minutos).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Código de 6 dígitos</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={forgotCode}
                    onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-center text-base font-mono tracking-[0.35em] focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Nueva contraseña</label>
                  <div className="relative">
                    <input
                      type={showForgotPass ? "text" : "password"}
                      required
                      minLength={4}
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotPass(!showForgotPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showForgotPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep("request");
                      setFeedback(null);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
                  >
                    Reenviar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isSubmitting ? "Guardando..." : "Guardar nueva contraseña"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: REGISTRO DE EMPRESA SIMPLIFICADO */}
            {activeTab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Crear cuenta en 30 segundos</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Empieza con <strong className="text-emerald-700">${defaultBalance.toFixed(2)} USD</strong> de cortesía o elige tu plan.
                  </p>
                </div>

                {/* Selector visual de Plan Comercial */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-zinc-700">¿Con qué plan deseas empezar?</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {plans.map((plan) => {
                      const isSelected = selectedPlanCode === plan.code;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanCode(plan.code)}
                          className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                            isSelected
                              ? "border-zinc-950 bg-zinc-950 text-white shadow-xs"
                              : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-400 text-zinc-900"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold truncate">{plan.name}</span>
                            <span className={`text-xs font-bold tabular-nums shrink-0 ${isSelected ? "text-emerald-400" : "text-emerald-700"}`}>
                              ${plan.price.toFixed(2)}
                            </span>
                          </div>
                          <p className={`text-[10px] mt-0.5 truncate ${isSelected ? "text-zinc-300" : "text-zinc-500"}`}>
                            {plan.billingType === "PAY_PER_INVOICE"
                              ? "Por cada factura emitida · Sin cuotas"
                              : plan.isUnlimited || plan.billingType === "UNLIMITED"
                              ? `Facturas ilimitadas · Multi-sucursal`
                              : `${plan.invoiceLimit} facturas · Multi-sucursal`}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setSelectedPlanCode("ANNUAL_SIGNATURE")}
                      className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                        selectedPlanCode === "ANNUAL_SIGNATURE"
                          ? "border-emerald-700 bg-emerald-700 text-white shadow-xs"
                          : "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400 text-emerald-950"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">Firma Electrónica + 1 Año</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${selectedPlanCode === "ANNUAL_SIGNATURE" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"}`}>
                          1-5 años
                        </span>
                      </div>
                      <p className={`text-[10px] mt-0.5 truncate ${selectedPlanCode === "ANNUAL_SIGNATURE" ? "text-emerald-100" : "text-emerald-800"}`}>
                        Incluye 1 año de facturación electrónica
                      </p>
                    </button>
                  </div>
                </div>

                {/* Solo 5 campos esenciales */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">RUC (13 dígitos) *</label>
                    <input
                      type="text"
                      required
                      maxLength={13}
                      value={registerForm.ruc}
                      onChange={(e) =>
                        setRegisterForm({ ...registerForm, ruc: e.target.value.replace(/\D/g, "") })
                      }
                      placeholder="1104759574001"
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Nombre o Razón Social *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.razonSocial}
                      onChange={(e) => setRegisterForm({ ...registerForm, razonSocial: e.target.value })}
                      placeholder="Ej. Juan Pérez o Comercial Loja S.A."
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Correo electrónico *</label>
                    <input
                      type="email"
                      required
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      placeholder="correo@ejemplo.com"
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Celular / WhatsApp *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.celular}
                      onChange={(e) => setRegisterForm({ ...registerForm, celular: e.target.value })}
                      placeholder="0991234567"
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Contraseña *</label>
                    <div className="relative">
                      <input
                        type={showRegPass ? "text" : "password"}
                        required
                        minLength={4}
                        value={registerForm.password}
                        onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full px-3 py-2.5 pr-10 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass(!showRegPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      >
                        {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  <span>
                    {isSubmitting
                      ? "Creando cuenta..."
                      : selectedPlanCode === "PAY_PER_INVOICE"
                      ? "Crear cuenta gratis y comenzar"
                      : "Crear cuenta y activar mi plan"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* TAB 3: ACCESO SUPER ADMIN */}
            {activeTab === "admin" && (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Consola de Administración</h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Acceso exclusivo para gestión de planes, firmas electrónicas y aprobaciones.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Contraseña maestra</label>
                  <div className="relative">
                    <input
                      type={showAdminPass ? "text" : "password"}
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass(!showAdminPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? "Verificando..." : "Ingresar como Administrador"}</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer móvil / inferior */}
        <div className="max-w-lg w-full mx-auto text-center text-[11px] text-zinc-400">
          Plataforma segura · Conexión cifrada con Web Services del SRI Ecuador
        </div>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center text-xs text-zinc-500">
          Cargando acceso...
        </div>
      }
    >
      <AuthForm />
    </Suspense>
  );
}
