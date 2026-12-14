"use client";

import React from "react";
import { Building2, MapPin, CheckCircle2, ArrowRight, Store, FileText } from "lucide-react";

export interface EstablishmentItem {
  id: number;
  codigo: string;
  nombreComercial: string;
  direccion: string;
  telefono?: string | null;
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
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 px-6 py-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-blue-300" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-blue-300 font-bold">
                  {companyName || "Multi-Establecimiento SRI"}
                </p>
                <h2 className="text-xl font-black tracking-tight">
                  Selecciona tu Establecimiento de Trabajo
                </h2>
              </div>
            </div>
            {allowClose && onClose && (
              <button
                onClick={onClose}
                className="text-slate-300 hover:text-white text-xs font-bold px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                Cerrar
              </button>
            )}
          </div>
          <p className="text-xs text-slate-300 mt-2">
            Todo el sistema (dirección tributaria, puntos de emisión y secuenciales SRI) quedará listo y configurado para la sucursal que elijas.
          </p>
        </div>

        {/* Grid de Establecimientos */}
        <div className="p-6 max-h-[65vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/70">
          {activeList.map((est) => {
            const isSelected = activeEstablishmentId === est.id;
            const firstPoint = est.emissionPoints?.[0];
            return (
              <button
                key={est.id}
                type="button"
                onClick={() => onSelect(est)}
                className={`text-left group relative rounded-2xl p-5 border-2 transition-all cursor-pointer bg-white hover:shadow-lg ${
                  isSelected
                    ? "border-blue-600 ring-4 ring-blue-100 shadow-md"
                    : "border-slate-200 hover:border-blue-400"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${
                        isSelected
                          ? "bg-blue-600 text-white"
                          : "bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors"
                      }`}
                    >
                      {est.codigo}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-sm leading-tight">
                        {est.nombreComercial}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {est.esPrincipal && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                            Matriz
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-500">
                          Establecimiento {est.codigo}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />}
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 mb-4">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{est.direccion}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Store className="w-3.5 h-3.5 text-emerald-500" />
                      {est.emissionPoints?.length || 1} punto(s) de emisión
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-blue-500" />
                      {est.invoiceCount ?? 0} facturas
                    </span>
                  </div>
                  {firstPoint?.siguienteSecuencial && (
                    <div className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                      Próx. factura: <strong>{est.codigo}-{firstPoint.puntoEmision}-{firstPoint.siguienteSecuencial}</strong>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-bold text-blue-600 group-hover:text-blue-700">
                  <span>{isSelected ? "Continuar en esta sucursal" : "Seleccionar y trabajar aquí"}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
