"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Save,
  Package,
  Sparkles,
  FileKey2,
} from "lucide-react";
import type { BillingPlanItem } from "./ClientPlansAndSignaturePanel";

interface Props {
  adminPassword: string;
  systemConfig: any;
  onRefreshSystemConfig: () => Promise<void>;
  getApiUrl: (endpoint: string) => string;
}

export function AdminPlansAndSignaturesPanel({
  adminPassword,
  systemConfig,
  onRefreshSystemConfig,
  getApiUrl,
}: Props) {
  const [subTab, setSubTab] = useState<"plans" | "signature-prices" | "signature-orders">("plans");
  const [plans, setPlans] = useState<BillingPlanItem[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Form crear/editar plan
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    billingType: "PACKAGE",
    price: "30.00",
    invoiceLimit: "200",
    isUnlimited: false,
    durationDays: "365",
    allowMultiEstablishment: true,
    features: "Soporte técnico prioritario\nActualizaciones constantes SRI\nMúltiples establecimientos",
    badge: "",
    highlighted: false,
    active: true,
    sortOrder: "5",
  });

  // Form precios de Firma Electrónica
  const [sigPrices, setSigPrices] = useState({
    pricePerInvoice: String(systemConfig?.pricePerInvoice ?? 0.10),
    signaturePriceNatural1Y: String(systemConfig?.signaturePriceNatural1Y ?? 25.0),
    signaturePriceNatural2Y: String(systemConfig?.signaturePriceNatural2Y ?? 40.0),
    signaturePriceNatural3Y: String(systemConfig?.signaturePriceNatural3Y ?? 55.0),
    signaturePriceJuridica1Y: String(systemConfig?.signaturePriceJuridica1Y ?? 35.0),
    signaturePriceJuridica2Y: String(systemConfig?.signaturePriceJuridica2Y ?? 55.0),
    signaturePriceJuridica3Y: String(systemConfig?.signaturePriceJuridica3Y ?? 75.0),
    signatureIncludedMonths: String(systemConfig?.signatureIncludedMonths ?? 12),
    signatureIncludedInvoices: String(systemConfig?.signatureIncludedInvoices ?? 200),
  });

  const loadAll = async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(getApiUrl("/api/plans?all=true"), { headers: { "x-admin-auth": "true" } }),
        fetch(getApiUrl("/api/signatures"), { headers: { "x-admin-auth": "true" } }),
      ]);
      if (pRes.ok) {
        const d = await pRes.json();
        if (Array.isArray(d)) setPlans(d);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        if (Array.isArray(d)) setOrders(d);
      }
    } catch (e) {
      console.error("Error cargando datos admin:", e);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (systemConfig) {
      setSigPrices({
        pricePerInvoice: String(systemConfig.pricePerInvoice ?? 0.10),
        signaturePriceNatural1Y: String(systemConfig.signaturePriceNatural1Y ?? 25.0),
        signaturePriceNatural2Y: String(systemConfig.signaturePriceNatural2Y ?? 40.0),
        signaturePriceNatural3Y: String(systemConfig.signaturePriceNatural3Y ?? 55.0),
        signaturePriceJuridica1Y: String(systemConfig.signaturePriceJuridica1Y ?? 35.0),
        signaturePriceJuridica2Y: String(systemConfig.signaturePriceJuridica2Y ?? 55.0),
        signaturePriceJuridica3Y: String(systemConfig.signaturePriceJuridica3Y ?? 75.0),
        signatureIncludedMonths: String(systemConfig.signatureIncludedMonths ?? 12),
        signatureIncludedInvoices: String(systemConfig.signatureIncludedInvoices ?? 200),
      });
    }
  }, [systemConfig]);

  const openNewPlan = () => {
    setEditingPlanId(null);
    setPlanForm({
      name: "",
      description: "",
      billingType: "PACKAGE",
      price: "50.00",
      invoiceLimit: "500",
      isUnlimited: false,
      durationDays: "365",
      allowMultiEstablishment: true,
      features: "500 facturas electrónicas incluidas\nMúltiples establecimientos ilimitados\nSoporte técnico prioritario\nActualizaciones constantes SRI",
      badge: "NUEVO",
      highlighted: false,
      active: true,
      sortOrder: String(plans.length + 1),
    });
    setShowPlanForm(true);
    setFeedback(null);
  };

  const openEditPlan = (p: BillingPlanItem) => {
    setEditingPlanId(p.id);
    setPlanForm({
      name: p.name,
      description: p.description || "",
      billingType: p.billingType,
      price: String(p.price),
      invoiceLimit: String(p.invoiceLimit),
      isUnlimited: p.isUnlimited,
      durationDays: String(p.durationDays),
      allowMultiEstablishment: p.allowMultiEstablishment,
      features: p.features || "",
      badge: p.badge || "",
      highlighted: p.highlighted,
      active: p.active,
      sortOrder: String(p.sortOrder),
    });
    setShowPlanForm(true);
    setFeedback(null);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch(getApiUrl("/api/plans"), {
        method: editingPlanId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", "x-admin-auth": "true" },
        body: JSON.stringify(editingPlanId ? { id: editingPlanId, ...planForm } : planForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Error al guardar el plan." });
        return;
      }
      setShowPlanForm(false);
      setFeedback({ type: "ok", text: editingPlanId ? "Plan actualizado correctamente." : "Nuevo plan creado y publicado." });
      await loadAll();
    } catch {
      setFeedback({ type: "err", text: "Error de conexión." });
    }
  };

  const handleDeletePlan = async (p: BillingPlanItem) => {
    if (!confirm(`¿Eliminar el plan "${p.name}"?`)) return;
    const res = await fetch(getApiUrl(`/api/plans?id=${p.id}`), {
      method: "DELETE",
      headers: { "x-admin-auth": "true" },
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "No se pudo eliminar." });
      return;
    }
    setFeedback({ type: "ok", text: "Plan eliminado." });
    await loadAll();
  };

  const handleSaveSigPrices = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch(getApiUrl("/api/system-config"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword: adminPassword || "1104759574.1998",
          ...sigPrices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Error al guardar precios." });
        return;
      }
      setFeedback({ type: "ok", text: "Precios de Firma Electrónica y cupo anual actualizados correctamente." });
      await onRefreshSystemConfig();
    } catch {
      setFeedback({ type: "err", text: "Error de conexión." });
    }
  };

  const handleSignatureAction = async (orderId: number, action: "approve-order" | "reject-order" | "deliver-signature") => {
    const confirmMsg =
      action === "approve-order"
        ? "¿Aprobar esta compra de Firma Electrónica? Se activará INMEDIATAMENTE 1 año de facturación al cliente."
        : action === "deliver-signature"
        ? "¿Marcar esta firma electrónica como ENTREGADA?"
        : "¿Rechazar esta solicitud de firma electrónica?";
    if (!confirm(confirmMsg)) return;

    setFeedback(null);
    const res = await fetch(getApiUrl("/api/signatures"), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-auth": "true" },
      body: JSON.stringify({ action, orderId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "Error al procesar solicitud." });
      return;
    }
    setFeedback({ type: "ok", text: data.message || "Solicitud actualizada correctamente." });
    await loadAll();
  };

  const pendingOrdersCount = orders.filter((o) => o.estadoPago === "PENDIENTE").length;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-5">
      {/* Sub-navegación */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab("plans")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "plans" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Package className="w-4 h-4" />
            Planes Comerciales ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("signature-prices")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "signature-prices" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <FileKey2 className="w-4 h-4" />
            Precios Firma Electrónica
          </button>
          <button
            type="button"
            onClick={() => setSubTab("signature-orders")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "signature-orders" ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Solicitudes de Firma
            {pendingOrdersCount > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                {pendingOrdersCount}
              </span>
            )}
          </button>
        </div>

        {subTab === "plans" && (
          <button
            type="button"
            onClick={openNewPlan}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear Nuevo Plan (500, Ilimitado, etc.)
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: PLANES DINÁMICOS */}
      {subTab === "plans" && (
        <div className="space-y-4">
          {showPlanForm && (
            <form onSubmit={handleSavePlan} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h4 className="font-black text-slate-900 text-sm">
                {editingPlanId ? "Editar Plan Comercial" : "Crear Nuevo Plan Comercial"}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre del Plan</label>
                  <input
                    type="text"
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="Ej. Plan 500 Facturas / Plan Ilimitado"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Modalidad</label>
                  <select
                    value={planForm.isUnlimited ? "UNLIMITED" : planForm.billingType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlanForm({
                        ...planForm,
                        billingType: val,
                        isUnlimited: val === "UNLIMITED",
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="PACKAGE">Paquete por Cantidad de Facturas</option>
                    <option value="UNLIMITED">Plan Ilimitado (por tiempo)</option>
                    <option value="PAY_PER_INVOICE">Pago por Factura Individual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Precio (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>

                {!planForm.isUnlimited && planForm.billingType === "PACKAGE" && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Cantidad de Facturas</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={planForm.invoiceLimit}
                      onChange={(e) => setPlanForm({ ...planForm, invoiceLimit: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Vigencia (días)</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.durationDays}
                    onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
                    placeholder="365"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Etiqueta / Badge (Opcional)</label>
                  <input
                    type="text"
                    value={planForm.badge}
                    onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                    placeholder="Ej. MÁS POPULAR, ILIMITADO"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Descripción corta</label>
                  <input
                    type="text"
                    value={planForm.description}
                    onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Beneficios (uno por línea)</label>
                  <textarea
                    rows={4}
                    value={planForm.features}
                    onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="md:col-span-3 flex flex-wrap gap-5 text-xs font-bold text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.allowMultiEstablishment}
                      onChange={(e) => setPlanForm({ ...planForm, allowMultiEstablishment: e.target.checked })}
                    />
                    Permitir múltiples establecimientos
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.highlighted}
                      onChange={(e) => setPlanForm({ ...planForm, highlighted: e.target.checked })}
                    />
                    Destacar como recomendado
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.active}
                      onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })}
                    />
                    Plan visible y activo
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPlanForm(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs cursor-pointer"
                >
                  Guardar Plan
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-black text-slate-900 text-sm">{p.name}</h4>
                      <span className="text-[10px] font-mono text-slate-400">{p.code}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        p.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.active ? "ACTIVO" : "OCULTO"}
                    </span>
                  </div>
                  <p className="text-2xl font-black text-blue-700 mt-2">
                    ${p.price.toFixed(2)}{" "}
                    <span className="text-xs font-semibold text-slate-500">
                      {p.billingType === "PAY_PER_INVOICE"
                        ? "/ factura"
                        : p.isUnlimited
                        ? `/ ilimitado (${p.durationDays}d)`
                        : `/ ${p.invoiceLimit} facturas`}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {p.allowMultiEstablishment ? "🏢 Multi-Establecimiento" : "🏪 1 Establecimiento"}
                  </p>
                </div>
                <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditPlan(p)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Editar
                  </button>
                  {p.code !== "PAY_PER_INVOICE" && (
                    <button
                      type="button"
                      onClick={() => handleDeletePlan(p)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: PRECIOS DE FIRMA ELECTRÓNICA + CUPO ANUAL CONFIGURABLE */}
      {subTab === "signature-prices" && (
        <form onSubmit={handleSaveSigPrices} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Persona Natural */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <h4 className="font-black text-slate-900 text-sm">👤 Firma Electrónica — Persona Natural</h4>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">1 Año ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceNatural1Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceNatural1Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">2 Años ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceNatural2Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceNatural2Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">3 Años ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceNatural3Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceNatural3Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Persona Jurídica */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <h4 className="font-black text-slate-900 text-sm">🏢 Firma Electrónica — Persona Jurídica</h4>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">1 Año ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceJuridica1Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceJuridica1Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">2 Años ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceJuridica2Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceJuridica2Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">3 Años ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sigPrices.signaturePriceJuridica3Y}
                    onChange={(e) => setSigPrices({ ...sigPrices, signaturePriceJuridica3Y: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Beneficio de Facturación Incluido */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-indigo-900 mb-1">Precio Base por Factura ($)</label>
              <input
                type="number"
                step="0.01"
                value={sigPrices.pricePerInvoice}
                onChange={(e) => setSigPrices({ ...sigPrices, pricePerInvoice: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-indigo-900 mb-1">Meses de Facturación Incluidos</label>
              <input
                type="number"
                min="1"
                value={sigPrices.signatureIncludedMonths}
                onChange={(e) => setSigPrices({ ...sigPrices, signatureIncludedMonths: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-sm font-bold"
              />
              <p className="text-[10px] text-indigo-700 mt-1">12 meses = 1 año activado al aprobar la compra.</p>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-indigo-900 mb-1">Cupo de Facturas Incluido (0 = Ilimitado)</label>
              <input
                type="number"
                min="0"
                value={sigPrices.signatureIncludedInvoices}
                onChange={(e) => setSigPrices({ ...sigPrices, signatureIncludedInvoices: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-sm font-bold"
              />
              <p className="text-[10px] text-indigo-700 mt-1">Ej. 200 o 500 facturas, o 0 para ilimitadas.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Guardar Precios y Cupos
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SOLICITUDES DE COMPRA DE FIRMA ELECTRÓNICA */}
      {subTab === "signature-orders" && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              No hay solicitudes de compra de firma electrónica registradas aún.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 bg-white"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-slate-900 text-sm">
                      {ord.razonSocial} ({ord.ruc})
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                      Firma {ord.tipoPersona} • {ord.vigenciaAnios} {ord.vigenciaAnios === 1 ? "Año" : "Años"}
                    </span>
                    <span className="text-sm font-black text-emerald-700">${ord.monto.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Solicitante: <strong>{ord.nombreSolicitante}</strong> (CI: {ord.cedulaSolicitante}) • {ord.celular} • {ord.email}
                  </p>
                  <p className="text-xs text-slate-500">
                    Banco: <strong>{ord.bancoDestino}</strong> • Ref: <strong className="font-mono">{ord.referenciaPago}</strong> •{" "}
                    {new Date(ord.fechaSolicitud).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ord.estadoPago === "PENDIENTE" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSignatureAction(ord.id, "approve-order")}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        Aprobar y Activar 1 Año
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSignatureAction(ord.id, "reject-order")}
                        className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold px-3 py-2 rounded-xl cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Rechazar
                      </button>
                    </>
                  ) : ord.estadoPago === "APROBADO" ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-xl">
                        <CheckCircle2 className="w-4 h-4" /> Facturación Activa
                      </span>
                      {ord.estadoFirma !== "ENTREGADA" && (
                        <button
                          type="button"
                          onClick={() => handleSignatureAction(ord.id, "deliver-signature")}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                        >
                          Marcar Firma Entregada
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="bg-red-100 text-red-700 text-xs font-bold px-3 py-1.5 rounded-xl">
                      Rechazada
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
