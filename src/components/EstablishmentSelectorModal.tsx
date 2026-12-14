"use client";

import React from "react";
import { Building2, MapPin, Check, ArrowRight, Store, FileText, X } from "lucide-react";

export interface EstablishmentItem {
  id: number;
  codigo: string;
  puntoEmision?: string;
  nombreComercial: string;
  razonSocial?: string | null;
  ruc?: string;
  direccion: string;
  direccionMatriz?: string | null;
  email?: string | null;
  telefono?: string | null;
  obligadoContabilidad?: boolean | null;
  regimen?: string | null;
  ambiente?: number | null;
  startSecuencial?: string;
  logo?: string | null;
  hasCustomLogo?: boolean;
  esPrincipal: boolean;
  activo: boolean;
  invoiceCount?: number;
  emissionPoints?: Array<{
    id: number;
    establecimiento: string;
    puntoEmision: string;
    nombre: string;
    secuencialInicio: string;
    siguienteSecuencial?: string;
    activo: boolean;
  }>;
}

interface Props {
  isOpen: boolean;
  establishments: EstablishmentItem[];
  activeEstablishmentId?: number | null;
  companyName?: string;
  onSelect: (est: EstablishmentItem) => void;
  onClose?: () => void;
  allowClose?: boolean;
}

export function EstablishmentSelectorModal({
  isOpen,
  establishments,
  activeEstablishmentId,
  companyName,
  onSelect,
  onClose,
  allowClose = false,
}: Props) {
  if (!isOpen) return null;

  const activeList = establishments.filter((e) => e.activo !== false);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-zinc-950/60 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 max-w-2xl w-full overflow-hidden">
        <div className="px-6 py-5 border-b border-zinc-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                {companyName || "Establecimientos SRI"}
              </p>
              <h2 className="text-lg font-semibold text-zinc-950 tracking-tight mt-0.5">
                Seleccionar establecimiento
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                Se cargará la configuración completa (dirección, logo, ambiente SRI, régimen y secuencial) de la sucursal elegida.
              </p>
            </div>
          </div>
          {allowClose && onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-2.5 bg-zinc-50/70">
          {activeList.map((est) => {
            const isSelected = activeEstablishmentId === est.id;
            const firstPoint = est.emissionPoints?.[0];
            return (
              <button
                key={est.id}
                type="button"
                onClick={() => onSelect(est)}
                className={`w-full text-left group rounded-xl p-4 border transition-all cursor-pointer bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isSelected
                    ? "border-zinc-900 ring-1 ring-zinc-900 shadow-xs"
                    : "border-zinc-200 hover:border-zinc-400 hover:shadow-xs"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {est.logo ? (
                    <div className="w-11 h-11 rounded-lg border border-zinc-200 bg-white overflow-hidden flex items-center justify-center shrink-0 p-1">
                      <img src={est.logo} alt={est.nombreComercial} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center font-mono text-xs font-semibold shrink-0 tabular-nums transition-colors ${
                        isSelected
                          ? "bg-zinc-950 text-white"
                          : "bg-zinc-100 text-zinc-700 group-hover:bg-zinc-900 group-hover:text-white"
                      }`}
                    >
                      {est.codigo}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-semibold text-zinc-500">{est.codigo}</span>
                      <h3 className="font-semibold text-zinc-950 text-sm truncate">{est.nombreComercial}</h3>
                      {est.esPrincipal && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                          Matriz
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${
                          est.ambiente === 2
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {est.ambiente === 2 ? "Producción" : "Pruebas"}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-950 text-white">
                          <Check className="w-3 h-3" /> Activo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{est.direccion}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-zinc-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Store className="w-3 h-3 text-zinc-400" />
                        {est.emissionPoints?.length || 1} punto(s)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3 h-3 text-zinc-400" />
                        {est.invoiceCount ?? 0} comprobantes
                      </span>
                      {firstPoint?.siguienteSecuencial && (
                        <span className="font-mono text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded">
                          Próx: {est.codigo}-{firstPoint.puntoEmision}-{firstPoint.siguienteSecuencial}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 group-hover:text-zinc-950 shrink-0 self-end sm:self-center">
                  <span>{isSelected ? "Continuar" : "Seleccionar"}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
