"use client";

import React, { useState, useRef } from "react";
import {
  X,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ClipboardList,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Users,
} from "lucide-react";

interface ExtractedRecord {
  claveAcceso: string;
  fecha?: string;
  persona?: string;
  identificacion?: string;
  neto?: number;
  impuesto?: number;
  total?: number;
  estadoFiscal?: string;
}

interface XmlFileItem {
  fileName: string;
  content: string;
}

interface BundleClientItem {
  identificacion: string;
  nombres: string;
  mail?: string;
  celular?: string;
  direccion?: string;
  tipoIdentificacion?: string;
}

interface ImportResultItem {
  claveAcceso: string;
  secuencial: string;
  status: "imported" | "updated" | "imported_pdf" | "exists" | "not_authorized" | "wrong_ruc" | "not_invoice" | "error";
  clientName?: string;
  total?: number;
  fechaEmision?: string;
  message?: string;
}

interface ImportSriInvoicesModalProps {
  isOpen: boolean;
  onClose: () => void;
  issuer: {
    id: number;
    ruc: string;
    razonSocial: string;
  };
  getApiUrl: (path: string) => string;
  onImported: () => void;
}

function extractKeysFromText(rawText: string, issuerRuc?: string): { matching: string[]; otherRuc: string[] } {
  const collapsed = rawText.replace(/(\d)[\s\r\n]+(?=\d)/g, "$1");
  const pattern = /(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])20\d{2}01\d{13}[12]\d{25}/g;
  const matches = collapsed.match(pattern) || [];

  const matching: string[] = [];
  const otherRuc: string[] = [];
  const seen = new Set<string>();

  for (const key of matches) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (!issuerRuc || key.slice(10, 23) === issuerRuc) {
      matching.push(key);
    } else {
      otherRuc.push(key);
    }
  }

  return { matching, otherRuc };
}

async function extractRecordsFromPdf(
  file: File,
  issuerRuc: string
): Promise<{ records: ExtractedRecord[]; otherRuc: string[]; pages: number }> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const recordMap = new Map<string, ExtractedRecord>();
  const otherRucSet = new Set<string>();

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rawItems = content.items as Array<{ str?: string; transform?: number[] }>;
    const items = rawItems
      .filter((it) => it.str && it.str.trim() && it.transform)
      .map((it) => ({
        str: (it.str || "").trim(),
        x: it.transform![4],
        y: it.transform![5],
      }));

    const anchors = items
      .filter((it) => it.x < 55 && /^\d{3}-\d{3}-/.test(it.str))
      .sort((a, b) => b.y - a.y);

    const totalesAnchor = items.find((it) => it.x < 70 && /^totales$/i.test(it.str));

    for (let i = 0; i < anchors.length; i++) {
      const yTop = anchors[i].y + 4;
      let yBottom = i + 1 < anchors.length ? anchors[i + 1].y + 4 : 0;
      if (totalesAnchor && totalesAnchor.y < anchors[i].y && totalesAnchor.y + 4 > yBottom) {
        yBottom = totalesAnchor.y + 4;
      }
      yBottom = Math.max(yBottom, anchors[i].y - 36);

      const rowItems = items.filter((it) => it.y <= yTop && it.y > yBottom);
      const getCol = (xMin: number, xMax: number, joiner = "") =>
        rowItems
          .filter((it) => it.x >= xMin && it.x < xMax)
          .sort((a, b) => b.y - a.y || a.x - b.x)
          .map((it) => it.str)
          .join(joiner)
          .trim();

      const claveDigits = getCol(500, 800, "").replace(/\D/g, "");
      const claveMatch = claveDigits.match(/(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])20\d{2}01\d{13}[12]\d{25}/);
      if (!claveMatch) continue;

      const claveAcceso = claveMatch[0];
      if (claveAcceso.slice(10, 23) !== issuerRuc) {
        otherRucSet.add(claveAcceso);
        continue;
      }

      const fechaRaw = getCol(58, 98, " ");
      const persona = getCol(98, 158, " ");
      const identificacion = getCol(158, 196, "").replace(/\s+/g, "");
      const neto = parseFloat(getCol(196, 224, "").replace(",", ".")) || 0;
      const impuesto = parseFloat(getCol(224, 250, "").replace(",", ".")) || 0;
      const total = parseFloat(getCol(250, 280, "").replace(",", ".")) || 0;
      const estadoFiscal = getCol(335, 378, "").replace(/\s+/g, "").toUpperCase();

      recordMap.set(claveAcceso, {
        claveAcceso,
        fecha: fechaRaw.match(/\d{2}\/\d{2}\/\d{4}/)?.[0] || undefined,
        persona: persona || undefined,
        identificacion: identificacion || undefined,
        neto,
        impuesto,
        total,
        estadoFiscal: estadoFiscal || undefined,
      });
    }

    const fullPageText = rawItems.map((it) => it.str || "").join(" ");
    const pass1 = extractKeysFromText(fullPageText, issuerRuc);
    pass1.matching.forEach((k) => {
      if (!recordMap.has(k)) recordMap.set(k, { claveAcceso: k });
    });
    pass1.otherRuc.forEach((k) => otherRucSet.add(k));

    const columns: Array<{ x: number; items: Array<{ y: number; str: string }> }> = [];
    for (const it of items) {
      let col = columns.find((c) => Math.abs(c.x - it.x) <= 22);
      if (!col) {
        col = { x: it.x, items: [] };
        columns.push(col);
      }
      col.items.push({ y: it.y, str: it.str });
    }
    for (const col of columns) {
      col.items.sort((a, b) => b.y - a.y);
      const pass2 = extractKeysFromText(col.items.map((i) => i.str).join("\n"), issuerRuc);
      pass2.matching.forEach((k) => {
        if (!recordMap.has(k)) recordMap.set(k, { claveAcceso: k });
      });
      pass2.otherRuc.forEach((k) => otherRucSet.add(k));
    }
  }

  return {
    records: Array.from(recordMap.values()),
    otherRuc: Array.from(otherRucSet),
    pages: pdf.numPages,
  };
}

