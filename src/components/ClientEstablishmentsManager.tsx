"use client";

import React, { useState } from "react";
import { Building2, Plus, MapPin, Phone, Edit3, Trash2, Lock, Check, ArrowUpRight } from "lucide-react";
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
      setMessage({
        type: "ok",
        text: editingId
          ? "Establecimiento actualizado correctamente."
          : "Establecimiento creado y listo para facturar.",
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

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-zinc-950 text-base tracking-tight">
              Establecimientos y Sucursales
            </h3>
            <p className="text-xs text-zinc-500">
              Administra cada establecimiento SRI con su propia dirección tributaria y puntos de emisión.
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

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-zinc-900 text-sm">
              {editingId ? `Editar establecimiento ${form.codigo}` : "Registrar establecimiento"}
            </h4>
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
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Nombre comercial / Sucursal</label>
              <input
                type="text"
                required
                value={form.nombreComercial}
                onChange={(e) => setForm({ ...form, nombreComercial: e.target.value })}
                placeholder="Ej. Sucursal Norte"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Dirección del establecimiento (SRI)</label>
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
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Teléfono</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="0999999999"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>
            {!editingId && (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Punto de emisión inicial</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={form.puntoEmision}
                    onChange={(e) => setForm({ ...form, puntoEmision: e.target.value.replace(/\D/g, "") })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Secuencial inicial</label>
                  <input
                    type="text"
                    maxLength={9}
                    value={form.secuencialInicio}
                    onChange={(e) => setForm({ ...form, secuencialInicio: e.target.value.replace(/\D/g, "") })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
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
              className="px-4 py-2 text-xs font-medium bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar establecimiento"}
            </button>
          </div>
        </form>
      )}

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
                  <span className="px-2 py-1 rounded-md bg-zinc-950 text-white font-mono text-xs font-semibold tabular-nums shrink-0">
                    {est.codigo}
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-zinc-950 text-sm flex items-center gap-2 flex-wrap">
                      <span className="truncate">{est.nombreComercial}</span>
                      {est.esPrincipal && (
                        <span className="text-[10px] bg-zinc-100 text-zinc-600 border border-zinc-200 px-1.5 py-0.5 rounded font-medium">
                          Matriz
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{est.direccion}</span>
                    </p>
                    {est.telefono && (
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <Phone className="w-3 h-3 shrink-0" />
                        {est.telefono}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(est)}
                    className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition cursor-pointer"
                    title="Editar"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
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
                  {est.emissionPoints?.length || 1} caja(s) · {est.invoiceCount ?? 0} facturas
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
