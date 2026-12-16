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
  FileKey2,
  Download,
  Eye,
  MessageCircle,
  X,
  Cloud,
  Settings,
  Database,
  Upload,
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
  const [subTab, setSubTab] = useState<"plans" | "signature-prices" | "signature-orders" | "settings">("plans");
  const [plans, setPlans] = useState<BillingPlanItem[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; src: string } | null>(null);

  // Ajustes de Cloudinary (Almacenamiento Multimedia)
  const [cloudForm, setCloudForm] = useState({
    cloudinaryCloudName: systemConfig?.cloudinaryCloudName || "",
    cloudinaryApiKey: systemConfig?.cloudinaryApiKey || "",
    cloudinaryApiSecret: "",
    cloudinaryFolder: systemConfig?.cloudinaryFolder || "lojafac-sri",
  });
  const [testingCloud, setTestingCloud] = useState(false);

  // Respaldo y Restauración SQL (Exportar / Importar)
  const [sqlFile, setSqlFile] = useState<File | null>(null);
  const [importingSql, setImportingSql] = useState(false);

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

  const [sigPrices, setSigPrices] = useState({
    pricePerInvoice: String(systemConfig?.pricePerInvoice ?? 0.1),
    signaturePriceNatural1Y: String(systemConfig?.signaturePriceNatural1Y ?? 25.0),
    signaturePriceNatural2Y: String(systemConfig?.signaturePriceNatural2Y ?? 40.0),
    signaturePriceNatural3Y: String(systemConfig?.signaturePriceNatural3Y ?? 55.0),
    signaturePriceNatural4Y: String(systemConfig?.signaturePriceNatural4Y ?? 70.0),
    signaturePriceNatural5Y: String(systemConfig?.signaturePriceNatural5Y ?? 85.0),
    signaturePriceJuridica1Y: String(systemConfig?.signaturePriceJuridica1Y ?? 35.0),
    signaturePriceJuridica2Y: String(systemConfig?.signaturePriceJuridica2Y ?? 55.0),
    signaturePriceJuridica3Y: String(systemConfig?.signaturePriceJuridica3Y ?? 75.0),
    signaturePriceJuridica4Y: String(systemConfig?.signaturePriceJuridica4Y ?? 95.0),
    signaturePriceJuridica5Y: String(systemConfig?.signaturePriceJuridica5Y ?? 115.0),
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
        pricePerInvoice: String(systemConfig.pricePerInvoice ?? 0.1),
        signaturePriceNatural1Y: String(systemConfig.signaturePriceNatural1Y ?? 25.0),
        signaturePriceNatural2Y: String(systemConfig.signaturePriceNatural2Y ?? 40.0),
        signaturePriceNatural3Y: String(systemConfig.signaturePriceNatural3Y ?? 55.0),
        signaturePriceNatural4Y: String(systemConfig.signaturePriceNatural4Y ?? 70.0),
        signaturePriceNatural5Y: String(systemConfig.signaturePriceNatural5Y ?? 85.0),
        signaturePriceJuridica1Y: String(systemConfig.signaturePriceJuridica1Y ?? 35.0),
        signaturePriceJuridica2Y: String(systemConfig.signaturePriceJuridica2Y ?? 55.0),
        signaturePriceJuridica3Y: String(systemConfig.signaturePriceJuridica3Y ?? 75.0),
        signaturePriceJuridica4Y: String(systemConfig.signaturePriceJuridica4Y ?? 95.0),
        signaturePriceJuridica5Y: String(systemConfig.signaturePriceJuridica5Y ?? 115.0),
        signatureIncludedMonths: String(systemConfig.signatureIncludedMonths ?? 12),
        signatureIncludedInvoices: String(systemConfig.signatureIncludedInvoices ?? 200),
      });
      setCloudForm((prev) => ({
        ...prev,
        cloudinaryCloudName: systemConfig.cloudinaryCloudName || "",
        cloudinaryApiKey: systemConfig.cloudinaryApiKey || "",
        cloudinaryFolder: systemConfig.cloudinaryFolder || "lojafac-sri",
      }));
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
      features:
        "500 facturas electrónicas incluidas\nMúltiples establecimientos ilimitados\nSoporte técnico prioritario\nActualizaciones constantes SRI",
      badge: "Recomendado",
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
      setFeedback({ type: "ok", text: editingPlanId ? "Plan actualizado." : "Plan creado y publicado." });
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
      setFeedback({ type: "ok", text: "Precios de firma electrónica y cupo anual actualizados." });
      await onRefreshSystemConfig();
    } catch {
      setFeedback({ type: "err", text: "Error de conexión." });
    }
  };

  const handleSignatureAction = async (
    orderId: number,
    action: "approve-order" | "reject-order" | "deliver-signature"
  ) => {
    const confirmMsg =
      action === "approve-order"
        ? "¿Aprobar compra de Firma Electrónica? Se activará inmediatamente 1 año de facturación al cliente."
        : action === "deliver-signature"
        ? "¿Marcar esta firma electrónica como entregada?"
        : "¿Rechazar esta solicitud?";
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
    setFeedback({ type: "ok", text: data.message || "Solicitud actualizada." });
    await loadAll();
  };

  const handleSaveCloudSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch(getApiUrl("/api/system-config"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword: adminPassword || "1104759574.1998",
          cloudinaryCloudName: cloudForm.cloudinaryCloudName,
          cloudinaryApiKey: cloudForm.cloudinaryApiKey,
          cloudinaryApiSecret: cloudForm.cloudinaryApiSecret || undefined,
          cloudinaryFolder: cloudForm.cloudinaryFolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "No se pudo guardar la configuración de Cloudinary." });
        return;
      }
      setCloudForm((prev) => ({ ...prev, cloudinaryApiSecret: "" }));
      setFeedback({ type: "ok", text: "Credenciales de Cloudinary guardadas correctamente." });
      await onRefreshSystemConfig();
    } catch {
      setFeedback({ type: "err", text: "Error de conexión al guardar ajustes." });
    }
  };

  const handleTestCloudinary = async () => {
    setTestingCloud(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiUrl("/api/upload"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          cloudinaryCloudName: cloudForm.cloudinaryCloudName || undefined,
          cloudinaryApiKey: cloudForm.cloudinaryApiKey || undefined,
          cloudinaryApiSecret: cloudForm.cloudinaryApiSecret || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Fallo la prueba de conexión con Cloudinary." });
        return;
      }
      setFeedback({ type: "ok", text: data.message || "Conexión con Cloudinary verificada." });
    } catch {
      setFeedback({ type: "err", text: "Error de red al probar Cloudinary." });
    } finally {
      setTestingCloud(false);
    }
  };

  const handleImportSql = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqlFile) {
      setFeedback({ type: "err", text: "Selecciona primero un archivo .sql (ej. DATOS_LOCAL_A_PRODUCCION.sql)." });
      return;
    }
    if (!confirm(`¿Importar el respaldo "${sqlFile.name}" en esta base de datos? Los registros existentes se conservarán.`)) {
      return;
    }

    setImportingSql(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", sqlFile);
      formData.append("adminPassword", adminPassword || "1104759574.1998");

      const res = await fetch(getApiUrl("/api/admin/import-db"), {
        method: "POST",
        headers: { "x-admin-auth": "true" },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Error al importar el respaldo SQL." });
        return;
      }

      setSqlFile(null);
      setFeedback({ type: "ok", text: data.message || "Respaldo SQL importado correctamente. Recarga para ver todas las empresas." });
      await loadAll();
      await onRefreshSystemConfig();
    } catch {
      setFeedback({ type: "err", text: "Error de conexión al importar el archivo SQL." });
    } finally {
      setImportingSql(false);
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.estadoPago === "PENDIENTE").length;

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-zinc-200 p-6 space-y-6">
      {/* Navegación interna estilo segmented control */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div className="inline-flex flex-wrap bg-zinc-100 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setSubTab("plans")}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "plans" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Planes comerciales ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("signature-prices")}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "signature-prices" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <FileKey2 className="w-3.5 h-3.5" />
            Precios de firma
          </button>
          <button
            type="button"
            onClick={() => setSubTab("signature-orders")}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "signature-orders" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Solicitudes de firma
            {pendingOrdersCount > 0 && (
              <span className="bg-zinc-950 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums">
                {pendingOrdersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("settings")}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
              subTab === "settings" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Ajustes y Respaldos
          </button>
        </div>

        {subTab === "plans" && (
          <button
            type="button"
            onClick={openNewPlan}
            className="inline-flex items-center gap-1.5 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-4 py-2.5 rounded-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear nuevo plan
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-medium border ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: PLANES */}
      {subTab === "plans" && (
        <div className="space-y-5">
          {showPlanForm && (
            <form onSubmit={handleSavePlan} className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-4">
              <h4 className="font-semibold text-zinc-950 text-sm">
                {editingPlanId ? "Editar plan comercial" : "Nuevo plan comercial"}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Nombre del plan</label>
                  <input
                    type="text"
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="Ej. Plan 500 Facturas"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Modalidad</label>
                  <select
                    value={planForm.isUnlimited ? "UNLIMITED" : planForm.billingType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlanForm({ ...planForm, billingType: val, isUnlimited: val === "UNLIMITED" });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
                  >
                    <option value="PACKAGE">Paquete por cantidad de facturas</option>
                    <option value="UNLIMITED">Plan ilimitado (por vigencia)</option>
                    <option value="PAY_PER_INVOICE">Pago por factura individual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Precio (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
                  />
                </div>

                {!planForm.isUnlimited && planForm.billingType === "PACKAGE" && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">Cantidad de facturas</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={planForm.invoiceLimit}
                      onChange={(e) => setPlanForm({ ...planForm, invoiceLimit: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Vigencia (días)</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.durationDays}
                    onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm tabular-nums focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Etiqueta (Opcional)</label>
                  <input
                    type="text"
                    value={planForm.badge}
                    onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                    placeholder="Ej. Más popular"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Descripción</label>
                  <input
                    type="text"
                    value={planForm.description}
                    onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Beneficios (uno por línea)</label>
                  <textarea
                    rows={4}
                    value={planForm.features}
                    onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div className="md:col-span-3 flex flex-wrap gap-5 text-xs font-medium text-zinc-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.allowMultiEstablishment}
                      onChange={(e) => setPlanForm({ ...planForm, allowMultiEstablishment: e.target.checked })}
                    />
                    Múltiples establecimientos
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.highlighted}
                      onChange={(e) => setPlanForm({ ...planForm, highlighted: e.target.checked })}
                    />
                    Plan destacado
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.active}
                      onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })}
                    />
                    Activo y visible
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPlanForm(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg cursor-pointer"
                >
                  Guardar plan
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div key={p.id} className="rounded-xl border border-zinc-200 p-4 flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-zinc-950 text-sm">{p.name}</h4>
                      <span className="text-[10px] font-mono text-zinc-400">{p.code}</span>
                    </div>
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                        p.active
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-zinc-100 text-zinc-500 border-zinc-200"
                      }`}
                    >
                      {p.active ? "Activo" : "Oculto"}
                    </span>
                  </div>
                  <p className="text-2xl font-semibold text-zinc-950 mt-3 tabular-nums">
                    ${p.price.toFixed(2)}{" "}
                    <span className="text-xs font-normal text-zinc-500">
                      {p.billingType === "PAY_PER_INVOICE"
                        ? "/ factura"
                        : p.isUnlimited
                        ? `/ ilimitado (${p.durationDays}d)`
                        : `/ ${p.invoiceLimit} facturas`}
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    {p.allowMultiEstablishment ? "Multi-establecimiento" : "1 establecimiento"}
                  </p>
                </div>
                <div className="flex justify-end gap-1.5 mt-4 pt-3 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => openEditPlan(p)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 px-2.5 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Editar
                  </button>
                  {p.code !== "PAY_PER_INVOICE" && (
                    <button
                      type="button"
                      onClick={() => handleDeletePlan(p)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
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

      {/* TAB 2: PRECIOS DE FIRMA ELECTRÓNICA */}
      {subTab === "signature-prices" && (
        <form onSubmit={handleSaveSigPrices} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3">
              <h4 className="font-semibold text-zinc-900 text-sm">Persona Natural (USD)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { label: "1 año", key: "signaturePriceNatural1Y" as const },
                  { label: "2 años", key: "signaturePriceNatural2Y" as const },
                  { label: "3 años", key: "signaturePriceNatural3Y" as const },
                  { label: "4 años", key: "signaturePriceNatural4Y" as const },
                  { label: "5 años", key: "signaturePriceNatural5Y" as const },
                ].map((item) => (
                  <div key={item.key}>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1">{item.label}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={sigPrices[item.key]}
                      onChange={(e) => setSigPrices({ ...sigPrices, [item.key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3">
              <h4 className="font-semibold text-zinc-900 text-sm">Persona Jurídica (USD)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { label: "1 año", key: "signaturePriceJuridica1Y" as const },
                  { label: "2 años", key: "signaturePriceJuridica2Y" as const },
                  { label: "3 años", key: "signaturePriceJuridica3Y" as const },
                  { label: "4 años", key: "signaturePriceJuridica4Y" as const },
                  { label: "5 años", key: "signaturePriceJuridica5Y" as const },
                ].map((item) => (
                  <div key={item.key}>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1">{item.label}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={sigPrices[item.key]}
                      onChange={(e) => setSigPrices({ ...sigPrices, [item.key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Precio base por factura (USD)</label>
              <input
                type="number"
                step="0.01"
                value={sigPrices.pricePerInvoice}
                onChange={(e) => setSigPrices({ ...sigPrices, pricePerInvoice: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Meses de facturación incluidos</label>
              <input
                type="number"
                min="1"
                value={sigPrices.signatureIncludedMonths}
                onChange={(e) => setSigPrices({ ...sigPrices, signatureIncludedMonths: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
              />
              <p className="text-[11px] text-zinc-500 mt-1">12 meses = 1 año activado al aprobar.</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Cupo de facturas incluido</label>
              <input
                type="number"
                min="0"
                value={sigPrices.signatureIncludedInvoices}
                onChange={(e) => setSigPrices({ ...sigPrices, signatureIncludedInvoices: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-medium tabular-nums focus:outline-none focus:border-zinc-900"
              />
              <p className="text-[11px] text-zinc-500 mt-1">Usa 0 si deseas otorgar facturas ilimitadas.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs px-5 py-2.5 rounded-lg transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Guardar configuración
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SOLICITUDES DE FIRMA */}
      {subTab === "signature-orders" && (
        <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-xl overflow-hidden">
          {orders.length === 0 ? (
            <div className="text-center py-12 text-xs text-zinc-500">
              No hay solicitudes de firma electrónica registradas.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 bg-white hover:bg-zinc-50/60 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-zinc-950 text-sm">
                      {ord.razonSocial}
                    </span>
                    <span className="font-mono text-xs text-zinc-500">{ord.ruc}</span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                      {ord.tipoPersona} · {ord.vigenciaAnios} {ord.vigenciaAnios === 1 ? "año" : "años"}
                    </span>
                    <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                      ${ord.monto.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600">
                    {ord.nombreSolicitante} (CI {ord.cedulaSolicitante}) · {ord.celular} · {ord.email}
                  </p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {ord.bancoDestino} · Ref. <strong className="font-mono text-zinc-800">{ord.referenciaPago}</strong> ·{" "}
                    {new Date(ord.fechaSolicitud).toLocaleString()}
                  </p>

                  {/* Documentos adjuntos: Cédula Frontal, Posterior, Comprobante y WhatsApp */}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {[
                      { label: "Cédula Frontal", src: ord.cedulaFrontalBase64, file: `cedula_frontal_${ord.ruc}.png` },
                      { label: "Cédula Posterior", src: ord.cedulaPosteriorBase64, file: `cedula_posterior_${ord.ruc}.png` },
                      { label: "Comprobante Pago", src: ord.comprobanteBase64, file: `comprobante_${ord.ruc}.png` },
                    ].map((doc) =>
                      doc.src ? (
                        <div
                          key={doc.label}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] font-medium text-zinc-800"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: `${doc.label} — ${ord.nombreSolicitante}`, src: doc.src })}
                            className="inline-flex items-center gap-1 hover:text-zinc-950 cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-zinc-500" />
                            <span>{doc.label}</span>
                          </button>
                          <a
                            href={doc.src}
                            download={doc.file}
                            className="text-zinc-400 hover:text-emerald-700 pl-1 border-l border-zinc-200"
                            title={`Descargar ${doc.label}`}
                          >
                            <Download className="w-3 h-3" />
                          </a>
                        </div>
                      ) : null
                    )}
                    {ord.celular && (
                      <a
                        href={`https://wa.me/${String(ord.celular).replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageCircle className="w-3 h-3" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ord.estadoPago === "PENDIENTE" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSignatureAction(ord.id, "approve-order")}
                        className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium px-3.5 py-2 rounded-lg transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Aprobar y activar 1 año
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSignatureAction(ord.id, "reject-order")}
                        className="inline-flex items-center gap-1 bg-white hover:bg-red-50 text-red-600 border border-zinc-200 text-xs font-medium px-3 py-2 rounded-lg transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Rechazar
                      </button>
                    </>
                  ) : ord.estadoPago === "APROBADO" ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium px-3 py-1.5 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Facturación activa
                      </span>
                      {ord.estadoFirma !== "ENTREGADA" && (
                        <button
                          type="button"
                          onClick={() => handleSignatureAction(ord.id, "deliver-signature")}
                          className="bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Marcar entregada
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="bg-red-50 text-red-700 border border-red-200 text-xs font-medium px-3 py-1.5 rounded-lg">
                      Rechazada
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: AJUSTES DE CLOUDINARY Y RESPALDOS SQL (EXPORTAR / IMPORTAR) */}
      {subTab === "settings" && (
        <div className="space-y-8">
          {/* Bloque 1: Exportar e Importar Base de Datos PostgreSQL (.sql) */}
          <div className="border border-zinc-200 rounded-2xl p-5 space-y-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-950 text-white flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-zinc-950">Base de Datos PostgreSQL · Exportar e Importar (.sql)</h4>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Descarga un respaldo completo de tus empresas, clientes, productos y facturas, o importa un archivo .sql sin tocar el VPS.
                  </p>
                </div>
              </div>
              <a
                href={getApiUrl("/api/admin/export-db")}
                download="backup_lojafac.sql"
                className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-4 py-2.5 rounded-lg transition"
              >
                <Download className="w-4 h-4" />
                Exportar Backup SQL
              </a>
            </div>

            <form onSubmit={handleImportSql} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <label className="flex-1 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-700 cursor-pointer transition">
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload className="w-4 h-4 text-zinc-500 shrink-0" />
                  {sqlFile ? sqlFile.name : "Seleccionar archivo .sql para importar (ej. DATOS_LOCAL_A_PRODUCCION.sql)"}
                </span>
                <input
                  type="file"
                  accept=".sql"
                  onChange={(e) => setSqlFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={!sqlFile || importingSql}
                className="inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium px-5 py-2.5 rounded-xl transition disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Database className="w-4 h-4" />
                {importingSql ? "Importando SQL..." : "Importar Backup SQL"}
              </button>
            </form>
            <p className="text-[11px] text-zinc-500">
              Modo seguro: utiliza <code className="font-mono">ON CONFLICT DO NOTHING</code> y bloquea sentencias destructivas (<code className="font-mono">DROP</code>/<code className="font-mono">TRUNCATE</code>) para proteger tus datos en producción.
            </p>
          </div>

          {/* Bloque 2: Cloudinary */}
          <form onSubmit={handleSaveCloudSettings} className="space-y-5 border border-zinc-200 rounded-2xl p-5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 border border-zinc-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-zinc-950 text-white flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-zinc-950">Cloudinary · Almacenamiento Multimedia en la Nube</h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Las fotos de cédulas, comprobantes de pago y logos de sucursales se suben a Cloudinary para no saturar tu servidor ni tu base de datos PostgreSQL.
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${
                systemConfig?.cloudinaryConfigured
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {systemConfig?.cloudinaryConfigured ? "Conectado y activo" : "Pendiente Cloud Name / API Key"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Cloud Name *</label>
              <input
                type="text"
                value={cloudForm.cloudinaryCloudName}
                onChange={(e) => setCloudForm({ ...cloudForm, cloudinaryCloudName: e.target.value })}
                placeholder="Ej. dxyz12345"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">API Key *</label>
              <input
                type="text"
                value={cloudForm.cloudinaryApiKey}
                onChange={(e) => setCloudForm({ ...cloudForm, cloudinaryApiKey: e.target.value })}
                placeholder="Ej. 123456789012345"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                API Secret {systemConfig?.cloudinaryHasSecret ? "(Ya guardado · escribe solo si deseas cambiarlo)" : "*"}
              </label>
              <input
                type="password"
                value={cloudForm.cloudinaryApiSecret}
                onChange={(e) => setCloudForm({ ...cloudForm, cloudinaryApiSecret: e.target.value })}
                placeholder={systemConfig?.cloudinaryHasSecret ? "•••••••••••••••••••••••••••" : "Pega tu API Secret de Cloudinary"}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Carpeta raíz en Cloudinary</label>
              <input
                type="text"
                value={cloudForm.cloudinaryFolder}
                onChange={(e) => setCloudForm({ ...cloudForm, cloudinaryFolder: e.target.value })}
                placeholder="lojafac-sri"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={handleTestCloudinary}
              disabled={testingCloud}
              className="px-4 py-2.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs font-medium transition disabled:opacity-50 cursor-pointer"
            >
              {testingCloud ? "Probando..." : "Probar conexión"}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs px-5 py-2.5 rounded-lg transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Guardar ajustes de Cloudinary
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Modal Visor de Documentos Adjuntos (Cédula / Comprobante) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/70 backdrop-blur-[2px] p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-zinc-950">{previewDoc.title}</h4>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.src}
                  download={`${previewDoc.title.replace(/\s+/g, "_")}.png`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-zinc-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img src={previewDoc.src} alt={previewDoc.title} className="max-h-[68vh] w-auto rounded-lg object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