export default function ImportSriInvoicesModal({
  isOpen,
  onClose,
  issuer,
  getApiUrl,
  onImported,
}: ImportSriInvoicesModalProps) {
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [detectedRecords, setDetectedRecords] = useState<ExtractedRecord[]>([]);
  const [xmlFiles, setXmlFiles] = useState<XmlFileItem[]>([]);
  const [bundleClients, setBundleClients] = useState<BundleClientItem[]>([]);
  const [updateExisting, setUpdateExisting] = useState(true);
  const [otherRucCount, setOtherRucCount] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isImporting, setIsImporting] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState("");
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [clientsSummary, setClientsSummary] = useState<{ created: number; updated: number } | null>(null);
  const [results, setResults] = useState<ImportResultItem[]>([]);
  const [importDone, setImportDone] = useState(false);
  const cancelRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const resetState = () => {
    cancelRef.current = false;
    setRawText("");
    setFileName(null);
    setDetectedRecords([]);
    setXmlFiles([]);
    setBundleClients([]);
    setOtherRucCount(0);
    setParseError(null);
    setIsImporting(false);
    setPhaseLabel("");
    setProgress({ current: 0, total: 0 });
    setClientsSummary(null);
    setResults([]);
    setImportDone(false);
  };

  const handleClose = () => {
    if (isImporting) cancelRef.current = true;
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setParseError(null);
    setImportDone(false);
    setResults([]);
    setDetectedRecords([]);
    setXmlFiles([]);
    setBundleClients([]);
    setClientsSummary(null);
    setOtherRucCount(0);
    setParsingFile(true);

    try {
      const jsonFile = files.find((f) => f.name.toLowerCase().endsWith(".json"));
      const xmlList = files.filter((f) => f.name.toLowerCase().endsWith(".xml"));

      if (jsonFile) {
        setFileName(jsonFile.name);
        const parsed = JSON.parse(await jsonFile.text());
        if (parsed?.ruc && String(parsed.ruc).trim() !== issuer.ruc) {
          setParseError(
            `Este paquete corresponde al RUC ${parsed.ruc}, pero tu empresa activa es ${issuer.ruc}.`
          );
        } else {
          const loadedXmls: XmlFileItem[] = Array.isArray(parsed?.xmlFiles)
            ? parsed.xmlFiles.filter((x: any) => x?.content)
            : [];
          const loadedClients: BundleClientItem[] = Array.isArray(parsed?.clients)
            ? parsed.clients.filter((c: any) => c?.identificacion && c?.nombres)
            : [];
          setXmlFiles(loadedXmls);
          setBundleClients(loadedClients);
          setUpdateExisting(true);
          if (loadedXmls.length === 0 && loadedClients.length === 0) {
            setParseError("El archivo JSON no contiene facturas XML ni clientes válidos.");
          }
        }
      } else if (xmlList.length > 0) {
        const loaded: XmlFileItem[] = [];
        for (const f of xmlList) {
          loaded.push({ fileName: f.name, content: await f.text() });
        }
        setFileName(xmlList.length === 1 ? xmlList[0].name : `${xmlList.length} archivos XML seleccionados`);
        setXmlFiles(loaded);
        setUpdateExisting(true);
      } else {
        const file = files[0];
        setFileName(file.name);
        if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
          const extracted = await extractRecordsFromPdf(file, issuer.ruc);
          setDetectedRecords(extracted.records);
          setOtherRucCount(extracted.otherRuc.length);
          if (extracted.records.length === 0 && extracted.otherRuc.length === 0) {
            setParseError(
              `Se analizaron ${extracted.pages} páginas del PDF pero no se encontraron claves de acceso de 49 dígitos.`
            );
          }
        } else {
          const text = await file.text();
          const extracted = extractKeysFromText(text, issuer.ruc);
          setDetectedRecords(extracted.matching.map((k) => ({ claveAcceso: k })));
          setOtherRucCount(extracted.otherRuc.length);
          if (extracted.matching.length === 0 && extracted.otherRuc.length === 0) {
            setParseError("No se encontraron claves de acceso de 49 dígitos en el archivo.");
          }
        }
      }
    } catch (err: any) {
      console.error("Error leyendo archivo:", err);
      setParseError("No se pudo leer el archivo seleccionado: " + (err?.message || "formato no soportado"));
    } finally {
      setParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handlePasteChange = (val: string) => {
    setRawText(val);
    setParseError(null);
    setImportDone(false);
    setResults([]);
    setXmlFiles([]);
    setBundleClients([]);
    const extracted = extractKeysFromText(val, issuer.ruc);
    setDetectedRecords(extracted.matching.map((k) => ({ claveAcceso: k })));
    setOtherRucCount(extracted.otherRuc.length);
  };

  const totalToImport =
    xmlFiles.length > 0 || bundleClients.length > 0
      ? xmlFiles.length + bundleClients.length
      : detectedRecords.length;

  const handleStartImport = async () => {
    if (totalToImport === 0 || isImporting) return;

    cancelRef.current = false;
    setIsImporting(true);
    setImportDone(false);
    setResults([]);
    setClientsSummary(null);
    setProgress({ current: 0, total: totalToImport });

    let completed = 0;
    let totalClientsCreated = 0;
    let totalClientsUpdated = 0;
    const accumulated: ImportResultItem[] = [];

    // 1. Sincronizar clientes completos si vienen en paquete JSON
    if (bundleClients.length > 0) {
      setPhaseLabel("Actualizando directorio completo de clientes...");
      const CLIENT_CHUNK = 25;
      for (let i = 0; i < bundleClients.length; i += CLIENT_CHUNK) {
        if (cancelRef.current) break;
        const chunk = bundleClients.slice(i, i + CLIENT_CHUNK);
        try {
          const res = await fetch(getApiUrl("/api/invoices/import-sri"), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-issuer-id": String(issuer.id),
            },
            body: JSON.stringify({ clients: chunk }),
          });
          const data = await res.json();
          if (res.ok && data.clientsSummary) {
            totalClientsCreated += data.clientsSummary.created || 0;
            totalClientsUpdated += data.clientsSummary.updated || 0;
            setClientsSummary({ created: totalClientsCreated, updated: totalClientsUpdated });
          }
        } catch (err) {
          console.error("Error importando lote de clientes:", err);
        }
        completed += chunk.length;
        setProgress({ current: completed, total: totalToImport });
      }
    }

    // 2. Importar / Reparar facturas con XML oficial
    const CHUNK_SIZE = 5;
    if (xmlFiles.length > 0) {
      setPhaseLabel(updateExisting ? "Corrigiendo e importando facturas con XML oficial..." : "Importando facturas XML...");
      for (let i = 0; i < xmlFiles.length; i += CHUNK_SIZE) {
        if (cancelRef.current) break;
        const chunk = xmlFiles.slice(i, i + CHUNK_SIZE);
        const isLastChunk = i + CHUNK_SIZE >= xmlFiles.length;
        try {
          const res = await fetch(getApiUrl("/api/invoices/import-sri"), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-issuer-id": String(issuer.id),
            },
            body: JSON.stringify({
              xmlFiles: chunk,
              updateExisting,
              cleanupPlaceholder: isLastChunk,
            }),
          });
          const data = await res.json();
          if (res.ok && Array.isArray(data.results)) {
            accumulated.push(...data.results);
          } else {
            chunk.forEach((f) =>
              accumulated.push({
                claveAcceso: "",
                secuencial: f.fileName,
                status: "error",
                message: data.error || "Error al importar lote XML.",
              })
            );
          }
        } catch (err: any) {
          chunk.forEach((f) =>
            accumulated.push({
              claveAcceso: "",
              secuencial: f.fileName,
              status: "error",
              message: err?.message || "Error de conexión.",
            })
          );
        }
        completed += chunk.length;
        setResults([...accumulated]);
        setProgress({ current: Math.min(completed, totalToImport), total: totalToImport });
      }
    } else if (detectedRecords.length > 0) {
      setPhaseLabel("Sincronizando comprobantes...");
      for (let i = 0; i < detectedRecords.length; i += CHUNK_SIZE) {
        if (cancelRef.current) break;
        const chunk = detectedRecords.slice(i, i + CHUNK_SIZE);
        try {
          const res = await fetch(getApiUrl("/api/invoices/import-sri"), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-issuer-id": String(issuer.id),
            },
            body: JSON.stringify({ records: chunk, allowPdfFallback: true }),
          });
          const data = await res.json();
          if (res.ok && Array.isArray(data.results)) {
            accumulated.push(...data.results);
          } else {
            chunk.forEach((rec) =>
              accumulated.push({
                claveAcceso: rec.claveAcceso,
                secuencial: `${rec.claveAcceso.slice(24, 27)}-${rec.claveAcceso.slice(27, 30)}-${rec.claveAcceso.slice(30, 39)}`,
                status: "error",
                message: data.error || "Error al consultar lote en el servidor.",
              })
            );
          }
        } catch (err: any) {
          chunk.forEach((rec) =>
            accumulated.push({
              claveAcceso: rec.claveAcceso,
              secuencial: `${rec.claveAcceso.slice(24, 27)}-${rec.claveAcceso.slice(27, 30)}-${rec.claveAcceso.slice(30, 39)}`,
              status: "error",
              message: err?.message || "Error de conexión con el servidor.",
            })
          );
        }
        completed += chunk.length;
        setResults([...accumulated]);
        setProgress({ current: Math.min(completed, totalToImport), total: totalToImport });
      }
    }

    setIsImporting(false);
    setImportDone(true);

    if (
      totalClientsCreated > 0 ||
      totalClientsUpdated > 0 ||
      accumulated.some((r) => r.status === "imported" || r.status === "updated" || r.status === "imported_pdf")
    ) {
      onImported();
    }
  };

  const importedCount = results.filter((r) => r.status === "imported" || r.status === "imported_pdf").length;
  const updatedCount = results.filter((r) => r.status === "updated").length;
  const existsCount = results.filter((r) => r.status === "exists").length;
  const errorOrSkippedCount = results.filter(
    (r) =>
      r.status === "not_authorized" ||
      r.status === "error" ||
      r.status === "wrong_ruc" ||
      r.status === "not_invoice"
  ).length;
  const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;
  const structuredPdfCount = detectedRecords.filter((r) => Boolean(r.persona || r.identificacion)).length;
  const readyPdfCount = detectedRecords.filter((r) => {
    const est = String(r.estadoFiscal || "").toUpperCase();
    return (
      Boolean(r.persona || r.identificacion) &&
      (est === "AUTORIZADO" || est === "AUTORIZADA" || est === "COMPLETADO" || est === "COMPLETADA" || est === "")
    );
  }).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-zinc-200 bg-zinc-50/70">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
              <UploadCloud className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-950 tracking-tight">
                Importar Facturas Históricas y Clientes
              </h2>
              <p className="text-xs text-zinc-500">
                Empresa activa: <span className="font-semibold text-zinc-800">{issuer.razonSocial}</span> · RUC{" "}
                <span className="font-mono text-zinc-700">{issuer.ruc}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200/60 transition cursor-pointer"
            title="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div className="flex items-start gap-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-4 py-3 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Migración oficial y sin costo:</span> importa o corrige facturas
              históricas con sus <strong>montos reales, ítems detallados, XML autorizado</strong> y directorio completo
              de clientes. <strong>No descuenta saldo ni créditos</strong> y respeta tu secuencial actual.
            </div>
          </div>

          {!isImporting && !importDone && (
            <>
              <div className="inline-flex p-1 bg-zinc-100 rounded-xl border border-zinc-200">
                <button
                  type="button"
                  onClick={() => {
                    setMode("file");
                    resetState();
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === "file" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Subir Paquete JSON / XML / PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("paste");
                    resetState();
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === "paste" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Pegar Claves de Acceso
                </button>
              </div>

              {mode === "file" ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.xml,.pdf,.txt,.csv"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={parsingFile}
                    className="w-full border-2 border-dashed border-zinc-300 hover:border-zinc-900 hover:bg-zinc-50/80 rounded-2xl p-7 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2"
                  >
                    {parsingFile ? (
                      <>
                        <Loader2 className="h-7 w-7 text-zinc-700 animate-spin" />
                        <p className="text-sm font-semibold text-zinc-900">Analizando archivo...</p>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-8 w-8 text-zinc-500" />
                        <p className="text-sm font-semibold text-zinc-900">
                          {fileName
                            ? `Cargado: ${fileName}`
                            : "Haz clic para subir tu paquete .json, archivos .xml del SRI o reporte .pdf"}
                        </p>
                        <p className="text-xs text-zinc-500 max-w-md">
                          Admite paquete de migración completo (<strong>.json</strong>), múltiples facturas oficiales (
                          <strong>.xml</strong>) o reportes PDF/TXT.
                        </p>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Pega una o varias claves de acceso de 49 dígitos (facturas recientes activas en el SRI):
                  </label>
                  <textarea
                    rows={5}
                    value={rawText}
                    onChange={(e) => handlePasteChange(e.target.value)}
                    placeholder={`Ejemplo:\n1610202601${issuer.ruc}20011000000000921234567811\n...`}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-xs font-mono text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
              )}

              {parseError && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {(xmlFiles.length > 0 || bundleClients.length > 0) && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-700" />
                      <span className="text-sm font-bold text-zinc-950">Paquete listo para sincronizar</span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">RUC {issuer.ruc}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {bundleClients.length > 0 && (
                      <div className="rounded-lg bg-white border border-zinc-200 px-3 py-2 flex items-center gap-2.5">
                        <Users className="h-4 w-4 text-zinc-700" />
                        <div>
                          <div className="text-sm font-bold text-zinc-950 tabular-nums">{bundleClients.length}</div>
                          <div className="text-[11px] text-zinc-500">Clientes completos</div>
                        </div>
                      </div>
                    )}
                    {xmlFiles.length > 0 && (
                      <div className="rounded-lg bg-white border border-zinc-200 px-3 py-2 flex items-center gap-2.5">
                        <FileText className="h-4 w-4 text-emerald-700" />
                        <div>
                          <div className="text-sm font-bold text-zinc-950 tabular-nums">{xmlFiles.length}</div>
                          <div className="text-[11px] text-zinc-500">Facturas con XML oficial</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {xmlFiles.length > 0 && (
                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={updateExisting}
                        onChange={(e) => setUpdateExisting(e.target.checked)}
                        className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                      />
                      <span>
                        <strong>Actualizar y corregir facturas existentes</strong> con su XML oficial, montos reales e
                        ítems detallados.
                      </span>
                    </label>
                  )}
                </div>
              )}

              {detectedRecords.length > 0 && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-700" />
                      <span className="text-sm font-bold text-zinc-950 tabular-nums">
                        {detectedRecords.length}{" "}
                        {detectedRecords.length === 1 ? "factura detectada" : "facturas detectadas"}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">RUC {issuer.ruc}</span>
                  </div>
                  {structuredPdfCount > 0 && (
                    <p className="text-[11px] text-emerald-800">
                      Listas para importar: <strong>{readyPdfCount}</strong> facturas emitidas (AUTORIZADO / COMPLETADO).
                      {structuredPdfCount > readyPdfCount && (
                        <> Se omitirán {structuredPdfCount - readyPdfCount} marcadas como Pendiente / No Autorizado.</>
                      )}
                    </p>
                  )}
                  {otherRucCount > 0 && (
                    <p className="text-[11px] text-amber-700">
                      Nota: se omitieron {otherRucCount} claves pertenecientes a otro RUC.
                    </p>
                  )}
                </div>
              )}

              {detectedRecords.length === 0 && xmlFiles.length === 0 && bundleClients.length === 0 && otherRucCount > 0 && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900">
                  <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    Se encontraron <strong>{otherRucCount}</strong> claves de acceso, pero ninguna corresponde al RUC de
                    la empresa activa (<strong>{issuer.ruc}</strong>).
                  </span>
                </div>
              )}
            </>
          )}

          {(isImporting || importDone) && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-900 flex items-center gap-2">
                    {isImporting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                        {phaseLabel || "Procesando..."} ({progress.current} de {progress.total})
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        Sincronización finalizada ({progress.current} de {progress.total} registros)
                      </>
                    )}
                  </span>
                  <span className="font-mono font-bold text-zinc-900 tabular-nums">{progressPct}%</span>
                </div>

                <div className="w-full h-2.5 bg-zinc-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {clientsSummary && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-emerald-700" />
                      Directorio de Clientes sincronizado
                    </span>
                    <span className="font-mono tabular-nums">
                      {clientsSummary.updated} actualizados · {clientsSummary.created} nuevos
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div className="rounded-lg bg-white border border-zinc-200 p-2.5 text-center">
                    <div className="text-lg font-bold text-emerald-700 tabular-nums">{updatedCount}</div>
                    <div className="text-[11px] text-zinc-500">Corregidas</div>
                  </div>
                  <div className="rounded-lg bg-white border border-zinc-200 p-2.5 text-center">
                    <div className="text-lg font-bold text-teal-700 tabular-nums">{importedCount}</div>
                    <div className="text-[11px] text-zinc-500">Nuevas</div>
                  </div>
                  <div className="rounded-lg bg-white border border-zinc-200 p-2.5 text-center">
                    <div className="text-lg font-bold text-zinc-700 tabular-nums">{existsCount}</div>
                    <div className="text-[11px] text-zinc-500">Sin cambios</div>
                  </div>
                  <div className="rounded-lg bg-white border border-zinc-200 p-2.5 text-center">
                    <div className="text-lg font-bold text-amber-600 tabular-nums">{errorOrSkippedCount}</div>
                    <div className="text-[11px] text-zinc-500">Omitidas</div>
                  </div>
                </div>
              </div>

              {results.length > 0 && (
                <div className="border border-zinc-200 rounded-xl overflow-hidden">
                  <div className="bg-zinc-50 px-3.5 py-2 border-b border-zinc-200 text-[11px] font-semibold text-zinc-600 uppercase tracking-wider">
                    Detalle de facturas ({results.length})
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 text-xs">
                    {results.map((r, idx) => (
                      <div key={`${r.claveAcceso}-${idx}`} className="px-3.5 py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-zinc-900">{r.secuencial}</div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {r.status === "imported" || r.status === "updated" || r.status === "imported_pdf"
                              ? `${r.clientName || ""} · ${r.fechaEmision || ""}`
                              : r.message}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          {typeof r.total === "number" && (
                            <span className="font-mono font-semibold text-zinc-800 tabular-nums">
                              ${r.total.toFixed(2)}
                            </span>
                          )}
                          {r.status === "updated" && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              Corregida (XML)
                            </span>
                          )}
                          {r.status === "imported" && (
                            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-semibold">
                              Importada (XML)
                            </span>
                          )}
                          {r.status === "imported_pdf" && (
                            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-semibold">
                              Importada (PDF)
                            </span>
                          )}
                          {r.status === "exists" && (
                            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200 text-[10px] font-semibold">
                              Existente
                            </span>
                          )}
                          {r.status === "not_authorized" && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                              No autorizada
                            </span>
                          )}
                          {(r.status === "error" || r.status === "wrong_ruc" || r.status === "not_invoice") && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                              Omitida
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-3">
          {importDone ? (
            <>
              <button
                type="button"
                onClick={resetState}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Importar otro archivo
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
              >
                Listo, ver historial
              </button>
            </>
          ) : isImporting ? (
            <>
              <span className="text-xs text-zinc-500">Por favor no cierres esta pestaña mientras sincroniza...</span>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="px-3.5 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
              >
                Detener
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={totalToImport === 0 || parsingFile}
                onClick={handleStartImport}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition cursor-pointer"
              >
                <UploadCloud className="h-4 w-4 text-emerald-400" />
                Iniciar Sincronización ({totalToImport})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
