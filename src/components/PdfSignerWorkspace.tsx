"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FileText,
  Upload,
  PenTool,
  ChevronLeft,
  ChevronRight,
  Trash2,
  CheckCircle2,
  Download,
  Layers,
  ShieldCheck,
  AlertCircle,
  X,
  QrCode,
  FileKey2,
  Eye,
  EyeOff,
} from "lucide-react";

interface Placement {
  id: string;
  page: number; // 1-based
  xPct: number; // 0..1
  yPct: number; // 0..1
  size: "sm" | "md" | "lg";
}

interface Props {
  issuer: any;
  getApiUrl: (endpoint: string) => string;
}

export function PdfSignerWorkspace({ issuer, getApiUrl }: Props) {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfDocProxy, setPdfDocProxy] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);

  const [mode, setMode] = useState<"single" | "multiple">("single");
  const [stampSize, setStampSize] = useState<"sm" | "md" | "lg">("md");
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [hoverPos, setHoverPos] = useState<{ xPct: number; yPct: number } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const draggedRef = useRef<boolean>(false);

  const [reason, setReason] = useState("Firmado electrónicamente");
  const [location, setLocation] = useState("Ecuador");

  const hasAccountP12 = Boolean(issuer?.firmaElectronica);
  const [useAccountP12, setUseAccountP12] = useState<boolean>(hasAccountP12);
  const [customP12, setCustomP12] = useState<File | null>(null);
  const [customP12Password, setCustomP12Password] = useState("");
  const [showP12Password, setShowP12Password] = useState(false);

  const [signing, setSigning] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [lastDownloadUrl, setLastDownloadUrl] = useState<string | null>(null);
  const [lastDownloadName, setLastDownloadName] = useState<string>("documento_firmado.pdf");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setUseAccountP12(Boolean(issuer?.firmaElectronica));
  }, [issuer?.firmaElectronica]);

  // Cargar y parsear PDF con pdfjs-dist en el navegador
  const handleSelectPdf = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);
    setLastDownloadUrl(null);

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFeedback({ type: "err", text: "Solo se permiten archivos PDF (.pdf)." });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFeedback({ type: "err", text: "El PDF no debe superar los 15 MB." });
      return;
    }

    try {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const doc = await loadingTask.promise;

      setPdfFile(file);
      setPdfDocProxy(doc);
      setNumPages(doc.numPages);
      setCurrentPage(1);
      setPlacements([]);
    } catch (err: any) {
      console.error("Error cargando PDF:", err);
      setFeedback({
        type: "err",
        text: "No se pudo abrir el archivo PDF. Verifica que sea un PDF válido y sin contraseña.",
      });
    }
  };

  // Renderizar la hoja actual en el canvas
  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      if (!pdfDocProxy || !canvasRef.current) return;
      setRenderingPage(true);
      try {
        const page = await pdfDocProxy.getPage(currentPage);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({ canvasContext: ctx, viewport }).promise;
      } catch (e) {
        console.error("Error renderizando página PDF:", e);
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    };
    render();
    return () => {
      cancelled = true;
    };
  }, [pdfDocProxy, currentPage, scale]);

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    if (!overlayRef.current) return null;
    const rect = overlayRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      xPct: Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width)),
      yPct: Math.max(0.03, Math.min(0.97, (clientY - rect.top) / rect.height)),
    };
  };

  // Seguir al mouse para vista previa exacta (ghost) o arrastrar firma colocada
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    if (draggingId) {
      draggedRef.current = true;
      setPlacements((prev) =>
        prev.map((p) => (p.id === draggingId ? { ...p, xPct: coords.xPct, yPct: coords.yPct } : p))
      );
      setHoverPos(null);
      return;
    }

    setHoverPos(coords);
  };

  const handlePointerUp = () => {
    if (draggingId) {
      setDraggingId(null);
      setTimeout(() => {
        draggedRef.current = false;
      }, 60);
    }
  };

  // Colocar firma haciendo clic directo sobre la hoja (soporta desde el borde superior hasta el borde inferior)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggedRef.current) return;
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    const newStamp: Placement = {
      id: `sig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      page: currentPage,
      xPct: coords.xPct,
      yPct: coords.yPct,
      size: stampSize,
    };

    if (mode === "single") {
      setPlacements([newStamp]);
    } else {
      setPlacements((prev) => [...prev, newStamp]);
    }
    setFeedback(null);
  };

  const applyToAllPages = () => {
    if (numPages <= 0) return;
    setMode("multiple");
    const generated: Placement[] = [];
    for (let p = 1; p <= numPages; p++) {
      generated.push({
        id: `all-${p}-${Date.now()}`,
        page: p,
        xPct: 0.78,
        yPct: 0.9,
        size: stampSize,
      });
    }
    setPlacements(generated);
    setFeedback({ type: "ok", text: `Firma aplicada automáticamente en las ${numPages} hojas (parte inferior derecha).` });
  };

  const applyToLastPage = () => {
    if (numPages <= 0) return;
    setCurrentPage(numPages);
    const stamp: Placement = {
      id: `last-${Date.now()}`,
      page: numPages,
      xPct: 0.76,
      yPct: 0.88,
      size: stampSize,
    };
    setPlacements(mode === "single" ? [stamp] : [...placements.filter((p) => p.page !== numPages), stamp]);
  };

  const removePlacement = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPlacements((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSignDocument = async () => {
    if (!pdfFile) {
      setFeedback({ type: "err", text: "Primero sube un archivo PDF." });
      return;
    }
    if (placements.length === 0) {
      setFeedback({ type: "err", text: "Haz clic sobre la hoja del PDF para colocar al menos una firma." });
      return;
    }
    if (!useAccountP12 && (!customP12 || !customP12Password)) {
      setFeedback({ type: "err", text: "Sube tu archivo .p12 e ingresa su contraseña." });
      return;
    }

    setSigning(true);
    setFeedback(null);
    setLastDownloadUrl(null);

    try {
      const formData = new FormData();
      formData.append("file", pdfFile);
      formData.append("placements", JSON.stringify(placements));
      formData.append("reason", reason);
      formData.append("location", location);
      formData.append("useAccountP12", String(useAccountP12));
      if (!useAccountP12 && customP12) {
        formData.append("customP12", customP12);
        formData.append("customP12Password", customP12Password);
      }

      const res = await fetch(getApiUrl("/api/pdf-signer"), {
        method: "POST",
        headers: {
          "x-issuer-id": String(issuer?.id || ""),
        },
        body: formData,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setFeedback({ type: "err", text: errJson.error || "No se pudo firmar el documento PDF." });
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const outName = `${pdfFile.name.replace(/\.pdf$/i, "")}_firmado.pdf`;
      setLastDownloadUrl(url);
      setLastDownloadName(outName);

      // Descarga automática inmediata
      const a = document.createElement("a");
      a.href = url;
      a.download = outName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setFeedback({
        type: "ok",
        text: `Documento firmado exitosamente con ${placements.length} firma(s) válida(s) para Adobe Reader y FirmaEC.`,
      });
    } catch {
      setFeedback({ type: "err", text: "Error de conexión al firmar el PDF." });
    } finally {
      setSigning(false);
    }
  };

  const currentPageStamps = placements.filter((p) => p.page === currentPage);
  const signerDisplayName = issuer?.razonSocial || issuer?.nombreEmpresa || "Tu Firma Electrónica";

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Barra de pasos clara (UX guiada en 3 pasos) */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center shrink-0">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-950 tracking-tight">
              Firmador Electrónico de Documentos PDF
            </h2>
            <p className="text-xs text-zinc-500">
              Sube cualquier archivo PDF, elige firma única o múltiple en varias hojas y descarga tu documento firmado al instante.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className={`px-2.5 py-1 rounded-full border ${pdfFile ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-zinc-950 text-white border-zinc-950"}`}>
            1. Subir PDF
          </span>
          <span className="text-zinc-300">→</span>
          <span className={`px-2.5 py-1 rounded-full border ${placements.length > 0 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : pdfFile ? "bg-zinc-950 text-white border-zinc-950" : "bg-zinc-100 text-zinc-500 border-zinc-200"}`}>
            2. Colocar firma(s)
          </span>
          <span className="text-zinc-300">→</span>
          <span className={`px-2.5 py-1 rounded-full border ${lastDownloadUrl ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-zinc-100 text-zinc-500 border-zinc-200"}`}>
            3. Descargar
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3.5 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-3 ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          {lastDownloadUrl && (
            <a
              href={lastDownloadUrl}
              download={lastDownloadName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" /> Volver a descargar
            </a>
          )}
        </div>
      )}

      {/* PASO 1: ZONA DE CARGA SOLO PDF */}
      {!pdfFile ? (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleSelectPdf(e.dataTransfer.files?.[0] || null);
          }}
          className="block bg-white border-2 border-dashed border-zinc-300 hover:border-zinc-950 rounded-2xl p-14 text-center cursor-pointer transition"
        >
          <div className="w-14 h-14 rounded-2xl bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center mx-auto mb-4">
            <Upload className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-zinc-950">Arrastra tu archivo PDF aquí o haz clic para seleccionarlo</h3>
          <p className="text-xs text-zinc-500 mt-1.5">
            Únicamente archivos <strong>.PDF</strong> (hasta 15 MB) · Compatible con contratos, oficios, proformas y documentos legales.
          </p>
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => handleSelectPdf(e.target.files?.[0] || null)}
            className="hidden"
          />
        </label>
      ) : (
        /* PASO 2 y 3: VISOR INTERACTIVO + PANEL DE CONTROL */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLUMNA IZQUIERDA: VISOR DEL PDF */}
          <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
            {/* Barra de herramientas del visor */}
            <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-zinc-600 shrink-0" />
                <span className="text-xs font-semibold text-zinc-900 truncate max-w-[200px]">{pdfFile.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPdfFile(null);
                    setPdfDocProxy(null);
                    setPlacements([]);
                    setLastDownloadUrl(null);
                  }}
                  className="text-[11px] text-zinc-500 hover:text-red-600 underline cursor-pointer"
                >
                  Cambiar PDF
                </button>
              </div>

              {/* Zoom y Navegación de hojas */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded-lg px-1.5 py-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
                    className="px-1.5 py-0.5 hover:bg-zinc-100 rounded font-bold text-zinc-700 cursor-pointer"
                    title="Alejar para ver hoja completa"
                  >
                    −
                  </button>
                  <span className="px-1 font-mono text-zinc-600 tabular-nums">{Math.round(scale * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.15).toFixed(2))))}
                    className="px-1.5 py-0.5 hover:bg-zinc-100 rounded font-bold text-zinc-700 cursor-pointer"
                    title="Acercar"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-zinc-700 px-2 tabular-nums">
                    Hoja {currentPage} de {numPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= numPages}
                    onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                    className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Instrucción contextual ultra clara */}
            <div className="px-4 py-2 bg-zinc-950 text-white text-[11px] flex items-center justify-between">
              <span>
                Haz clic en cualquier punto de la hoja para colocar tu firma ({mode === "single" ? "Modo Firma Única" : "Modo Firma Múltiple"})
              </span>
              <span className="text-emerald-400 font-medium tabular-nums">
                {currentPageStamps.length} en esta hoja · {placements.length} total
              </span>
            </div>

            {/* Lienzo del PDF con overlay exacto 1:1 (vista previa siguiendo el mouse + arrastrar firmas) */}
            <div className="p-6 bg-zinc-100 overflow-auto max-h-[80vh]">
              <div
                ref={overlayRef}
                onClick={handleCanvasClick}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  setHoverPos(null);
                  setDraggingId(null);
                }}
                className={`relative w-fit h-fit mx-auto shadow-lg bg-white select-none ${
                  draggingId ? "cursor-grabbing" : "cursor-crosshair"
                }`}
              >
                <canvas ref={canvasRef} className="block" />

                {renderingPage && (
                  <div className="absolute inset-0 bg-white/60 flex items-center justify-center text-xs text-zinc-600">
                    Renderizando hoja {currentPage}...
                  </div>
                )}

                {/* VISTA PREVIA FANTASMA SIGUIENDO AL MOUSE */}
                {hoverPos && !draggingId && !renderingPage && (
                  <div
                    style={{
                      left: `${hoverPos.xPct * 100}%`,
                      top: `${hoverPos.yPct * 100}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                    className={`pointer-events-none absolute ${
                      stampSize === "sm" ? "w-40" : stampSize === "lg" ? "w-60" : "w-48"
                    } bg-emerald-50/85 border-2 border-dashed border-emerald-600 rounded-lg p-2 shadow-sm flex items-center gap-2 opacity-90`}
                  >
                    <div className="w-9 h-9 rounded bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                      <QrCode className="w-6 h-6 text-emerald-700" />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="text-[8px] text-emerald-700 font-medium">Clic para pegar firma aquí</p>
                      <p className="text-[10px] font-bold text-zinc-950 truncate">{signerDisplayName}</p>
                      <p className="text-[8px] text-emerald-700">Pág. {currentPage}</p>
                    </div>
                  </div>
                )}

                {/* Sellos visuales colocados en esta hoja (arrastrables para ajuste fino) */}
                {currentPageStamps.map((st, idx) => {
                  const widthClass = st.size === "sm" ? "w-40" : st.size === "lg" ? "w-60" : "w-48";
                  const isBeingDragged = draggingId === st.id;
                  return (
                    <div
                      key={st.id}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDraggingId(st.id);
                      }}
                      style={{
                        left: `${st.xPct * 100}%`,
                        top: `${st.yPct * 100}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                      className={`absolute ${widthClass} bg-white/95 border-2 rounded-lg p-2 shadow-md flex items-center gap-2 group ${
                        isBeingDragged
                          ? "border-emerald-600 ring-4 ring-emerald-500/20 cursor-grabbing z-20"
                          : "border-zinc-950 cursor-grab hover:border-emerald-700 z-10"
                      }`}
                      title="Arrastra para mover esta firma"
                    >
                      <div className="w-9 h-9 rounded bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
                        <QrCode className="w-6 h-6 text-zinc-900" />
                      </div>
                      <div className="min-w-0 flex-1 leading-tight">
                        <p className="text-[8px] text-zinc-500">Firmado electrónicamente por:</p>
                        <p className="text-[10px] font-bold text-zinc-950 truncate">{signerDisplayName}</p>
                        <p className="text-[8px] text-zinc-500 truncate">
                          Firma #{idx + 1} · Pág. {st.page} (arrastrar)
                        </p>
                      </div>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => removePlacement(st.id, e)}
                        className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer hover:bg-red-700"
                        title="Quitar esta firma"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: CONTROLES SIMPLES */}
          <aside className="lg:col-span-4 space-y-4">
            {/* 1. Modo Firma Única o Múltiple */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Tipo de firmado
                </h3>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("single");
                      if (placements.length > 1) setPlacements([placements[0]]);
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      mode === "single"
                        ? "bg-zinc-950 text-white border-zinc-950"
                        : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    Firma única
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("multiple")}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      mode === "multiple"
                        ? "bg-zinc-950 text-white border-zinc-950"
                        : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    Múltiple (varias hojas)
                  </button>
                </div>
              </div>

              {/* Atajos rápidos */}
              <div className="space-y-2 pt-3 border-t border-zinc-100">
                <p className="text-[11px] font-medium text-zinc-500">Atajos rápidos</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={applyToLastPage}
                    className="py-2 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-[11px] font-medium text-zinc-800 cursor-pointer"
                  >
                    Última hoja
                  </button>
                  <button
                    type="button"
                    onClick={applyToAllPages}
                    className="py-2 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-[11px] font-medium text-zinc-800 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Layers className="w-3 h-3" /> Todas ({numPages})
                  </button>
                </div>
                {placements.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPlacements([])}
                    className="w-full py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Limpiar todas las firmas ({placements.length})
                  </button>
                )}
              </div>

              {/* Tamaño del sello */}
              <div className="pt-3 border-t border-zinc-100">
                <p className="text-[11px] font-medium text-zinc-500 mb-2">Tamaño del sello visual</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "sm" as const, label: "Pequeño" },
                    { id: "md" as const, label: "Mediano" },
                    { id: "lg" as const, label: "Grande" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStampSize(s.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        stampSize === s.id
                          ? "bg-zinc-950 text-white border-zinc-950"
                          : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Detalles del sello y Certificado .p12 */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Motivo (Opcional)</label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ej. Aprobado / Firmado electrónicamente"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Ubicación (Opcional)</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ej. Loja, Ecuador"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>

              {/* Selección de .p12 */}
              <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                <p className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <FileKey2 className="w-3.5 h-3.5 text-emerald-600" /> Certificado digital (.p12)
                </p>
                <div className="space-y-1.5 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={useAccountP12}
                      disabled={!hasAccountP12}
                      onChange={() => setUseAccountP12(true)}
                    />
                    <span className={hasAccountP12 ? "text-zinc-800" : "text-zinc-400"}>
                      Usar firma .p12 guardada en mi cuenta {hasAccountP12 ? "(Activa)" : "(No cargada)"}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!useAccountP12}
                      onChange={() => setUseAccountP12(false)}
                    />
                    <span className="text-zinc-800">Usar otro archivo .p12 temporal</span>
                  </label>
                </div>

                {!useAccountP12 && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="file"
                      accept=".p12,.pfx"
                      onChange={(e) => setCustomP12(e.target.files?.[0] || null)}
                      className="w-full text-xs text-zinc-600"
                    />
                    <div className="relative">
                      <input
                        type={showP12Password ? "text" : "password"}
                        value={customP12Password}
                        onChange={(e) => setCustomP12Password(e.target.value)}
                        placeholder="Contraseña del archivo .p12"
                        className="w-full px-3 py-2 pr-9 rounded-lg border border-zinc-300 text-xs focus:outline-none focus:border-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => setShowP12Password((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        title={showP12Password ? "Ocultar contraseña" : "Mostrar contraseña"}
                      >
                        {showP12Password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Botón principal de firmado */}
              <button
                type="button"
                disabled={signing || placements.length === 0}
                onClick={handleSignDocument}
                className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-40 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>
                  {signing
                    ? "Firmando documento PDF..."
                    : `Firmar y descargar PDF (${placements.length} ${placements.length === 1 ? "firma" : "firmas"})`}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
