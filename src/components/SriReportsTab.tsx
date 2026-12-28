"use client";

import React, { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Calendar,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Building2,
  CreditCard,
} from "lucide-react";

interface SriReportPreview {
  issuer: {
    ruc: string;
    razonSocial: string;
    nombreEmpresa: string;
    regimen: string;
    obligadoContabilidad: boolean;
  };
  periodLabel: string;
  availableYears: number[];
  summary: {
    totalInvoices: number;
    authorizedCount: number;
    nonAuthorizedCount: number;
    subtotal0: number;
    subtotalIva: number;
    valorIva: number;
    total: number;
  };
  monthlyBreakdown: Array<{
    key: string;
    label: string;
    count: number;
    subtotal0: number;
    subtotalIva: number;
    valorIva: number;
    total: number;
  }>;
  paymentBreakdown: Array<{
    code: string;
    label: string;
    count: number;
    total: number;
  }>;
  branchBreakdown: Array<{
    code: string;
    count: number;
    total: number;
  }>;
}

interface SriReportsTabProps {
  issuerId: number;
  emissionPoints: Array<{
    id: number;
    establecimiento: string;
    puntoEmision: string;
    nombre: string;
  }>;
  getApiUrl: (path: string) => string;
}

const MONTHS = [
  { val: 1, label: "Enero" },
  { val: 2, label: "Febrero" },
  { val: 3, label: "Marzo" },
  { val: 4, label: "Abril" },
  { val: 5, label: "Mayo" },
  { val: 6, label: "Junio" },
  { val: 7, label: "Julio" },
  { val: 8, label: "Agosto" },
  { val: 9, label: "Septiembre" },
  { val: 10, label: "Octubre" },
  { val: 11, label: "Noviembre" },
  { val: 12, label: "Diciembre" },
];

