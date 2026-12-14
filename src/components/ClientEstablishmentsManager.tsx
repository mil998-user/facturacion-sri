"use client";

import React, { useState } from "react";
import { Building2, Plus, MapPin, Phone, Edit3, Trash2, Lock, CheckCircle2, Sparkles } from "lucide-react";
import type { EstablishmentItem } from "./EstablishmentSelectorModal";

interface Props {
  issuerId: number | string;
  establishments: EstablishmentItem[];
  activeEstablishmentId?: number | null;
  allowMultiEstablishment: boolean;
  onRefresh: () => Promise<void>;
  onSelectEstablishment: (est: EstablishmentItem) => void;
  onGoToPlans: () => void;
  getApiUrl: (endpoint: string) => string;
}

export function ClientEstablishmentsManager({
  issuerId,
  establishments,
  activeEstablishmentId,
  allowMultiEstablishment,
  onRefresh,
  onSelectEstablishment,
  onGoToPlans,
  getApiUrl,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = useState({
    codigo: "",
    nombreComercial: "",
    direccion: "",
    telefono: "",
    puntoEmision: "001",
    secuencialInicio: "000000001",
  });

  const openNew = () => {
    const maxCode = establishments.reduce((max, e) => Math.max(max, parseInt(e.codigo, 10) || 1), 0);
    const nextCode = String(maxCode + 1).padStart(3, "0");
    setEditingId(null);
    setForm({
      codigo: nextCode,
      nombreComercial: "",
      direccion: "",
      telefono: "",
      puntoEmision: "001",
      secuencialInicio: "000000001",
    });
    setMessage(null);
    setShowForm(true);
  };

  const openEdit = (est: EstablishmentItem) => {
    setEditingId(est.id);
    setForm({
      codigo: est.codigo,
      nombreComercial: est.nombreComercial,
      direccion: est.direccion,
      telefono: est.telefono || "",
      puntoEmision: est.emissionPoints?.[0]?.puntoEmision || "001",
      secuencialInicio: est.emissionPoints?.[0]?.secuencialInicio || "000000001",
    });
    setMessage(null);
    setShowForm(true);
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
      setMessage({ type: "ok", text: editingId ? "Establecimiento actualizado correctamente." : "Nuevo establecimiento creado y listo para facturar." });
      await onRefresh();
    } catch {
      setMessage({ type: "err", text: "Error de conexión al guardar el establecimiento." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (est: EstablishmentItem) => {
    if (!confirm(`¿Seguro que deseas eliminar/desactivar el establecimiento ${est.codigo} - ${est.nombreComercial}?`)) return;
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

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">Mis Establecimientos / Sucursales SRI</h3>
            <p className="text-xs text-slate-500">
              Configura cada establecimiento con su propia dirección tributaria, nombre comercial y puntos de emisión.
            </p>
          </div>
        </div>

        {allowMultiEstablishment ? (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Establecimiento
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToPlans}
            className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Desbloquear Multi-Establecimiento
          </button>
        )}
      </div>

      {!allowMultiEstablishment && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Tu plan actual solo incluye <strong>1 establecimiento</strong>. Adquiere el <strong>Plan Pro ($30 / 200 facturas)</strong> o tu <strong>Firma Electrónica</strong> para crear sucursales ilimitadas.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToPlans}
            className="text-amber-800 underline font-bold hover:text-amber-950 cursor-pointer"
          >
            Ver Planes
          </button>
        </div>
      )}

      {message && (
        <div
          className={`text-xs font-semibold px-4 py-3 rounded-xl border ${
            message.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
          <h4 className="font-bold text-slate-800 text-sm">
            {editingId ? `Editar Establecimiento ${form.codigo}` : "Registrar Nuevo Establecimiento"}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Código SRI (3 dígitos)</label>
              <input
                type="text"
                maxLength={3}
                disabled={Boolean(editingId)}
                required
                value={form.codigo}
                onChange={(e) => setForm({ ...form, codigo: e.target.value.replace(/\D/g, "") })}
                placeholder="002"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono disabled:bg-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre Comercial / Sucursal</label>
              <input
                type="text"
                required
                value={form.nombreComercial}
                onChange={(e) => setForm({ ...form, nombreComercial: e.target.value })}
                placeholder="Ej. Sucursal Norte / Local Centro"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Dirección del Establecimiento (SRI)</label>
              <input
                type="text"
                required
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                placeholder="Av. Principal y Calle Secundaria, Ciudad"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Teléfono (Opcional)</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="0999999999"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            {!editingId && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Punto de Emisión Inicial</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={form.puntoEmision}
                    onChange={(e) => setForm({ ...form, puntoEmision: e.target.value.replace(/\D/g, "") })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Secuencial Inicial</label>
                  <input
                    type="text"
                    maxLength={9}
                    value={form.secuencialInicio}
                    onChange={(e) => setForm({ ...form, secuencialInicio: e.target.value.replace(/\D/g, "") })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar Establecimiento"}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {establishments.map((est) => {
          const isCurrent = activeEstablishmentId === est.id;
          return (
            <div
              key={est.id}
              className={`rounded-2xl border p-4 transition ${
                isCurrent ? "border-blue-500 bg-blue-50/40 ring-2 ring-blue-100" : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-bold">
                    {est.codigo}
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      {est.nombreComercial}
                      {est.esPrincipal && (
                        <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                          Matriz
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {est.direccion}
                    </p>
                    {est.telefono && (
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 shrink-0" />
                        {est.telefono}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(est)}
                    className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                    title="Editar establecimiento"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {!est.esPrincipal && (
                    <button
                      type="button"
                      onClick={() => handleDelete(est)}
                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                      title="Eliminar establecimiento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                <span className="text-[11px] text-slate-500 font-medium">
                  {est.emissionPoints?.length || 1} caja(s) • {est.invoiceCount ?? 0} facturas
                </span>
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Activo ahora
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectEstablishment(est)}
                    className="text-xs font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Trabajar en esta sucursal →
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
