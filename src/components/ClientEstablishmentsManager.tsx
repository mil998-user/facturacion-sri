"use client";

import React, { useState } from "react";
import {
  Building2,
  Plus,
  MapPin,
  Phone,
  Edit3,
  Trash2,
  Lock,
  Check,
  ArrowUpRight,
  ShieldCheck,
  Upload,
  Mail,
} from "lucide-react";
import type { EstablishmentItem } from "./EstablishmentSelectorModal";

interface Props {
  issuerId: number | string;
  issuer?: any;
  establishments: EstablishmentItem[];
  activeEstablishmentId?: number | null;
  allowMultiEstablishment: boolean;
  onRefresh: () => Promise<void>;
  onSelectEstablishment: (est: EstablishmentItem) => void;
  onGoToPlans: () => void;
  onGoToSignatureSettings?: () => void;
  getApiUrl: (endpoint: string) => string;
}

const REGIMENES_SRI = [
  "REGIMEN GENERAL",
  "CONTRIBUYENTE RÉGIMEN RIMPE",
  "CONTRIBUYENTE NEGOCIO POPULAR - RÉGIMEN RIMPE",
  "AGENTE DE RETENCIÓN",
];

export function ClientEstablishmentsManager({
  issuerId,
  issuer,
  establishments,
  activeEstablishmentId,
  allowMultiEstablishment,
  onRefresh,
  onSelectEstablishment,
  onGoToPlans,
  onGoToSignatureSettings,
  getApiUrl,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = useState({
    codigo: "",
    puntoEmision: "001",
    nombreComercial: "",
    razonSocial: "",
    direccion: "",
    direccionMatriz: "",
    email: "",
    telefono: "",
    obligadoContabilidad: false,
    regimen: "REGIMEN GENERAL",
    ambiente: 1,
    startSecuencial: "000000001",
    logo: "",
  });

  const openNew = () => {
    const maxCode = establishments.reduce((max, e) => Math.max(max, parseInt(e.codigo, 10) || 1), 0);
    const nextCode = String(maxCode + 1).padStart(3, "0");
    setEditingId(null);
    setForm({
      codigo: nextCode,
      puntoEmision: "001",
      nombreComercial: "",
      razonSocial: issuer?.razonSocial || "",
      direccion: "",
      direccionMatriz: issuer?.direccion || "",
      email: issuer?.email || "",
      telefono: issuer?.celular || "",
      obligadoContabilidad: Boolean(issuer?.obligadoContabilidad),
      regimen: issuer?.regimen || "REGIMEN GENERAL",
      ambiente: issuer?.ambiente ?? 1,
      startSecuencial: "000000001",
      logo: "",
    });
    setMessage(null);
    setShowForm(true);
  };

  const openEdit = (est: EstablishmentItem) => {
    setEditingId(est.id);
    setForm({
      codigo: est.codigo,
      puntoEmision: est.puntoEmision || est.emissionPoints?.[0]?.puntoEmision || "001",
      nombreComercial: est.nombreComercial,
      razonSocial: est.razonSocial || issuer?.razonSocial || "",
      direccion: est.direccion,
      direccionMatriz: est.direccionMatriz || issuer?.direccion || "",
      email: est.email || issuer?.email || "",
      telefono: est.telefono || "",
      obligadoContabilidad: Boolean(est.obligadoContabilidad ?? issuer?.obligadoContabilidad),
      regimen: est.regimen || issuer?.regimen || "REGIMEN GENERAL",
      ambiente: est.ambiente ?? issuer?.ambiente ?? 1,
      startSecuencial: est.startSecuencial || est.emissionPoints?.[0]?.secuencialInicio || "000000001",
      logo: est.logo || "",
    });
    setMessage(null);
    setShowForm(true);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: "err", text: "El logo no debe superar los 2 MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, logo: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(getApiUrl("/api/establishments"), {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          "x-issuer-id": String(issuerId),
        },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "No se pudo guardar el establecimiento." });
        return;
      }
      setShowForm(false);
      setMessage({
        type: "ok",
        text: editingId
          ? "Configuración completa del establecimiento actualizada."
          : "Establecimiento creado con su configuración completa y listo para facturar.",
      });
      await onRefresh();
    } catch {
      setMessage({ type: "err", text: "Error de conexión al guardar el establecimiento." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (est: EstablishmentItem) => {
    if (!confirm(`¿Eliminar o desactivar el establecimiento ${est.codigo} - ${est.nombreComercial}?`)) return;
    try {
      const res = await fetch(getApiUrl(`/api/establishments?id=${est.id}`), {
        method: "DELETE",
        headers: { "x-issuer-id": String(issuerId) },
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Error al eliminar." });
        return;
      }
      setMessage({ type: "ok", text: data.message || "Establecimiento eliminado." });
      await onRefresh();
    } catch {
      setMessage({ type: "err", text: "Error de conexión." });
    }
  };

  const hasSignature = Boolean(issuer?.firmaElectronica);

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-zinc-950 text-base tracking-tight">
              Establecimientos y Configuración Tributaria por Sucursal
            </h3>
            <p className="text-xs text-zinc-500">
              Cada establecimiento tiene su propia configuración completa de emisor (logo, régimen, ambiente, dirección y secuencial).
            </p>
          </div>
        </div>

        {allowMultiEstablishment ? (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-4 py-2.5 rounded-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo establecimiento
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToPlans}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 text-xs font-medium px-4 py-2 rounded-lg transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-zinc-500" />
            Habilitar múltiples establecimientos
            <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        )}
      </div>

      {/* Banner de RUC único y Firma Electrónica compartida */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-zinc-700">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            RUC Único: <strong className="font-mono tabular-nums">{issuer?.ruc || "---"}</strong>
          </span>
          <span className="text-zinc-500">
            Firma Electrónica (.p12) compartida para todos los establecimientos:{" "}
            <strong className={hasSignature ? "text-emerald-700" : "text-amber-700"}>
              {hasSignature ? "Cargada y activa" : "Pendiente de subir"}
            </strong>
          </span>
        </div>
        {onGoToSignatureSettings && (
          <button
            type="button"
            onClick={onGoToSignatureSettings}
            className="text-xs font-medium text-zinc-900 underline underline-offset-4 hover:text-emerald-700 cursor-pointer"
          >
            {hasSignature ? "Actualizar firma .p12" : "Subir firma .p12"}
          </button>
        )}
      </div>

      {!allowMultiEstablishment && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-xs text-zinc-700">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-zinc-500 shrink-0" />
            <span>
              Tu plan actual incluye <strong>1 establecimiento</strong>. Actualiza al{" "}
              <strong>Plan Pro ($30 / 200 facturas)</strong> o adquiere tu{" "}
              <strong>Firma Electrónica</strong> para registrar sucursales ilimitadas.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToPlans}
            className="text-zinc-950 font-semibold underline underline-offset-4 hover:text-emerald-700 cursor-pointer"
          >
            Ver planes
          </button>
        </div>
      )}

      {message && (
        <div
          className={`text-xs font-medium px-4 py-3 rounded-xl border ${
            message.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* FORMULARIO COMPLETO DE CONFIGURACIÓN DE EMISOR POR ESTABLECIMIENTO */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
            <div>
              <h4 className="font-semibold text-zinc-950 text-sm">
                {editingId ? `Configuración completa — Establecimiento ${form.codigo}` : "Registrar nuevo establecimiento"}
              </h4>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Comparte el RUC <span className="font-mono font-medium text-zinc-800">{issuer?.ruc}</span> y la firma electrónica principal (.p12).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Código SRI (3 dígitos)</label>
              <input
                type="text"
                maxLength={3}
                disabled={Boolean(editingId)}
                required
                value={form.codigo}
                onChange={(e) => setForm({ ...form, codigo: e.target.value.replace(/\D/g, "") })}
                placeholder="002"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900 disabled:bg-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Punto de emisión por defecto</label>
              <input
                type="text"
                maxLength={3}
                required
                value={form.puntoEmision}
                onChange={(e) => setForm({ ...form, puntoEmision: e.target.value.replace(/\D/g, "") })}
                placeholder="001"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Secuencial inicial</label>
              <input
                type="text"
                maxLength={9}
                required
                value={form.startSecuencial}
                onChange={(e) => setForm({ ...form, startSecuencial: e.target.value.replace(/\D/g, "") })}
                placeholder="000000001"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Nombre comercial / Marca de la sucursal</label>
              <input
                type="text"
                required
                value={form.nombreComercial}
                onChange={(e) => setForm({ ...form, nombreComercial: e.target.value })}
                placeholder="Ej. Sucursal Norte / Cafetería Centro"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Razón social (SRI)</label>
              <input
                type="text"
                required
                value={form.razonSocial}
                onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Dirección del establecimiento (XML / RIDE)</label>
              <input
                type="text"
                required
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                placeholder="Av. Principal y Calle Secundaria, Ciudad"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Dirección matriz</label>
              <input
                type="text"
                value={form.direccionMatriz}
                onChange={(e) => setForm({ ...form, direccionMatriz: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Correo de notificaciones</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Teléfono / WhatsApp</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm tabular-nums focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Ambiente SRI</label>
              <select
                value={form.ambiente}
                onChange={(e) => setForm({ ...form, ambiente: parseInt(e.target.value, 10) })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              >
                <option value={1}>1 - Pruebas (Certificación)</option>
                <option value={2}>2 - Producción (Facturas reales)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Régimen tributario</label>
              <select
                value={form.regimen}
                onChange={(e) => setForm({ ...form, regimen: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              >
                {REGIMENES_SRI.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.obligadoContabilidad}
                  onChange={(e) => setForm({ ...form, obligadoContabilidad: e.target.checked })}
                />
                Obligado a llevar contabilidad
              </label>
            </div>

            {/* Logo propio para el RIDE PDF de este establecimiento */}
            <div className="md:col-span-3 pt-2 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-xl border border-zinc-200 bg-white flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                  {form.logo ? (
                    <img src={form.logo} alt="Logo sucursal" className="w-full h-full object-contain" />
                  ) : (
                    <Building2 className="w-5 h-5 text-zinc-300" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-900">Logo propio para RIDE PDF</p>
                  <p className="text-[11px] text-zinc-500">
                    Opcional. Si no subes uno, usará el logo del emisor principal.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-zinc-300 hover:bg-zinc-100 text-xs font-medium text-zinc-800 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir logo</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {form.logo && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logo: "" }))}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 rounded-lg transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-medium bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar configuración"}
            </button>
          </div>
        </form>
      )}

      {/* Tarjetas de Establecimientos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {establishments.map((est) => {
          const isCurrent = activeEstablishmentId === est.id;
          return (
            <div
              key={est.id}
              className={`rounded-xl border p-4 transition ${
                isCurrent ? "border-zinc-900 bg-zinc-50/70" : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  {est.logo ? (
                    <div className="w-10 h-10 rounded-lg border border-zinc-200 bg-white overflow-hidden flex items-center justify-center p-1 shrink-0">
                      <img src={est.logo} alt={est.nombreComercial} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <span className="px-2 py-1 rounded-md bg-zinc-950 text-white font-mono text-xs font-semibold tabular-nums shrink-0">
                      {est.codigo}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h4 className="font-semibold text-zinc-950 text-sm flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs text-zinc-500">{est.codigo}</span>
                      <span className="truncate">{est.nombreComercial}</span>
                      {est.esPrincipal && (
                        <span className="text-[10px] bg-zinc-100 text-zinc-600 border border-zinc-200 px-1.5 py-0.5 rounded font-medium">
                          Matriz
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium border ${
                          est.ambiente === 2
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {est.ambiente === 2 ? "Producción" : "Pruebas"}
                      </span>
                    </h4>
                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{est.direccion}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-zinc-400">
                      {est.email && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="w-3 h-3 shrink-0" />
                          {est.email}
                        </span>
                      )}
                      {est.telefono && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="w-3 h-3 shrink-0" />
                          {est.telefono}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(est)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 rounded-md transition cursor-pointer"
                    title="Configurar establecimiento"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Configurar
                  </button>
                  {!est.esPrincipal && (
                    <button
                      type="button"
                      onClick={() => handleDelete(est)}
                      className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-md transition cursor-pointer"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-zinc-100">
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {est.regimen || "REGIMEN GENERAL"} · {est.emissionPoints?.length || 1} caja(s) · {est.invoiceCount ?? 0} facturas
                </span>
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <Check className="w-3 h-3" />
                    En uso
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectEstablishment(est)}
                    className="text-xs font-medium text-zinc-900 hover:text-emerald-700 transition cursor-pointer"
                  >
                    Usar sucursal →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
