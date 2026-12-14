"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ShieldCheck,
  Building2,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  FileKey2,
  ArrowRight,
  X,
  Upload,
} from "lucide-react";
import { uploadImageMedia } from "@/lib/mediaUpload";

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

  const [payAmount, setPayAmount] = useState("10.00");
  const [payBank, setPayBank] = useState("");
  const [payRef, setPayRef] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payFeedback, setPayFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [sigTipo, setSigTipo] = useState<"NATURAL" | "JURIDICA">("NATURAL");
  const [sigYears, setSigYears] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [sigForm, setSigForm] = useState({
    nombreSolicitante: `${issuer?.nombres || ""} ${issuer?.apellidos || ""}`.trim() || issuer?.razonSocial || "",
    cedulaSolicitante: (issuer?.ruc || "").slice(0, 10),
    email: issuer?.email || "",
    celular: issuer?.celular || "",
    bancoDestino: "",
    referenciaPago: "",
    comprobanteBase64: "",
    cedulaFrontalBase64: "",
    cedulaPosteriorBase64: "",
  });

  const handleSigFile = async (
    field: "comprobanteBase64" | "cedulaFrontalBase64" | "cedulaPosteriorBase64",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSigFeedback(null);
    try {
      const folder = field === "comprobanteBase64" ? "comprobantes" : "cedulas";
      const { url } = await uploadImageMedia(file, folder, 4);
      setSigForm((prev) => ({ ...prev, [field]: url }));
    } catch (err: any) {
      setSigFeedback({ type: "err", text: err.message || "Error al subir la imagen." });
    }
  };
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

  const getSignaturePrice = (tipo: "NATURAL" | "JURIDICA", years: 1 | 2 | 3 | 4 | 5) => {
    if (tipo === "JURIDICA") {
      if (years === 5) return systemConfig?.signaturePriceJuridica5Y ?? 115;
      if (years === 4) return systemConfig?.signaturePriceJuridica4Y ?? 95;
      if (years === 3) return systemConfig?.signaturePriceJuridica3Y ?? 75;
      if (years === 2) return systemConfig?.signaturePriceJuridica2Y ?? 55;
      return systemConfig?.signaturePriceJuridica1Y ?? 35;
    }
    if (years === 5) return systemConfig?.signaturePriceNatural5Y ?? 85;
    if (years === 4) return systemConfig?.signaturePriceNatural4Y ?? 70;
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
        text: "Comprobante enviado. Al verificarse tu pago, tu plan o saldo se activará de inmediato.",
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
        setSigFeedback({ type: "err", text: data.error || "No se pudo enviar tu solicitud." });
        return;
      }
      setSigFeedback({
        type: "ok",
        text: "Solicitud registrada. Al aprobarse la compra, tu año de facturación se activará inmediatamente.",
      });
      setSigForm((prev) => ({
        ...prev,
        referenciaPago: "",
        comprobanteBase64: "",
        cedulaFrontalBase64: "",
        cedulaPosteriorBase64: "",
      }));
      await loadData();
    } catch {
      setSigFeedback({ type: "err", text: "Error de conexión al registrar solicitud." });
    } finally {
      setSubmittingSig(false);
    }
  };

  const planDisplayName =
    issuer?.planName ||
    (issuer?.planType === "PAY_PER_INVOICE"
      ? "Pago por Factura ($0.10)"
      : issuer?.planType === "ANNUAL_SIGNATURE"
      ? "Firma Electrónica + 1 Año"
      : issuer?.planType === "UNLIMITED"
      ? "Plan Ilimitado"
      : "Plan Pro");

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-10">
      {/* Resumen sobrio de Suscripción Actual */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Suscripción activa
            </span>
          </div>
          <h2 className="text-2xl font-semibold text-zinc-950 tracking-tight">{planDisplayName}</h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-zinc-600 tabular-nums">
            {issuer?.planType === "PAY_PER_INVOICE" ? (
              <div>
                <span className="text-zinc-400">Saldo disponible: </span>
                <strong className="text-zinc-950 font-semibold">${(issuer?.balance ?? 0).toFixed(2)}</strong>
                <span className="text-zinc-400 ml-1">
                  (≈ {Math.floor((issuer?.balance ?? 0) / (systemConfig?.pricePerInvoice ?? 0.1))} facturas)
                </span>
              </div>
            ) : issuer?.unlimitedInvoices ? (
              <div>
                <span className="text-zinc-400">Cupo: </span>
                <strong className="text-emerald-700 font-semibold">Ilimitado</strong>
                <span className="text-zinc-400 ml-1">
                  hasta {new Date(issuer.subscriptionEnds).toLocaleDateString()}
                </span>
              </div>
            ) : (
              <div>
                <span className="text-zinc-400">Facturas disponibles: </span>
                <strong className="text-zinc-950 font-semibold">{issuer?.invoiceCredits ?? 0}</strong>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>
                {issuer?.allowMultiEstablishment ||
                ["PACKAGE", "UNLIMITED", "ANNUAL_SIGNATURE", "MONTHLY"].includes(issuer?.planType)
                  ? "Múltiples establecimientos habilitados"
                  : "1 establecimiento"}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedPlan(null);
            setTopupMode(true);
            setPayFeedback(null);
          }}
          className="inline-flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs px-5 py-3 rounded-xl transition cursor-pointer shrink-0"
        >
          <Wallet className="w-4 h-4" />
          Recargar billetera
        </button>
      </div>

      {/* Catálogo de Planes */}
      <section className="space-y-5">
        <div className="border-b border-zinc-200 pb-4">
          <h3 className="text-lg font-semibold text-zinc-950 tracking-tight">Planes de facturación</h3>
          <p className="text-xs text-zinc-500 mt-1">
            Sin contratos forzosos. Cambia de modalidad o suma paquetes cuando tu operación lo requiera.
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
                className={`rounded-2xl p-6 flex flex-col justify-between transition bg-white ${
                  plan.highlighted
                    ? "border-2 border-zinc-950 shadow-sm"
                    : "border border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h4 className="text-base font-semibold text-zinc-950">{plan.name}</h4>
                    {plan.badge && (
                      <span
                        className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full ${
                          plan.highlighted
                            ? "bg-zinc-950 text-white"
                            : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  {plan.description && (
                    <p className="text-xs text-zinc-500 leading-relaxed min-h-[32px]">{plan.description}</p>
                  )}

                  <div className="mt-5 pb-5 border-b border-zinc-100 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-3xl font-semibold text-zinc-950 tracking-tight">
                      ${plan.price.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {plan.billingType === "PAY_PER_INVOICE"
                        ? "/ factura emitida"
                        : plan.isUnlimited
                        ? `/ ${plan.durationDays} días ilimitado`
                        : `/ ${plan.invoiceLimit} facturas`}
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-zinc-600">
                    {featureLines.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2.5 text-zinc-900 font-medium pt-1">
                      <Building2 className="w-3.5 h-3.5 text-zinc-700 shrink-0 mt-0.5" />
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
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl font-medium text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    plan.highlighted
                      ? "bg-zinc-950 hover:bg-zinc-800 text-white"
                      : "bg-white hover:bg-zinc-50 text-zinc-950 border border-zinc-300"
                  }`}
                >
                  <span>{plan.billingType === "PAY_PER_INVOICE" ? "Recargar saldo" : `Elegir ${plan.name}`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Panel de Registro de Transferencia (Plan o Recarga) */}
      {(selectedPlan || topupMode) && (
        <div className="bg-white border-2 border-zinc-900 rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-zinc-950 text-white flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-semibold text-zinc-950 text-sm">
                  {topupMode && !selectedPlan
                    ? "Recarga de billetera (Pago por factura)"
                    : selectedPlan?.billingType === "PAY_PER_INVOICE"
                    ? "Recarga de billetera ($0.10 / factura)"
                    : `Activar ${selectedPlan?.name} — $${selectedPlan?.price.toFixed(2)}`}
                </h4>
                <p className="text-xs text-zinc-500">
                  Transfiere a cualquiera de las cuentas autorizadas y registra tu número de comprobante.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setTopupMode(false);
              }}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {bankAccounts?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {bankAccounts.map((acc: any) => (
                <div key={acc.id} className="bg-zinc-50 rounded-xl border border-zinc-200 p-3.5 text-xs space-y-0.5">
                  <p className="font-semibold text-zinc-900">
                    {acc.banco} · {acc.tipoCuenta}
                  </p>
                  <p className="font-mono text-zinc-950 font-semibold tabular-nums">{acc.numeroCuenta}</p>
                  <p className="text-zinc-500">{acc.titular}</p>
                </div>
              ))}
            </div>
          )}

          {payFeedback && (
            <div
              className={`px-4 py-3 rounded-xl text-xs font-medium border ${
                payFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {payFeedback.text}
            </div>
          )}

          <form onSubmit={handlePlanPayment} className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {(topupMode || selectedPlan?.billingType === "PAY_PER_INVOICE") && (
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Monto (mín. $5.00)</label>
                <input
                  type="number"
                  step="0.01"
                  min="5"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Banco destino</label>
              <input
                type="text"
                required
                value={payBank}
                onChange={(e) => setPayBank(e.target.value)}
                placeholder="Ej. Banco de Loja"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Número de comprobante</label>
              <input
                type="text"
                required
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Ej. 482910384"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={submittingPay}
                className="bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs px-5 py-2.5 rounded-lg transition disabled:opacity-50 cursor-pointer"
              >
                {submittingPay ? "Enviando..." : "Enviar comprobante"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECCIÓN: FIRMA ELECTRÓNICA + 1 AÑO DE FACTURACIÓN */}
      <section className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="p-6 border-b border-zinc-200 flex flex-col md:flex-row md:items-center justify-between gap-5 bg-zinc-50/70">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center shrink-0">
              <FileKey2 className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Incluye {includedMonths} meses de facturación electrónica
              </div>
              <h3 className="text-lg font-semibold text-zinc-950 tracking-tight">
                Adquirir Firma Electrónica (.p12)
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5 max-w-xl">
                Al aprobarse tu compra, tu facturación se activa <strong>de inmediato</strong> por {includedMonths} meses (
                {includedInvoices <= 0 ? "comprobantes ilimitados" : `${includedInvoices} comprobantes incluidos`}) con múltiples establecimientos.
              </p>
            </div>
          </div>

          <div className="md:text-right border-t md:border-t-0 pt-4 md:pt-0 border-zinc-200 shrink-0 tabular-nums">
            <p className="text-[11px] text-zinc-500 font-medium">Total a pagar</p>
            <p className="text-3xl font-semibold text-zinc-950 tracking-tight">${currentSigPrice.toFixed(2)}</p>
            <p className="text-[11px] text-zinc-500">
              {sigTipo === "NATURAL" ? "Persona Natural" : "Persona Jurídica"} · {sigYears}{" "}
              {sigYears === 1 ? "año" : "años"}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-2">1. Tipo de certificado</label>
              <div className="grid grid-cols-2 gap-2.5">
                {(["NATURAL", "JURIDICA"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setSigTipo(tp)}
                    className={`py-2.5 px-3.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      sigTipo === tp
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                    }`}
                  >
                    {tp === "NATURAL" ? "Persona Natural" : "Persona Jurídica"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-2">2. Vigencia</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 tabular-nums">
                {([1, 2, 3, 4, 5] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSigYears(yr)}
                    className={`py-2 px-3 rounded-xl border text-center transition cursor-pointer ${
                      sigYears === yr
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                    }`}
                  >
                    <div className="text-[11px] opacity-80">
                      {yr} {yr === 1 ? "año" : "años"}
                    </div>
                    <div className="text-sm font-semibold">${getSignaturePrice(sigTipo, yr).toFixed(2)}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {sigFeedback && (
            <div
              className={`px-4 py-3 rounded-xl text-xs font-medium border ${
                sigFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {sigFeedback.text}
            </div>
          )}

          <form onSubmit={handleSignatureOrder} className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2 border-t border-zinc-100">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Nombre del solicitante</label>
              <input
                type="text"
                required
                value={sigForm.nombreSolicitante}
                onChange={(e) => setSigForm({ ...sigForm, nombreSolicitante: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Cédula / Pasaporte</label>
              <input
                type="text"
                required
                value={sigForm.cedulaSolicitante}
                onChange={(e) => setSigForm({ ...sigForm, cedulaSolicitante: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Celular / WhatsApp</label>
              <input
                type="text"
                required
                value={sigForm.celular}
                onChange={(e) => setSigForm({ ...sigForm, celular: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Correo electrónico</label>
              <input
                type="email"
                required
                value={sigForm.email}
                onChange={(e) => setSigForm({ ...sigForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Banco destino</label>
              <input
                type="text"
                required
                value={sigForm.bancoDestino}
                onChange={(e) => setSigForm({ ...sigForm, bancoDestino: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Número de comprobante</label>
              <input
                type="text"
                required
                value={sigForm.referenciaPago}
                onChange={(e) => setSigForm({ ...sigForm, referenciaPago: e.target.value })}
                placeholder="Ej. 89123456"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono focus:outline-none focus:border-zinc-900"
              />
            </div>

            {/* Carga obligatoria de Cédula (ambos lados) + Comprobante de Pago */}
            <div className="md:col-span-3 pt-2">
              <label className="block text-xs font-semibold text-zinc-900 mb-2">
                Documentos requeridos para gestionar tu firma (Cédula ambos lados + Comprobante de pago) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { field: "cedulaFrontalBase64" as const, label: "Foto Cédula (Frontal) *", doneLabel: "Cédula Frontal ✓" },
                  { field: "cedulaPosteriorBase64" as const, label: "Foto Cédula (Posterior) *", doneLabel: "Cédula Posterior ✓" },
                  { field: "comprobanteBase64" as const, label: "Comprobante de Pago *", doneLabel: "Comprobante ✓" },
                ].map((doc) => (
                  <label
                    key={doc.field}
                    className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-700 cursor-pointer transition text-center"
                  >
                    {sigForm[doc.field] ? (
                      <img
                        src={sigForm[doc.field]}
                        alt={doc.label}
                        className="w-full h-24 object-cover rounded-lg border border-zinc-200"
                      />
                    ) : (
                      <Upload className="w-4 h-4 text-zinc-400" />
                    )}
                    <span className="text-[11px] font-medium">
                      {sigForm[doc.field] ? doc.doneLabel : doc.label}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSigFile(doc.field, e)}
                      className="hidden"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-zinc-500">
                La facturación por {includedMonths} meses se habilita automáticamente al aprobarse el pago.
              </p>
              <button
                type="submit"
                disabled={submittingSig}
                className="bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs px-5 py-2.5 rounded-xl transition disabled:opacity-50 cursor-pointer tabular-nums"
              >
                {submittingSig ? "Enviando..." : `Solicitar firma ($${currentSigPrice.toFixed(2)})`}
              </button>
            </div>
          </form>

          {signatureOrders.length > 0 && (
            <div className="pt-5 border-t border-zinc-100 space-y-2.5">
              <h4 className="text-xs font-semibold text-zinc-900">Historial de solicitudes de firma</h4>
              <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                {signatureOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 text-xs"
                  >
                    <div className="tabular-nums">
                      <span className="font-semibold text-zinc-900">
                        Firma {ord.tipoPersona === "JURIDICA" ? "Jurídica" : "Natural"} · {ord.vigenciaAnios}{" "}
                        {ord.vigenciaAnios === 1 ? "año" : "años"}
                      </span>
                      <span className="text-zinc-500 ml-2">
                        ${ord.monto.toFixed(2)} · Ref. {ord.referenciaPago}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {ord.estadoPago === "APROBADO" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado · Facturación activa
                        </span>
                      ) : ord.estadoPago === "RECHAZADO" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> Rechazado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium text-[11px]">
                          <Clock className="w-3.5 h-3.5" /> En verificación
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-500">
                        Estado firma: <strong className="text-zinc-800">{ord.estadoFirma}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
