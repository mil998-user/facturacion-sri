"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  FileSignature,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface PlanItem {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  billingType: string;
  price: number;
  invoiceLimit: number;
  isUnlimited: boolean;
  durationDays: number;
  allowMultiEstablishment: boolean;
  features?: string;
  badge?: string | null;
  highlighted?: boolean;
}

function RegisterWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlanParam = searchParams.get("plan") || "";

  const [step, setStep] = useState<1 | 2>(1);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>(initialPlanParam || "PAY_PER_INVOICE");

  const [systemConfig, setSystemConfig] = useState<{
    systemName?: string;
    systemLogo?: string | null;
    adminWhatsapp?: string;
    signaturePriceNatural1Y?: number;
    signatureIncludedMonths?: number;
    signatureIncludedInvoices?: number;
  } | null>(null);

  const [form, setForm] = useState({
    ruc: "",
    razonSocial: "",
    email: "",
    celular: "",
    password: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "err" | "ok"; text: string } | null>(null);

  useEffect(() => {
    const activeId = localStorage.getItem("activeIssuerId");
    const isAdmin = localStorage.getItem("isAdminLoggedIn") === "true";
    if (activeId || isAdmin) {
      router.push("/");
      return;
    }

    fetch("/api/system-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error) setSystemConfig(data.data || data);
      })
      .catch(() => {});

    fetch("/api/plans")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list: PlanItem[] = Array.isArray(data) ? data : data?.plans || [];
        setPlans(list);
        if (initialPlanParam) {
          const exists =
            initialPlanParam === "ANNUAL_SIGNATURE" ||
            list.some((p) => p.code === initialPlanParam);
          if (exists) setSelectedPlanCode(initialPlanParam);
        } else if (list.length > 0) {
          setSelectedPlanCode(list[0].code);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingPlans(false));
  }, [router, initialPlanParam]);

  const brandName = systemConfig?.systemName || "Lojafac";
  const whatsappNumber = (systemConfig?.adminWhatsapp || "593999999999").replace(/\D/g, "");
  const sigPriceFrom = systemConfig?.signaturePriceNatural1Y ?? 25;
  const sigMonths = systemConfig?.signatureIncludedMonths ?? 12;
  const sigInvoices = systemConfig?.signatureIncludedInvoices ?? 200;

  const selectedPlanObj = plans.find((p) => p.code === selectedPlanCode) || null;
  const selectedPlanTitle =
    selectedPlanCode === "ANNUAL_SIGNATURE"
      ? `Firma Electrónica + ${sigMonths} Meses`
      : selectedPlanObj?.name || "Pago por Factura";

  const selectedPlanPriceLabel =
    selectedPlanCode === "ANNUAL_SIGNATURE"
      ? `Desde $${sigPriceFrom.toFixed(2)}`
      : selectedPlanObj
      ? `$${selectedPlanObj.price.toFixed(2)}`
      : "$0.10";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (form.ruc.length !== 13) {
      setFeedback({ type: "err", text: "El RUC en Ecuador debe tener exactamente 13 dígitos numéricos." });
      return;
    }
    if (!form.razonSocial.trim() || !form.email.trim() || !form.celular.trim() || form.password.length < 4) {
      setFeedback({ type: "err", text: "Completa todos los campos obligatorios (contraseña mínimo 4 caracteres)." });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/issuer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          ruc: form.ruc,
          razonSocial: form.razonSocial.trim(),
          nombreEmpresa: form.razonSocial.trim(),
          email: form.email.trim(),
          celular: form.celular.trim(),
          password: form.password,
          selectedPlanName: selectedPlanTitle,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setFeedback({
          type: "ok",
          text: "Cuenta creada con éxito. Ingresando a tu panel...",
        });
        localStorage.setItem("activeIssuerId", String(data.issuer.id));
        localStorage.setItem("userRole", "ADMIN");
        localStorage.removeItem("operatorEmissionPoint");
        localStorage.removeItem("isAdminLoggedIn");
        sessionStorage.setItem("postAuthTab", "plans_signature");
        setTimeout(() => {
          window.location.href = "/";
        }, 600);
      } else {
        setFeedback({ type: "err", text: data.error || "No se pudo completar el registro." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: "Error de conexión: " + err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#f8f9fa] text-zinc-900 font-sans flex flex-col justify-between">
      {/* Barra superior */}
      <header className="w-full border-b border-zinc-200 bg-white/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-zinc-950 font-semibold text-base tracking-tight"
          >
            {systemConfig?.systemLogo ? (
              <img src={systemConfig.systemLogo} alt={brandName} className="h-8 w-auto max-w-[120px] object-contain" />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center text-xs font-bold">
                {brandName.charAt(0).toUpperCase()}
              </div>
            )}
            <span>{brandName}</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/auth"
              className="text-xs font-medium text-zinc-600 hover:text-zinc-950 transition"
            >
              ¿Ya tienes cuenta? <strong className="text-zinc-950 underline underline-offset-4">Iniciar sesión</strong>
            </Link>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Indicador de pasos */}
        <div className="max-w-xl mx-auto mb-8">
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                step === 1
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "bg-emerald-50 text-emerald-800 border border-emerald-200"
              }`}
            >
              <span className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center text-[11px] font-bold">
                {step > 1 ? <Check className="h-3.5 w-3.5" /> : "1"}
              </span>
              <span>Elige tu plan</span>
            </button>

            <div className="h-px w-8 sm:w-14 bg-zinc-300" />

            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition ${
                step === 2
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "bg-white text-zinc-500 border border-zinc-200"
              }`}
            >
              <span className="h-5 w-5 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center text-[11px] font-bold">
                2
              </span>
              <span>Datos de tu cuenta</span>
            </div>
          </div>
        </div>

        {/* PASO 1: ELEGIR PLAN COMERCIAL */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="text-center max-w-xl mx-auto space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
                Elige el plan ideal para tu negocio
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500">
                Selecciona una modalidad para continuar con la creación de tu cuenta. Podrás cambiar o renovar en cualquier momento.
              </p>
            </div>

            {loadingPlans ? (
              <div className="py-16 flex flex-col items-center justify-center text-zinc-500 gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-zinc-700" />
                <span className="text-xs">Cargando planes disponibles...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plans.map((plan) => {
                  const isSelected = selectedPlanCode === plan.code;
                  const featureList = (plan.features || "")
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 4);

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanCode(plan.code)}
                      className={`text-left rounded-2xl border p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        isSelected
                          ? "border-zinc-950 bg-white ring-2 ring-zinc-950 shadow-md"
                          : "border-zinc-200 bg-white hover:border-zinc-400 shadow-2xs"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            {plan.badge && (
                              <span className="inline-block mb-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {plan.badge}
                              </span>
                            )}
                            <h2 className="text-base font-bold text-zinc-950">{plan.name}</h2>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-2xl font-black text-zinc-950 tabular-nums">
                              ${plan.price.toFixed(2)}
                            </span>
                            <span className="block text-[11px] text-zinc-500">
                              {plan.billingType === "PAY_PER_INVOICE"
                                ? "por factura"
                                : plan.durationDays >= 360
                                ? "al año"
                                : `${plan.durationDays} días`}
                            </span>
                          </div>
                        </div>

                        {plan.description && (
                          <p className="text-xs text-zinc-500 leading-relaxed">{plan.description}</p>
                        )}

                        {featureList.length > 0 && (
                          <ul className="space-y-1.5 pt-2 border-t border-zinc-100">
                            {featureList.map((feat, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-xs text-zinc-700">
                                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs font-semibold">
                        <span className={isSelected ? "text-emerald-700" : "text-zinc-500"}>
                          {isSelected ? "Plan seleccionado" : "Seleccionar este plan"}
                        </span>
                        <div
                          className={`h-5 w-5 rounded-full flex items-center justify-center border ${
                            isSelected
                              ? "bg-zinc-950 border-zinc-950 text-white"
                              : "border-zinc-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Tarjeta Firma Electrónica + 1 Año */}
                <button
                  type="button"
                  onClick={() => setSelectedPlanCode("ANNUAL_SIGNATURE")}
                  className={`text-left rounded-2xl border p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                    selectedPlanCode === "ANNUAL_SIGNATURE"
                      ? "border-emerald-700 bg-emerald-50/40 ring-2 ring-emerald-700 shadow-md"
                      : "border-emerald-200 bg-white hover:border-emerald-400 shadow-2xs"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 mb-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          <FileSignature className="h-3 w-3" /> Todo incluido · 1 a 5 años
                        </span>
                        <h2 className="text-base font-bold text-zinc-950">
                          Firma Electrónica + {sigMonths} Meses de Facturación
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs text-zinc-500 block">Desde</span>
                        <span className="text-2xl font-black text-emerald-700 tabular-nums">
                          ${sigPriceFrom.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Ideal si aún no tienes firma electrónica (.p12). Tramitamos tu firma y activamos tu facturación de inmediato.
                    </p>

                    <ul className="space-y-1.5 pt-2 border-t border-emerald-100">
                      <li className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Persona Natural o Jurídica (vigencia de 1 a 5 años)</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          Incluye {sigInvoices === 0 ? "facturación ilimitada" : `${sigInvoices} facturas`} por {sigMonths} meses
                        </span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Múltiples establecimientos y firmador de documentos PDF</span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-emerald-100 text-xs font-semibold">
                    <span className={selectedPlanCode === "ANNUAL_SIGNATURE" ? "text-emerald-800" : "text-zinc-500"}>
                      {selectedPlanCode === "ANNUAL_SIGNATURE" ? "Plan seleccionado" : "Seleccionar Firma + Facturación"}
                    </span>
                    <div
                      className={`h-5 w-5 rounded-full flex items-center justify-center border ${
                        selectedPlanCode === "ANNUAL_SIGNATURE"
                          ? "bg-emerald-700 border-emerald-700 text-white"
                          : "border-emerald-300 bg-white"
                      }`}
                    >
                      {selectedPlanCode === "ANNUAL_SIGNATURE" && <Check className="h-3 w-3" />}
                    </div>
                  </div>
                </button>
              </div>
            )}

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setStep(2);
                }}
                className="w-full sm:w-auto min-w-[260px] py-3 px-6 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <span>Continuar con {selectedPlanTitle}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* PASO 2: DATOS DE LA CUENTA (5 CAMPOS) */}
        {step === 2 && (
          <div className="max-w-lg mx-auto">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 shadow-2xs space-y-5">
              {/* Resumen del plan seleccionado */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-emerald-700" /> Plan elegido
                  </span>
                  <p className="text-sm font-bold text-zinc-950 truncate">
                    {selectedPlanTitle} · <span className="text-emerald-700 tabular-nums">{selectedPlanPriceLabel}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 underline underline-offset-4 shrink-0 cursor-pointer"
                >
                  Cambiar
                </button>
              </div>

              <div>
                <h1 className="text-xl font-bold text-zinc-950 tracking-tight">Completa tus datos de acceso</h1>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Solo necesitamos 5 datos para abrir tu cuenta. Luego podrás completar tu configuración SRI dentro del panel.
                </p>
              </div>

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

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">RUC (13 dígitos) *</label>
                  <input
                    type="text"
                    required
                    maxLength={13}
                    value={form.ruc}
                    onChange={(e) => setForm({ ...form, ruc: e.target.value.replace(/\D/g, "") })}
                    placeholder="1104759574001"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Nombre o Razón Social *</label>
                  <input
                    type="text"
                    required
                    value={form.razonSocial}
                    onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                    placeholder="Ej. Juan Pérez o Comercial Loja S.A."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Correo electrónico *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="correo@ejemplo.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Celular / WhatsApp *</label>
                    <input
                      type="text"
                      required
                      value={form.celular}
                      onChange={(e) => setForm({ ...form, celular: e.target.value })}
                      placeholder="0991234567"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Contraseña *</label>
                  <div className="relative">
                    <input
                      type={showPass ? "text" : "password"}
                      required
                      minLength={4}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="sm:w-auto py-2.5 px-4 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 px-5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isSubmitting ? "Creando cuenta..." : "Crear cuenta y continuar"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white py-4 px-4">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Conexión cifrada con Web Services del SRI Ecuador
          </span>
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-zinc-950 font-medium"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
            ¿Necesitas ayuda? Soporte WhatsApp
          </a>
        </div>
      </footer>
    </div>
  );
}

export default function RegistroPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#f8f9fa] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-600" />
        </div>
      }
    >
      <RegisterWizard />
    </Suspense>
  );
}
