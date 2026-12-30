"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Building2,
  CheckCircle2,
  ShieldAlert,
  Wallet,
  Layers,
  Calendar,
  Infinity as InfinityIcon,
  Store,
  FileSignature,
  Plus,
  Loader2,
} from "lucide-react";

interface BillingPlanOption {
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
  active: boolean;
}

interface CompanyLike {
  id: number;
  ruc: string;
  nombreEmpresa: string;
  razonSocial?: string;
  status: string;
  planType: string;
  planName?: string | null;
  monthlyFee: number;
  balance: number;
  invoiceCredits?: number;
  unlimitedInvoices?: boolean;
  allowMultiEstablishment?: boolean;
  subscriptionEnds: string;
}

interface AdminCompanyManageModalProps {
  company: CompanyLike | null;
  onClose: () => void;
  getApiUrl: (path: string) => string;
  systemConfig?: {
    pricePerInvoice?: number;
    signatureIncludedMonths?: number;
    signatureIncludedInvoices?: number;
  } | null;
  onUpdateCompany: (targetId: number, fields: Record<string, any>) => Promise<void>;
}

function getPlanLabel(c: CompanyLike): string {
  if (c.planName) return c.planName;
  switch (c.planType) {
    case "PAY_PER_INVOICE":
      return "Pago por Factura";
    case "PACKAGE":
    case "PACKAGE_200":
      return "Plan por Paquete";
    case "UNLIMITED":
      return "Plan Ilimitado";
    case "ANNUAL_SIGNATURE":
      return "Firma Electrónica + 1 Año";
    case "MONTHLY":
      return "Mensualidad (Legacy)";
    default:
      return c.planType;
  }
}

