"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Minimize2,
  Maximize2,
  X,
  Lightbulb,
} from "lucide-react";
import type { GuidedTour, TourCheckKey } from "@/lib/guidedTours";

interface Props {
  tour: GuidedTour | null;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
  onComplete: (tourId: string) => void;
  onNavigateTab: (tab: string) => void;
  progressChecks: Record<TourCheckKey, boolean>;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTourOverlay({
  tour,
  stepIndex,
  onStepChange,
  onClose,
  onComplete,
  onNavigateTab,
  progressChecks,
}: Props) {
  const [minimized, setMinimized] = useState(false);
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);

  const step = tour?.steps[stepIndex] || null;
  const totalSteps = tour?.steps.length || 0;

  // Navegar automáticamente a la pestaña del paso actual
  useEffect(() => {
    if (!step) return;
    onNavigateTab(step.tab);
  }, [tour?.id, stepIndex]);

  // Calcular y seguir la posición del elemento resaltado (spotlight no bloqueante)
  useEffect(() => {
    if (!step?.targetSelector) {
      setHighlightRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(step.targetSelector!) as HTMLElement | null;
      if (!el) {
        setHighlightRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setHighlightRect(null);
        return;
      }
      setHighlightRect({
        top: rect.top - 4,
        left: rect.left - 4,
        width: rect.width + 8,
        height: rect.height + 8,
      });
    };

    const timer = setTimeout(() => {
      const el = document.querySelector(step.targetSelector!) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      measure();
    }, 240);

    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const interval = setInterval(measure, 600);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step?.id, step?.targetSelector, step?.tab]);

  if (!tour || !step) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const isStepDone = step.checkKey ? Boolean(progressChecks[step.checkKey]) : false;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <>
      {/* Anillo de resaltado NO BLOQUEANTE sobre el elemento real de la interfaz */}
      {highlightRect && !minimized && (
        <div
          className="fixed z-[85] pointer-events-none rounded-xl border-2 border-zinc-950 ring-4 ring-emerald-500/25 transition-all duration-300"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
          }}
        />
      )}

      {/* Tarjeta Guiada Flotante (esquina inferior derecha, no bloquea el resto de la interfaz) */}
      <div className="fixed bottom-5 right-5 z-[95] w-[calc(100vw-2.5rem)] max-w-md">
        {minimized ? (
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="ml-auto flex items-center gap-2.5 bg-zinc-950 hover:bg-zinc-800 text-white px-4 py-3 rounded-xl shadow-xl text-xs font-medium transition cursor-pointer"
          >
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>
              Tutorial: Paso {stepIndex + 1}/{totalSteps}
            </span>
            <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        ) : (
          <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden">
            {/* Barra superior de progreso */}
            <div className="h-1 bg-zinc-100 w-full">
              <div
                className="h-full bg-zinc-950 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Cabecera de la tarjeta */}
            <div className="px-5 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-2 bg-zinc-50/70">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-md bg-zinc-950 text-white flex items-center justify-center shrink-0">
                  <Compass className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-zinc-900 truncate">{tour.title}</p>
                  <p className="text-[10px] text-zinc-500 tabular-nums">
                    Paso {stepIndex + 1} de {totalSteps}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 cursor-pointer"
                  title="Minimizar tarjeta"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 cursor-pointer"
                  title="Cerrar tutorial"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Cuerpo del paso */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-950 leading-snug">{step.title}</h3>
                {isStepDone && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <CheckCircle2 className="w-3 h-3" /> Listo
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-600 leading-relaxed">{step.description}</p>

              <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-zinc-700">
                <Lightbulb className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{step.actionHint}</span>
              </div>
            </div>

            {/* Controles de navegación */}
            <div className="px-5 py-3.5 border-t border-zinc-100 bg-zinc-50/50 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => onStepChange(stepIndex - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Anterior
              </button>

              {isLast ? (
                <button
                  type="button"
                  onClick={() => onComplete(tour.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Finalizar recorrido
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStepChange(stepIndex + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
                >
                  Siguiente
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
