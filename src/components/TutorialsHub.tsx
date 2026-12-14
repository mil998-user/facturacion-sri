"use client";

import React from "react";
import {
  CheckCircle2,
  Circle,
  Compass,
  Play,
  Clock,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { GUIDED_TOURS, type GuidedTour, type TourCheckKey } from "@/lib/guidedTours";

interface Props {
  audience: "client" | "admin";
  completedTourIds: string[];
  progressChecks: Record<TourCheckKey, boolean>;
  onStartTour: (tour: GuidedTour, startStep?: number) => void;
}

const CHECKLIST_ITEMS: Array<{
  key: TourCheckKey;
  label: string;
  desc: string;
  tourId: string;
}> = [
  {
    key: "hasSignature",
    label: "Subir Firma Electrónica (.p12)",
    desc: "Sube tu certificado una sola vez para todos tus establecimientos.",
    tourId: "issuer_signature",
  },
  {
    key: "hasEstablishment",
    label: "Configurar Establecimiento / Sucursal",
    desc: "Verifica tu dirección tributaria, logo y ambiente SRI.",
    tourId: "establishments_boxes",
  },
  {
    key: "hasProducts",
    label: "Crear tu primer Producto o Servicio",
    desc: "Agrega código, precio e IVA para agilizar la emisión.",
    tourId: "products_clients",
  },
  {
    key: "hasClients",
    label: "Registrar tu primer Cliente",
    desc: "Guarda su RUC/Cédula y correo electrónico.",
    tourId: "products_clients",
  },
  {
    key: "hasInvoices",
    label: "Emitir tu primera Factura SRI",
    desc: "Autoriza tu primer comprobante desde POS o Nueva Factura.",
    tourId: "invoicing_pos",
  },
];

export function TutorialsHub({
  audience,
  completedTourIds,
  progressChecks,
  onStartTour,
}: Props) {
  const availableTours = GUIDED_TOURS.filter((t) => t.audience === audience);
  const fullTour = availableTours.find((t) => t.id === "onboarding_full") || availableTours[0];
  const moduleTours = availableTours.filter((t) => t.id !== "onboarding_full");

  const completedCount = CHECKLIST_ITEMS.filter((item) => progressChecks[item.key]).length;
  const pct = Math.round((completedCount / CHECKLIST_ITEMS.length) * 100);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      {/* Banner principal de Recorrido Completo */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <Compass className="w-3.5 h-3.5" />
            Tutorial interactivo paso a paso
          </div>
          <h2 className="text-2xl font-semibold text-zinc-950 tracking-tight">
            Aprende y configura tu sistema mientras lo recorres
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
            Cada tutorial abre la pantalla real, resalta exactamente dónde hacer clic y te permite configurar tus datos en vivo sin bloquear la interfaz.
          </p>
        </div>

        {fullTour && (
          <button
            type="button"
            onClick={() => onStartTour(fullTour, 0)}
            className="inline-flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-5 py-3 rounded-xl transition cursor-pointer shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Iniciar recorrido completo</span>
          </button>
        )}
      </div>

      {/* Checklist automático de Primeros Pasos (solo Cliente) */}
      {audience === "client" && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-950">Progreso de configuración de tu cuenta</h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Se actualiza automáticamente conforme completas cada paso real en el sistema.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                {completedCount} de {CHECKLIST_ITEMS.length} completados ({pct}%)
              </span>
              <div className="w-28 h-2 bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
            {CHECKLIST_ITEMS.map((item) => {
              const done = Boolean(progressChecks[item.key]);
              const linkedTour = availableTours.find((t) => t.id === item.tourId) || fullTour;
              return (
                <div
                  key={item.key}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-zinc-50/70 transition"
                >
                  <div className="flex items-start gap-3">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className={`text-xs font-semibold ${done ? "text-zinc-500 line-through" : "text-zinc-950"}`}>
                        {item.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</p>
                    </div>
                  </div>

                  {linkedTour && (
                    <button
                      type="button"
                      onClick={() => onStartTour(linkedTour, 0)}
                      className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition cursor-pointer inline-flex items-center gap-1 ${
                        done
                          ? "bg-white border-zinc-200 text-zinc-500 hover:text-zinc-900"
                          : "bg-zinc-950 border-zinc-950 text-white hover:bg-zinc-800"
                      }`}
                    >
                      <span>{done ? "Repasar" : "Guiarme"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Catálogo de Tutoriales por Módulo */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-950">Tutoriales por proceso interno</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Elige cualquier módulo para abrir su recorrido guiado interactivo.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleTours.map((tour) => {
            const isDone = completedTourIds.includes(tour.id);
            return (
              <div
                key={tour.id}
                className="bg-white border border-zinc-200 hover:border-zinc-400 rounded-2xl p-5 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 border border-zinc-200">
                      {tour.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {tour.duration} · {tour.steps.length} paso(s)
                    </span>
                  </div>

                  <h4 className="text-sm font-semibold text-zinc-950">{tour.title}</h4>
                  <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">{tour.subtitle}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between">
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Completado
                    </span>
                  ) : (
                    <span className="text-[11px] text-zinc-400">Pendiente</span>
                  )}

                  <button
                    type="button"
                    onClick={() => onStartTour(tour, 0)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 hover:text-emerald-700 transition cursor-pointer"
                  >
                    {isDone ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" /> Repetir
                      </>
                    ) : (
                      <>
                        Iniciar recorrido <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