export default function AdminCompanyManageModal({
  company,
  onClose,
  getApiUrl,
  systemConfig,
  onUpdateCompany,
}: AdminCompanyManageModalProps) {
  const [plans, setPlans] = useState<BillingPlanOption[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [balanceInput, setBalanceInput] = useState("");
  const [creditsInput, setCreditsInput] = useState("");
  const [dateInput, setDateInput] = useState("");

  useEffect(() => {
    if (!company) return;
    setFeedback(null);
    setErrorMsg(null);
    setBalanceInput("");
    setCreditsInput("");
    setDateInput(company.subscriptionEnds ? String(company.subscriptionEnds).split("T")[0] : "");

    let active = true;
    setLoadingPlans(true);
    fetch(getApiUrl("/api/plans"))
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list: BillingPlanOption[] = Array.isArray(data) ? data : data?.plans || [];
        setPlans(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPlans(false);
      });

    return () => {
      active = false;
    };
  }, [company?.id]);

  useEffect(() => {
    if (company?.subscriptionEnds) {
      setDateInput(String(company.subscriptionEnds).split("T")[0]);
    }
  }, [company?.subscriptionEnds]);

  if (!company) return null;

  const pricePerInv = systemConfig?.pricePerInvoice ?? 0.1;
  const sigMonths = systemConfig?.signatureIncludedMonths ?? 12;
  const sigInvoices = systemConfig?.signatureIncludedInvoices ?? 200;

  const runAction = async (fields: Record<string, any>, successMsg: string) => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onUpdateCompany(company.id, fields);
      setFeedback(successMsg);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo aplicar el cambio. Revisa tu sesión de administrador.");
    } finally {
      setSaving(false);
    }
  };

  const handleApplySelectedPlan = async () => {
    if (!selectedPlanKey) return;
    if (selectedPlanKey === "ANNUAL_SIGNATURE") {
      await runAction(
        { applyAnnualSignature: true },
        `Activado: Firma Electrónica + ${sigMonths} meses (${sigInvoices === 0 ? "Ilimitado" : `+${sigInvoices} facturas`}).`
      );
      setSelectedPlanKey("");
      return;
    }

    const planId = parseInt(selectedPlanKey, 10);
    const chosen = plans.find((p) => p.id === planId);
    if (!chosen) return;

    await runAction(
      { applyBillingPlanId: chosen.id },
      `Plan "${chosen.name}" aplicado correctamente.`
    );
    setSelectedPlanKey("");
  };

  const handleAdjustBalance = async (amount: number) => {
    if (!amount || isNaN(amount)) return;
    await runAction(
      { balanceChange: amount },
      `Saldo ${amount > 0 ? "recargado" : "ajustado"} en $${amount.toFixed(2)}.`
    );
    setBalanceInput("");
  };

  const handleAdjustCredits = async (delta: number) => {
    if (!delta || isNaN(delta)) return;
    await runAction(
      { creditsChange: delta },
      `Cupo ${delta > 0 ? "incrementado" : "ajustado"} en ${delta > 0 ? `+${delta}` : delta} facturas.`
    );
    setCreditsInput("");
  };

  const handleSetExactCredits = async (exactVal: number) => {
    if (isNaN(exactVal) || exactVal < 0) return;
    await runAction(
      { invoiceCredits: exactVal },
      `Cupo de facturas fijado exactamente en ${exactVal}.`
    );
    setCreditsInput("");
  };

  const isExpiredByDate = (() => {
    if (!company.subscriptionEnds || company.planType === "PAY_PER_INVOICE") return false;
    const end = new Date(company.subscriptionEnds);
    end.setHours(23, 59, 59, 999);
    return end < new Date();
  })();

  const handleExtendDays = async (days: number) => {
    const currentEnd = company.subscriptionEnds ? new Date(company.subscriptionEnds) : new Date();
    const base = currentEnd > new Date() ? currentEnd : new Date();
    base.setDate(base.getDate() + days);
    const iso = base.toISOString().split("T")[0];
    await runAction({ subscriptionEnds: iso }, `Vigencia extendida hasta ${iso}.`);
  };

  const selectedPlanObj =
    selectedPlanKey && selectedPlanKey !== "ANNUAL_SIGNATURE"
      ? plans.find((p) => p.id === parseInt(selectedPlanKey, 10))
      : null;

  const formattedExpiry = company.subscriptionEnds
    ? new Date(company.subscriptionEnds).toLocaleDateString("es-EC", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

  const availablePayPerInvoiceCount = Math.floor((company.balance || 0) / Math.max(pricePerInv, 0.01));

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50/80 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-zinc-950 truncate uppercase">
                {company.nombreEmpresa}
              </h3>
              <p className="text-xs text-zinc-500 font-mono">RUC {company.ruc}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const isSuspending = company.status === "ACTIVE";
                if (
                  isSuspending &&
                  !window.confirm(
                    `¿Suspender la cuenta de ${company.nombreEmpresa}?\n\nLa empresa no podrá iniciar sesión ni emitir facturas hasta que vuelvas a habilitarla.`
                  )
                ) {
                  return;
                }
                runAction(
                  { status: isSuspending ? "SUSPENDED" : "ACTIVE" },
                  isSuspending
                    ? "Empresa suspendida. El acceso y la facturación quedaron bloqueados."
                    : "Empresa habilitada nuevamente."
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                company.status === "ACTIVE"
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              {company.status === "ACTIVE" ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" /> Suspender
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Habilitar
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200/60 transition cursor-pointer"
              title="Cerrar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-900">
              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Resumen actual */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                Plan Vigente
              </span>
              <span className="text-xs font-bold text-zinc-950 block mt-1 truncate" title={getPlanLabel(company)}>
                {getPlanLabel(company)}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                Billetera
              </span>
              <span className="text-sm font-bold text-zinc-950 tabular-nums block mt-0.5">
                ${(company.balance || 0).toFixed(2)}
              </span>
              {company.planType === "PAY_PER_INVOICE" && (
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  ≈ {availablePayPerInvoiceCount} facturas
                </span>
              )}
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                Cupo Facturas
              </span>
              <span className="text-sm font-bold text-emerald-700 tabular-nums block mt-0.5">
                {company.unlimitedInvoices || company.planType === "UNLIMITED"
                  ? "Ilimitado"
                  : `${company.invoiceCredits || 0}`}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                Vence / Estado
              </span>
              <span className="text-xs font-bold text-zinc-950 block mt-1">{formattedExpiry}</span>
              <span
                className={`text-[10px] font-semibold ${
                  company.status !== "ACTIVE"
                    ? "text-rose-600"
                    : isExpiredByDate
                    ? "text-amber-600"
                    : "text-emerald-700"
                }`}
              >
                {company.status !== "ACTIVE"
                  ? "Suspendido"
                  : isExpiredByDate
                  ? "Plan Vencido"
                  : "Servicio Activo"}
              </span>
            </div>
          </div>

          {/* Bloque 1: Asignar Plan del Catálogo Vigente */}
          <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-emerald-700" />
                Asignar o Cambiar Plan Comercial
              </h4>
              {loadingPlans && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedPlanKey}
                onChange={(e) => setSelectedPlanKey(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
              >
                <option value="">Selecciona un plan del catálogo...</option>
                {plans.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} — ${p.price.toFixed(2)}{" "}
                    {p.billingType === "PAY_PER_INVOICE"
                      ? "(por factura)"
                      : p.isUnlimited || p.billingType === "UNLIMITED"
                      ? `(Ilimitado · ${p.durationDays}d)`
                      : `(${p.invoiceLimit} facturas · ${p.durationDays}d)`}
                  </option>
                ))}
                <option value="ANNUAL_SIGNATURE">
                  Firma Electrónica + {sigMonths} Meses de Facturación (
                  {sigInvoices === 0 ? "Ilimitado" : `${sigInvoices} facturas`})
                </option>
              </select>

              <button
                type="button"
                disabled={!selectedPlanKey || saving}
                onClick={handleApplySelectedPlan}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold transition cursor-pointer shrink-0"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                Aplicar Plan
              </button>
            </div>

            {selectedPlanObj && (
              <div className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2 text-[11px] text-zinc-600 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Esquema: <strong className="text-zinc-900">{selectedPlanObj.billingType}</strong>
                </span>
                {selectedPlanObj.billingType === "PACKAGE" && !selectedPlanObj.isUnlimited && (
                  <span>
                    Sumará: <strong className="text-emerald-700">+{selectedPlanObj.invoiceLimit} facturas</strong>
                  </span>
                )}
                {(selectedPlanObj.isUnlimited || selectedPlanObj.billingType === "UNLIMITED") && (
                  <span>
                    Cupo: <strong className="text-emerald-700">Ilimitado</strong>
                  </span>
                )}
                {selectedPlanObj.durationDays > 0 && (
                  <span>
                    Vigencia: <strong className="text-zinc-900">+{selectedPlanObj.durationDays} días</strong>
                  </span>
                )}
                <span>
                  Multi-establecimiento:{" "}
                  <strong className="text-zinc-900">{selectedPlanObj.allowMultiEstablishment ? "Sí" : "No"}</strong>
                </span>
              </div>
            )}

            {selectedPlanKey === "ANNUAL_SIGNATURE" && (
              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900 flex items-center gap-2">
                <FileSignature className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <span>
                  Activa <strong>Firma Electrónica + {sigMonths} meses</strong>, habilita múltiples establecimientos y{" "}
                  {sigInvoices === 0 ? "facturación ilimitada" : `suma +${sigInvoices} facturas al cupo`}.
                </span>
              </div>
            )}
          </div>

          {/* Bloque 2: Ajustes Rápidos de Billetera, Cupo y Vigencia */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Billetera (Pago por Factura) */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
              <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-zinc-700" />
                Recargar / Ajustar Saldo ($)
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 20, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={saving}
                    onClick={() => handleAdjustBalance(amt)}
                    className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-900 hover:text-white text-[11px] font-semibold text-zinc-800 transition cursor-pointer tabular-nums"
                  >
                    +${amt}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  placeholder="Ej. 15.00 o -5.00"
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-mono text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <button
                  type="button"
                  disabled={saving || !balanceInput}
                  onClick={() => handleAdjustBalance(parseFloat(balanceInput))}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            </div>

            {/* Cupo de Facturas (Paquetes / Firma Anual) */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-emerald-700" />
                  Cupo de Facturas (Manual o Sumar)
                </h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 200, 500].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    disabled={saving}
                    onClick={() => handleAdjustCredits(qty)}
                    className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-700 hover:text-white text-[11px] font-semibold text-emerald-900 transition cursor-pointer tabular-nums"
                  >
                    +{qty}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="1"
                  placeholder="Ej. 200, 0 o -10"
                  value={creditsInput}
                  onChange={(e) => setCreditsInput(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-mono text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <button
                  type="button"
                  disabled={saving || creditsInput === "" || parseInt(creditsInput, 10) < 0}
                  onClick={() => handleSetExactCredits(parseInt(creditsInput, 10))}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold cursor-pointer shrink-0"
                  title="Reemplazar el cupo actual por este número exacto"
                >
                  Fijar
                </button>
                <button
                  type="button"
                  disabled={saving || creditsInput === "" || parseInt(creditsInput, 10) === 0}
                  onClick={() => handleAdjustCredits(parseInt(creditsInput, 10))}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-zinc-300 text-white text-xs font-semibold cursor-pointer shrink-0"
                  title="Sumar (o restar si es negativo) al cupo actual"
                >
                  Sumar
                </button>
              </div>
              <p className="text-[10px] text-zinc-500">
                Usa <strong>Fijar</strong> para colocar el número exacto (ej. <code>200</code> o <code>0</code>) o <strong>Sumar</strong> para agregar/restar.
              </p>
            </div>
          </div>

          {/* Bloque 3: Vigencia y Permisos Especiales */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Fecha de Vencimiento */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
              <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-zinc-700" />
                Vigencia del Plan
              </h4>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleExtendDays(30)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-900 hover:text-white text-[11px] font-semibold text-zinc-800 transition cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> 30 días
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleExtendDays(365)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-900 hover:text-white text-[11px] font-semibold text-zinc-800 transition cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> 1 año
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-mono text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <button
                  type="button"
                  disabled={saving || !dateInput}
                  onClick={() => runAction({ subscriptionEnds: dateInput }, `Fecha de vencimiento actualizada a ${dateInput}.`)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </div>

            {/* Permisos Especiales */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
              <h4 className="text-xs font-bold text-zinc-900">Permisos del Emisor</h4>

              <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 cursor-pointer">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-zinc-700" />
                  <div>
                    <span className="text-xs font-semibold text-zinc-900 block">Múltiples Establecimientos</span>
                    <span className="text-[10px] text-zinc-500">Permite crear sucursales 002, 003...</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={Boolean(company.allowMultiEstablishment)}
                  onChange={(e) =>
                    runAction(
                      { allowMultiEstablishment: e.target.checked },
                      e.target.checked
                        ? "Múltiples establecimientos habilitados."
                        : "Múltiples establecimientos desactivados."
                    )
                  }
                  className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 cursor-pointer">
                <div className="flex items-center gap-2">
                  <InfinityIcon className="h-4 w-4 text-emerald-700" />
                  <div>
                    <span className="text-xs font-semibold text-zinc-900 block">Facturación Ilimitada</span>
                    <span className="text-[10px] text-zinc-500">No descuenta cupo mientras esté vigente</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={Boolean(company.unlimitedInvoices)}
                  onChange={(e) =>
                    runAction(
                      { unlimitedInvoices: e.target.checked },
                      e.target.checked ? "Facturación ilimitada activada." : "Facturación ilimitada desactivada."
                    )
                  }
                  className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
          >
            Cerrar Gestión
          </button>
        </div>
      </div>
    </div>
  );
}
