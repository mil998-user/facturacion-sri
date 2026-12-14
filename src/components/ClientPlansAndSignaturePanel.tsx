"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ShieldCheck,
  Sparkles,
  Zap,
  Building2,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
} from "lucide-react";

export interface BillingPlanItem {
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
  features: string;
  badge?: string | null;
  highlighted: boolean;
  active: boolean;
  sortOrder: number;
}

interface SignatureOrderItem {
  id: number;
  tipoPersona: string;
  vigenciaAnios: number;
  monto: number;
  estadoPago: string;
  estadoFirma: string;
  referenciaPago: string;
  bancoDestino: string;
  fechaSolicitud: string;
  fechaAprobacion?: string | null;
}

interface Props {
  issuer: any;
  systemConfig: any;
  bankAccounts: any[];
  onRefreshIssuer: () => Promise<void>;
  getApiUrl: (endpoint: string) => string;
}

export function ClientPlansAndSignaturePanel({
  issuer,
  systemConfig,
  bankAccounts,
  onRefreshIssuer,
  getApiUrl,
}: Props) {
  const [plans, setPlans] = useState<BillingPlanItem[]>([]);
  const [signatureOrders, setSignatureOrders] = useState<SignatureOrderItem[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<BillingPlanItem | null>(null);
  const [topupMode, setTopupMode] = useState(false);

  // Pago de plan / recarga
  const [payAmount, setPayAmount] = useState("10.00");
  const [payBank, setPayBank] = useState("");
  const [payRef, setPayRef] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payFeedback, setPayFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Compra de Firma Electrónica
  const [sigTipo, setSigTipo] = useState<"NATURAL" | "JURIDICA">("NATURAL");
  const [sigYears, setSigYears] = useState<1 | 2 | 3>(1);
  const [sigForm, setSigForm] = useState({
    nombreSolicitante: `${issuer?.nombres || ""} ${issuer?.apellidos || ""}`.trim() || issuer?.razonSocial || "",
    cedulaSolicitante: (issuer?.ruc || "").slice(0, 10),
    email: issuer?.email || "",
    celular: issuer?.celular || "",
    bancoDestino: "",
    referenciaPago: "",
  });
  const [submittingSig, setSubmittingSig] = useState(false);
  const [sigFeedback, setSigFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = async () => {
    try {
      const [plansRes, sigRes] = await Promise.all([
        fetch(getApiUrl("/api/plans")),
        fetch(getApiUrl("/api/signatures"), {
          headers: { "x-issuer-id": String(issuer?.id || "") },
        }),
      ]);
      if (plansRes.ok) {
        const pData = await plansRes.json();
        if (Array.isArray(pData)) setPlans(pData);
      }
      if (sigRes.ok) {
        const sData = await sigRes.json();
        if (Array.isArray(sData)) setSignatureOrders(sData);
      }
    } catch (e) {
      console.error("Error cargando planes y firmas:", e);
    }
  };

  useEffect(() => {
    loadData();
    if (bankAccounts?.length > 0) {
      const firstBank = `${bankAccounts[0].banco} - ${bankAccounts[0].numeroCuenta}`;
      setPayBank((prev) => prev || firstBank);
      setSigForm((prev) => ({ ...prev, bancoDestino: prev.bancoDestino || firstBank }));
    }
  }, [issuer?.id, bankAccounts?.length]);

  const getSignaturePrice = (tipo: "NATURAL" | "JURIDICA", years: 1 | 2 | 3) => {
    if (tipo === "JURIDICA") {
      if (years === 3) return systemConfig?.signaturePriceJuridica3Y ?? 75;
      if (years === 2) return systemConfig?.signaturePriceJuridica2Y ?? 55;
      return systemConfig?.signaturePriceJuridica1Y ?? 35;
    }
    if (years === 3) return systemConfig?.signaturePriceNatural3Y ?? 55;
    if (years === 2) return systemConfig?.signaturePriceNatural2Y ?? 40;
    return systemConfig?.signaturePriceNatural1Y ?? 25;
  };

  const currentSigPrice = getSignaturePrice(sigTipo, sigYears);
  const includedMonths = systemConfig?.signatureIncludedMonths ?? 12;
  const includedInvoices = systemConfig?.signatureIncludedInvoices ?? 200;

  const handlePlanPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPay(true);
    setPayFeedback(null);
    try {
      const isTopup = topupMode || selectedPlan?.billingType === "PAY_PER_INVOICE";
      const res = await fetch(getApiUrl("/api/payments"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-issuer-id": String(issuer?.id || ""),
        },
        body: JSON.stringify({
          action: "request-payment",
          tipo: isTopup ? "TOPUP" : selectedPlan?.isUnlimited ? "UNLIMITED" : "PACKAGE",
          planId: isTopup ? null : selectedPlan?.id,
          planName: isTopup ? "Recarga Billetera Pago por Factura" : selectedPlan?.name,
          monto: isTopup ? parseFloat(payAmount) : selectedPlan?.price,
          bancoDestino: payBank || "Transferencia Bancaria",
          referencia: payRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayFeedback({ type: "err", text: data.error || "No se pudo registrar el pago." });
        return;
      }
      setPayFeedback({
        type: "ok",
        text: "¡Solicitud enviada! En cuanto el administrador verifique tu pago, tu plan/saldo se activará de inmediato.",
      });
      setPayRef("");
      await onRefreshIssuer();
    } catch {
      setPayFeedback({ type: "err", text: "Error de red al enviar solicitud." });
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSignatureOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSig(true);
    setSigFeedback(null);
    try {
      const res = await fetch(getApiUrl("/api/signatures"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-issuer-id": String(issuer?.id || ""),
        },
        body: JSON.stringify({
          action: "create-order",
          tipoPersona: sigTipo,
          vigenciaAnios: sigYears,
          ...sigForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSigFeedback({ type: "err", text: data.error || "No se pudo enviar tu solicitud de firma." });
        return;
      }
      setSigFeedback({
        type: "ok",
        text: "¡Solicitud de Firma Electrónica registrada! Al aprobarse tu compra, tu año de facturación se activará inmediatamente.",
      });
      setSigForm((prev) => ({ ...prev, referenciaPago: "" }));
      await loadData();
    } catch {
      setSigFeedback({ type: "err", text: "Error de conexión al registrar solicitud." });
    } finally {
      setSubmittingSig(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner Resumen de Plan Actual */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-blue-300 font-bold">Tu Plan Actual</p>
          <h2 className="text-2xl font-black mt-0.5">
            {issuer?.planName ||
              (issuer?.planType === "PAY_PER_INVOICE"
                ? "Pago por Factura ($0.10)"
                : issuer?.planType === "ANNUAL_SIGNATURE"
                ? "Firma Electrónica + 1 Año de Facturación"
                : issuer?.planType === "UNLIMITED"
                ? "Plan Ilimitado"
                : "Plan Pro / Paquete")}
          </h2>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-300">
            {issuer?.planType === "PAY_PER_INVOICE" ? (
              <span className="bg-white/10 px-3 py-1 rounded-full font-bold text-emerald-300">
                💰 Saldo: ${(issuer?.balance ?? 0).toFixed(2)} (≈ {Math.floor((issuer?.balance ?? 0) / (systemConfig?.pricePerInvoice ?? 0.10))} facturas)
              </span>
            ) : issuer?.unlimitedInvoices ? (
              <span className="bg-white/10 px-3 py-1 rounded-full font-bold text-emerald-300">
                ♾️ Facturas Ilimitadas vigentes hasta {new Date(issuer.subscriptionEnds).toLocaleDateString()}
              </span>
            ) : (
              <span className="bg-white/10 px-3 py-1 rounded-full font-bold text-emerald-300">
                🧾 Facturas disponibles: {issuer?.invoiceCredits ?? 0}
              </span>
            )}
            <span className="bg-white/10 px-3 py-1 rounded-full font-semibold">
              {issuer?.allowMultiEstablishment || ["PACKAGE", "UNLIMITED", "ANNUAL_SIGNATURE", "MONTHLY"].includes(issuer?.planType)
                ? "🏢 Multi-Establecimiento Habilitado"
                : "🏪 1 Establecimiento (Básico)"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedPlan(null);
            setTopupMode(true);
            setPayFeedback(null);
          }}
          className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md transition cursor-pointer"
        >
          <Wallet className="w-4 h-4" />
          Recargar Saldo ($0.10/factura)
        </button>
      </div>

      {/* Catálogo Dinámico de Planes */}
      <div>
        <div className="mb-4">
          <h3 className="text-lg font-black text-slate-900">Planes de Facturación Electrónica</h3>
          <p className="text-xs text-slate-500">
            Elige pagar solo por lo que emites o ahorra con nuestros paquetes con múltiples establecimientos y soporte prioritario.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.map((plan) => {
            const featureLines = (plan.features || "")
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);
            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-6 border-2 flex flex-col justify-between transition bg-white ${
                  plan.highlighted
                    ? "border-blue-600 shadow-xl ring-4 ring-blue-50"
                    : "border-slate-200 hover:border-blue-300 shadow-xs"
                }`}
              >
                {plan.badge && (
                  <span
                    className={`absolute -top-3 right-5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      plan.highlighted ? "bg-blue-600 text-white" : "bg-slate-800 text-white"
                    }`}
                  >
                    {plan.badge}
                  </span>
                )}

                <div>
                  <h4 className="text-lg font-black text-slate-900">{plan.name}</h4>
                  {plan.description && <p className="text-xs text-slate-500 mt-1">{plan.description}</p>}

                  <div className="mt-4 pb-4 border-b border-slate-100 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-slate-900">${plan.price.toFixed(2)}</span>
                    <span className="text-xs font-semibold text-slate-500">
                      {plan.billingType === "PAY_PER_INVOICE"
                        ? "/ por factura generada"
                        : plan.isUnlimited
                        ? `/ ${plan.durationDays} días ilimitado`
                        : `/ ${plan.invoiceLimit} facturas`}
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2.5 text-xs text-slate-700">
                    {featureLines.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2 font-semibold text-blue-700">
                      <Building2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {plan.allowMultiEstablishment
                          ? "Múltiples establecimientos incluidos"
                          : "1 establecimiento principal"}
                      </span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setTopupMode(plan.billingType === "PAY_PER_INVOICE");
                    setPayFeedback(null);
                  }}
                  className={`mt-6 w-full py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition cursor-pointer ${
                    plan.highlighted
                      ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                >
                  {plan.billingType === "PAY_PER_INVOICE" ? "Recargar Billetera" : `Adquirir ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal de Pago de Plan / Recarga */}
      {(selectedPlan || topupMode) && (
        <div className="bg-blue-50/70 border-2 border-blue-200 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                {topupMode && !selectedPlan
                  ? "Recarga de Billetera (Pago por Factura)"
                  : selectedPlan?.billingType === "PAY_PER_INVOICE"
                  ? "Recarga de Billetera ($0.10 / factura)"
                  : `Activar ${selectedPlan?.name} — $${selectedPlan?.price.toFixed(2)}`}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Realiza tu transferencia a cualquiera de nuestras cuentas y registra la referencia.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setTopupMode(false);
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cerrar ✕
            </button>
          </div>

          {bankAccounts?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {bankAccounts.map((acc: any) => (
                <div key={acc.id} className="bg-white rounded-xl border border-slate-200 p-3 text-xs">
                  <p className="font-bold text-slate-900">{acc.banco} ({acc.tipoCuenta})</p>
                  <p className="font-mono text-blue-700 font-bold">{acc.numeroCuenta}</p>
                  <p className="text-slate-500">{acc.titular}</p>
                </div>
              ))}
            </div>
          )}

          {payFeedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold border ${
                payFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {payFeedback.text}
            </div>
          )}

          <form onSubmit={handlePlanPayment} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(topupMode || selectedPlan?.billingType === "PAY_PER_INVOICE") && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Monto a recargar (mín. $5)</label>
                <input
                  type="number"
                  step="0.01"
                  min="5"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                />
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Banco Destino</label>
              <input
                type="text"
                required
                value={payBank}
                onChange={(e) => setPayBank(e.target.value)}
                placeholder="Ej. Banco de Loja"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">N° Comprobante / Referencia</label>
              <input
                type="text"
                required
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Ej. 482910384"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={submittingPay}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {submittingPay ? "Enviando..." : "Confirmar y Enviar Comprobante"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECCIÓN ESPECIAL: COMPRA DE FIRMA ELECTRÓNICA + 1 AÑO DE FACTURACIÓN INCLUIDA */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-cyan-700 px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-cyan-200" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest bg-amber-400 text-slate-900 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> ¡Incluye {includedMonths} Meses de Facturación!
              </span>
              <h3 className="text-xl font-black mt-1">Compra tu Firma Electrónica (.p12)</h3>
              <p className="text-xs text-blue-100">
                Al aprobarse tu compra se activa <strong>de inmediato</strong> {includedMonths} meses de facturación electrónica (
                {includedInvoices <= 0 ? "facturas ilimitadas" : `${includedInvoices} facturas incluidas`}) + Múltiples Establecimientos.
              </p>
            </div>
          </div>
          <div className="text-right bg-white/10 px-5 py-3 rounded-2xl border border-white/20">
            <p className="text-[10px] uppercase tracking-wider text-cyan-200 font-bold">Total a Pagar</p>
            <p className="text-3xl font-black">${currentSigPrice.toFixed(2)}</p>
            <p className="text-[11px] text-blue-100">
              {sigTipo === "NATURAL" ? "Persona Natural" : "Persona Jurídica"} • {sigYears} {sigYears === 1 ? "Año" : "Años"}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Selectores de Tipo y Vigencia */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-2">1. Tipo de Firma Electrónica</label>
              <div className="grid grid-cols-2 gap-2">
                {(["NATURAL", "JURIDICA"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setSigTipo(tp)}
                    className={`py-3 px-4 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      sigTipo === tp
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {tp === "NATURAL" ? "👤 Persona Natural" : "🏢 Persona Jurídica"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-2">2. Vigencia de la Firma</label>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSigYears(yr)}
                    className={`py-2.5 px-3 rounded-xl border-2 text-center transition cursor-pointer ${
                      sigYears === yr
                        ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-xs font-black">{yr} {yr === 1 ? "Año" : "Años"}</div>
                    <div className="text-sm font-black text-indigo-700">${getSignaturePrice(sigTipo, yr).toFixed(2)}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {sigFeedback && (
            <div
              className={`p-3.5 rounded-xl text-xs font-bold border ${
                sigFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {sigFeedback.text}
            </div>
          )}

          <form onSubmit={handleSignatureOrder} className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre Completo del Solicitante</label>
              <input
                type="text"
                required
                value={sigForm.nombreSolicitante}
                onChange={(e) => setSigForm({ ...sigForm, nombreSolicitante: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Cédula / Pasaporte</label>
              <input
                type="text"
                required
                value={sigForm.cedulaSolicitante}
                onChange={(e) => setSigForm({ ...sigForm, cedulaSolicitante: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Celular / WhatsApp</label>
              <input
                type="text"
                required
                value={sigForm.celular}
                onChange={(e) => setSigForm({ ...sigForm, celular: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Correo Electrónico</label>
              <input
                type="email"
                required
                value={sigForm.email}
                onChange={(e) => setSigForm({ ...sigForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Banco al que Transferiste</label>
              <input
                type="text"
                required
                value={sigForm.bancoDestino}
                onChange={(e) => setSigForm({ ...sigForm, bancoDestino: e.target.value })}
                placeholder="Ej. Banco de Loja"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">N° Comprobante / Referencia</label>
              <input
                type="text"
                required
                value={sigForm.referenciaPago}
                onChange={(e) => setSigForm({ ...sigForm, referenciaPago: e.target.value })}
                placeholder="Ej. 89123456"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="md:col-span-3 flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                Activación inmediata de 1 año de facturación apenas se apruebe tu pago.
              </span>
              <button
                type="submit"
                disabled={submittingSig}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
              >
                {submittingSig ? "Enviando Solicitud..." : `Solicitar Firma ($${currentSigPrice.toFixed(2)})`}
              </button>
            </div>
          </form>

          {/* Historial de Solicitudes de Firma del Cliente */}
          {signatureOrders.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                Mis Solicitudes de Firma Electrónica
              </h4>
              <div className="space-y-2">
                {signatureOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">
                        Firma {ord.tipoPersona === "JURIDICA" ? "Jurídica" : "Natural"} ({ord.vigenciaAnios} {ord.vigenciaAnios === 1 ? "Año" : "Años"})
                      </span>
                      <span className="text-slate-500 ml-2">• ${ord.monto.toFixed(2)} • Ref: {ord.referenciaPago}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {ord.estadoPago === "APROBADO" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pago Aprobado (Facturación Activa)
                        </span>
                      ) : ord.estadoPago === "RECHAZADO" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> Rechazado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                          <Clock className="w-3.5 h-3.5" /> Verificando Pago
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-slate-500">
                        Firma: <strong>{ord.estadoFirma}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