export default function SriReportsTab({ issuerId, emissionPoints, getApiUrl }: SriReportsTabProps) {
  const now = new Date();
  const [periodType, setPeriodType] = useState<"SEMESTRAL" | "MENSUAL" | "ANUAL" | "PERSONALIZADO">("SEMESTRAL");
  const [year, setYear] = useState<number>(now.getFullYear());
  const [semester, setSemester] = useState<1 | 2>(now.getMonth() < 6 ? 1 : 2);
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [startDate, setStartDate] = useState<string>(`${now.getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState<string>(now.toISOString().split("T")[0]);
  const [branchFilter, setBranchFilter] = useState<string>("ALL");

  const [report, setReport] = useState<SriReportPreview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);

  const buildQueryString = (format: "json" | "excel" | "pdf" | "zip") => {
    const params = new URLSearchParams();
    params.set("format", format);
    params.set("issuerId", String(issuerId));
    params.set("periodType", periodType);
    params.set("year", String(year));
    if (periodType === "SEMESTRAL") params.set("semester", String(semester));
    if (periodType === "MENSUAL") params.set("month", String(month));
    if (periodType === "PERSONALIZADO") {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }
    if (branchFilter !== "ALL") {
      const [est, pto] = branchFilter.split("-");
      if (est) params.set("establecimiento", est);
      if (pto) params.set("puntoEmision", pto);
    }
    return params.toString();
  };

  useEffect(() => {
    if (!issuerId) return;
    let active = true;
    setLoading(true);
    fetch(getApiUrl(`/api/reports/sri?${buildQueryString("json")}`), {
      headers: { "x-issuer-id": String(issuerId) },
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && !data.error) {
          setReport(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [issuerId, periodType, year, semester, month, startDate, endDate, branchFilter]);

  const handleDownload = async (format: "excel" | "pdf" | "zip") => {
    try {
      setDownloadingFormat(format);
      const url = getApiUrl(`/api/reports/sri?${buildQueryString(format)}`);
      if (format === "pdf") {
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      }
      const res = await fetch(url, { headers: { "x-issuer-id": String(issuerId) } });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "No se pudo descargar el reporte para este periodo.");
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ||
        `Reporte_SRI_${year}.${format === "excel" ? "xls" : "zip"}`;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const yearsOptions =
    report?.availableYears && report.availableYears.length > 0
      ? report.availableYears
      : [now.getFullYear(), now.getFullYear() - 1];

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Cabecera y Selector de Periodo Fiscal */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-950 tracking-tight flex items-center gap-2">
              <Calendar className="h-5 w-5 text-emerald-700" />
              Reportes Tributarios para Declaraciones SRI
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Genera en 1 clic reportes Semestrales, Mensuales o Anuales listos para el Formulario 104, RIMPE y contadores.
            </p>
          </div>

          {/* Selector de modalidad */}
          <div className="grid grid-cols-4 sm:inline-flex bg-zinc-100 p-1 rounded-xl border border-zinc-200 gap-1">
            {(["SEMESTRAL", "MENSUAL", "ANUAL", "PERSONALIZADO"] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setPeriodType(pt)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  periodType === pt
                    ? "bg-zinc-950 text-white shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {pt === "SEMESTRAL"
                  ? "Semestral"
                  : pt === "MENSUAL"
                  ? "Mensual"
                  : pt === "ANUAL"
                  ? "Anual"
                  : "Rango"}
              </button>
            ))}
          </div>
        </div>

        {/* Controles del periodo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {periodType !== "PERSONALIZADO" && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Año Fiscal
              </label>
              <select
                value={year}
                onChange={(e) => setYear(parseInt(e.target.value, 10))}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
              >
                {yearsOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodType === "SEMESTRAL" && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Semestre a Declarar
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value === "1" ? 1 : 2)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
              >
                <option value="1">1er Semestre (Enero – Junio)</option>
                <option value="2">2do Semestre (Julio – Diciembre)</option>
              </select>
            </div>
          )}

          {periodType === "MENSUAL" && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Mes a Declarar
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value, 10))}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
              >
                {MONTHS.map((m) => (
                  <option key={m.val} value={m.val}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodType === "PERSONALIZADO" && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-mono text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-mono text-zinc-900"
                />
              </div>
            </>
          )}

          {emissionPoints.length > 1 && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Establecimiento / Caja
              </label>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
              >
                <option value="ALL">Todos los establecimientos</option>
                {emissionPoints.map((ep) => (
                  <option key={ep.id} value={`${ep.establecimiento}-${ep.puntoEmision}`}>
                    {ep.establecimiento}-{ep.puntoEmision} ({ep.nombre})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Botonera de Descarga en 1 clic */}
        <div className="pt-3 border-t border-zinc-100 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={loading || downloadingFormat !== null || (report?.summary.totalInvoices ?? 0) === 0}
            onClick={() => handleDownload("excel")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-zinc-300 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
          >
            {downloadingFormat === "excel" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            <span>Descargar Excel Contable (3 hojas)</span>
          </button>

          <button
            type="button"
            disabled={loading || downloadingFormat !== null || (report?.summary.totalInvoices ?? 0) === 0}
            onClick={() => handleDownload("pdf")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
          >
            <FileText className="h-4 w-4 text-emerald-400" />
            <span>Descargar PDF Tributario</span>
          </button>

          <button
            type="button"
            disabled={loading || downloadingFormat !== null || (report?.summary.authorizedCount ?? 0) === 0}
            onClick={() => handleDownload("zip")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 disabled:opacity-40 text-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            {downloadingFormat === "zip" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FolderArchive className="h-4 w-4 text-zinc-700" />
            )}
            <span>Descargar XMLs del Periodo (.zip)</span>
          </button>
        </div>
      </div>

      {/* Vista previa de datos tributarios */}
      {loading ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
          Calculando resumen tributario del periodo...
        </div>
      ) : report ? (
        <>
          {/* Tarjetas Resumen Formulario 104 / RIMPE */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                Autorizadas SRI
              </span>
              <div className="text-xl font-black text-zinc-950 mt-1.5 tabular-nums flex items-center gap-1.5">
                {report.summary.authorizedCount}
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              {report.summary.nonAuthorizedCount > 0 && (
                <span className="text-[10px] text-amber-700 font-medium inline-flex items-center gap-1 mt-1">
                  <AlertTriangle className="h-3 w-3" /> {report.summary.nonAuthorizedCount} no autorizadas
                </span>
              )}
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                Ventas Tarifa 0%
              </span>
              <div className="text-xl font-black text-zinc-950 mt-1.5 tabular-nums">
                ${report.summary.subtotal0.toFixed(2)}
              </div>
              <span className="text-[10px] text-zinc-400 block mt-1">Casillero 403 / 413</span>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                Ventas Gravadas IVA
              </span>
              <div className="text-xl font-black text-zinc-950 mt-1.5 tabular-nums">
                ${report.summary.subtotalIva.toFixed(2)}
              </div>
              <span className="text-[10px] text-zinc-400 block mt-1">Casillero 401 / 411</span>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                IVA Generado
              </span>
              <div className="text-xl font-black text-zinc-950 mt-1.5 tabular-nums">
                ${report.summary.valorIva.toFixed(2)}
              </div>
              <span className="text-[10px] text-zinc-400 block mt-1">Impuesto cobrado</span>
            </div>

            <div className="col-span-2 lg:col-span-1 bg-zinc-950 text-white rounded-2xl p-4 shadow-sm">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                Total Declarable
              </span>
              <div className="text-xl font-black text-emerald-400 mt-1.5 tabular-nums">
                ${report.summary.total.toFixed(2)}
              </div>
              <span className="text-[10px] text-zinc-400 block mt-1 truncate">{report.periodLabel}</span>
            </div>
          </div>

          {/* Desglose Mensual + Formas de Pago */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Tabla mes a mes */}
            <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-2xl shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between">
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                  Desglose Mes a Mes ({report.periodLabel})
                </h4>
                <span className="text-[11px] font-mono text-zinc-500">{report.issuer.regimen}</span>
              </div>

              {report.monthlyBreakdown.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-400">
                  No existen facturas autorizadas en este periodo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold text-zinc-500 uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Mes</th>
                        <th className="px-4 py-2.5 text-right">Fact.</th>
                        <th className="px-4 py-2.5 text-right">Base 0%</th>
                        <th className="px-4 py-2.5 text-right">Base IVA</th>
                        <th className="px-4 py-2.5 text-right">IVA</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {report.monthlyBreakdown.map((m) => (
                        <tr key={m.key} className="hover:bg-zinc-50/60">
                          <td className="px-4 py-2.5 font-semibold text-zinc-900">{m.label}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-600 tabular-nums">{m.count}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-700 tabular-nums">${m.subtotal0.toFixed(2)}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-700 tabular-nums">${m.subtotalIva.toFixed(2)}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-700 tabular-nums">${m.valorIva.toFixed(2)}</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-zinc-950 tabular-nums">
                            ${m.total.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-zinc-50 font-bold text-zinc-950">
                        <td className="px-4 py-2.5">TOTAL</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{report.summary.authorizedCount}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">${report.summary.subtotal0.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">${report.summary.subtotalIva.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">${report.summary.valorIva.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                          ${report.summary.total.toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Formas de pago y sucursales */}
            <div className="space-y-4">
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-emerald-700" />
                  Por Forma de Pago
                </h4>
                {report.paymentBreakdown.length === 0 ? (
                  <p className="text-xs text-zinc-400">Sin datos en el periodo.</p>
                ) : (
                  <div className="space-y-2.5">
                    {report.paymentBreakdown.map((fp) => (
                      <div key={fp.code} className="flex items-start justify-between gap-2 text-xs border-b border-zinc-100 pb-2 last:border-b-0 last:pb-0">
                        <div className="min-w-0">
                          <span className="font-semibold text-zinc-800 block leading-snug">{fp.label}</span>
                          <span className="text-[10px] text-zinc-400 font-mono">
                            Código {fp.code} · {fp.count} facturas
                          </span>
                        </div>
                        <span className="font-mono font-bold text-zinc-950 shrink-0 tabular-nums">
                          ${fp.total.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {report.branchBreakdown.length > 0 && (
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
                  <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-zinc-700" />
                    Por Punto de Emisión
                  </h4>
                  {report.branchBreakdown.map((b) => (
                    <div key={b.code} className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-zinc-700">
                        {b.code} <span className="text-zinc-400 font-sans">({b.count} fact.)</span>
                      </span>
                      <span className="font-mono font-bold text-zinc-950 tabular-nums">${b.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
