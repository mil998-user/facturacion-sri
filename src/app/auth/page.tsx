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

  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    ruc: "",
    nombres: "",
    apellidos: "",
    nombreEmpresa: "",
    razonSocial: "",
    direccion: "",
    email: "",
    celular: "",
    password: "",
  });
  const [adminPassword, setAdminPassword] = useState("");

  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  useEffect(() => {
    const tab = searchParams.get("tab") as "login" | "register" | "admin";
    if (tab && ["login", "register", "admin"].includes(tab)) {
      setActiveTab(tab);
      setFeedback(null);
    }
  }, [searchParams]);

  useEffect(() => {
    fetch("/api/system-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error) {
          setSystemConfig(data.data || data);
        }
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

  // 2. Registro de Empresa
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const f = registerForm;
    if (!f.ruc || !f.nombres || !f.apellidos || !f.nombreEmpresa || !f.razonSocial || !f.direccion || !f.email || !f.password) {
      setFeedback({ type: "err", text: "Completa todos los campos obligatorios del registro." });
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
          ...f,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setFeedback({
          type: "ok",
          text: `Cuenta creada con éxito. Acreditamos $${defaultBalance.toFixed(2)} USD de cortesía. Ingresando...`,
        });
        localStorage.setItem("activeIssuerId", String(data.issuer.id));
        localStorage.setItem("userRole", "ADMIN");
        localStorage.removeItem("operatorEmissionPoint");
        localStorage.removeItem("isAdminLoggedIn");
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
            {/* Segmented Control */}
            <div className="grid grid-cols-3 bg-zinc-100 p-1 rounded-xl gap-1">
              {[
                { id: "login" as const, label: "Iniciar sesión" },
                { id: "register" as const, label: "Crear cuenta" },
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

            {/* TAB 1: LOGIN EMISOR / CAJERO */}
            {activeTab === "login" && (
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
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Contraseña</label>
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

                <p className="text-center text-xs text-zinc-500 pt-1">
                  ¿Aún no tienes cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("register");
                      setFeedback(null);
                    }}
                    className="font-medium text-zinc-950 underline underline-offset-4 hover:text-emerald-700 cursor-pointer"
                  >
                    Registra tu empresa gratis
                  </button>
                </p>
              </form>
            )}

            {/* TAB 2: REGISTRO DE EMPRESA */}
            {activeTab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-950 tracking-tight">Crear cuenta de empresa</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Incluye <strong className="text-emerald-700">${defaultBalance.toFixed(2)} USD</strong> de cortesía para probar la emisión SRI.
                  </p>
                </div>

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
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Nombres *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.nombres}
                      onChange={(e) => setRegisterForm({ ...registerForm, nombres: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Apellidos *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.apellidos}
                      onChange={(e) => setRegisterForm({ ...registerForm, apellidos: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Nombre Comercial *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.nombreEmpresa}
                      onChange={(e) => setRegisterForm({ ...registerForm, nombreEmpresa: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Razón Social (SRI) *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.razonSocial}
                      onChange={(e) => setRegisterForm({ ...registerForm, razonSocial: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Dirección Matriz *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.direccion}
                      onChange={(e) => setRegisterForm({ ...registerForm, direccion: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Correo electrónico *</label>
                    <input
                      type="email"
                      required
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Celular / WhatsApp *</label>
                    <input
                      type="text"
                      required
                      value={registerForm.celular}
                      onChange={(e) => setRegisterForm({ ...registerForm, celular: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-950"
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
                        className="w-full px-3 py-2 pr-10 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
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
                  <span>{isSubmitting ? "Creando cuenta..." : "Crear cuenta y comenzar"}</span>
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
