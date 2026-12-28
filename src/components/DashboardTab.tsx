"use client";

import React from "react";
import {
  DollarSign,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  ShoppingCart,
  Users,
  FileText,
  ShieldAlert,
} from "lucide-react";

interface DashboardTabProps {
  signatureInfo?: {
    status: "OK" | "EXPIRING_SOON" | "EXPIRED" | "MISSING" | "INVALID_PASSWORD";
    commonName?: string;
    issuerName?: string;
    validTo?: string;
    daysRemaining?: number;
  };
  statsPeriodFilter: "HOY" | "ESTE_MES" | "ESTE_ANO" | "TODO";
  onChangePeriod: (period: "HOY" | "ESTE_MES" | "ESTE_ANO" | "TODO") => void;
  dashboardStats: {
    totalSales: number;
    subtotalIvaVal: number;
    subtotal0Val: number;
    taxCollected: number;
    counts: { AUTORIZADA: number; DEVUELTA: number; RECIBIDA: number; FIRMADA: number };
    ticketPromedio: number;
    clientesActivos: number;
  };
  chartSalesData: Array<{ name: string; value: number }>;
  maxChartSaleVal: number;
  paymentStats: {
    cash: number;
    cashPct: number;
    financial: number;
    financialPct: number;
  };
  topProducts: Array<{ codigo: string; nombre: string; cantidad: number; total: number }>;
  topClients: Array<{ nombres: string; identificacion: string; compras: number; total: number }>;
  recentInvoices: Array<{
    id: number;
    secuencial: string;
    fechaEmision: string;
    estado: string;
    total: number;
    client: { nombres: string };
  }>;
  onGoToPlansSignature: () => void;
  onGoToHistory: () => void;
}

export default function DashboardTab({
  signatureInfo,
  statsPeriodFilter,
  onChangePeriod,
  dashboardStats,
  chartSalesData,
  maxChartSaleVal,
  paymentStats,
  topProducts,
  topClients,
  recentInvoices,
  onGoToPlansSignature,
  onGoToHistory,
}: DashboardTabProps) {
  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* ALERTA AUTOMÁTICA DE VENCIMIENTO DE FIRMA ELECTRÓNICA .P12 */}
      {signatureInfo &&
        (signatureInfo.status === "EXPIRED" || signatureInfo.status === "EXPIRING_SOON") && (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
              signatureInfo.status === "EXPIRED"
                ? "bg-rose-50 border-rose-200 text-rose-950"
                : "bg-amber-50 border-amber-200 text-amber-950"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                  signatureInfo.status === "EXPIRED"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-bold">
                  {signatureInfo.status === "EXPIRED"
                    ? "Tu Firma Electrónica (.p12) ha caducado"
                    : `Tu Firma Electrónica (.p12) vence en ${signatureInfo.daysRemaining} días`}
                </p>
                <p className="text-[11px] opacity-80">
                  {signatureInfo.commonName && `${signatureInfo.commonName} · `}
                  Vencimiento:{" "}
                  <strong>
                    {signatureInfo.validTo
                      ? new Date(signatureInfo.validTo).toLocaleDateString("es-EC", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </strong>
                  . Renuévala para evitar interrupciones al facturar con el SRI.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToPlansSignature}
              className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
            >
              Renovar Firma Electrónica
            </button>
          </div>
        )}

      {/* Filtro Temporal Superior */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-800 tracking-tight">Estadísticas y Analítica de Ventas</h2>
          <p className="text-[11px] text-slate-450 font-extrabold uppercase tracking-wider mt-0.5">
            Monitoreo Comercial en Tiempo Real
          </p>
        </div>
        <div className="w-full sm:w-auto grid grid-cols-4 sm:flex bg-slate-50 border border-slate-200 rounded-xl p-1 shrink-0 select-none">
          {(["HOY", "ESTE_MES", "ESTE_ANO", "TODO"] as const).map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => onChangePeriod(period)}
              className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all text-center cursor-pointer ${
                statsPeriodFilter === period
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              {period === "HOY"
                ? "Hoy"
                : period === "ESTE_MES"
                ? "Este Mes"
                : period === "ESTE_ANO"
                ? "Este Año"
                : "Todo"}
            </button>
          ))}
        </div>
      </div>

      {/* Stats Grid - 6 Columnas */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">Ventas Totales</span>
            <div className="p-1.5 bg-blue-50 rounded-lg">
              <DollarSign className="h-4 w-4 text-blue-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">${dashboardStats.totalSales.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">Autorizadas SRI</span>
            <div className="p-1.5 bg-green-50 rounded-lg">
              <CheckCircle className="h-4 w-4 text-green-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">{dashboardStats.counts.AUTORIZADA}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">Errores SRI</span>
            <div className="p-1.5 bg-red-50 rounded-lg">
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">{dashboardStats.counts.DEVUELTA}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">IVA Recaudado</span>
            <div className="p-1.5 bg-indigo-50 rounded-lg">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">${dashboardStats.taxCollected.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">Ticket Promedio</span>
            <div className="p-1.5 bg-amber-50 rounded-lg">
              <ShoppingCart className="h-4 w-4 text-amber-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">${dashboardStats.ticketPromedio.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[9px] font-black uppercase tracking-widest block">Clientes Activos</span>
            <div className="p-1.5 bg-violet-50 rounded-lg">
              <Users className="h-4 w-4 text-violet-600" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-800 mt-3 tabular-nums">{dashboardStats.clientesActivos}</p>
        </div>
      </div>

      {/* Chart & Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="col-span-1 lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">Evolución Comercial</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                Historial Gráfico del Periodo Seleccionado
              </p>
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
              {statsPeriodFilter === "HOY"
                ? "Desglose por Horas"
                : statsPeriodFilter === "ESTE_MES"
                ? "Desglose por Semanas"
                : statsPeriodFilter === "ESTE_ANO"
                ? "Desglose por Meses"
                : "Tendencia Histórica"}
            </span>
          </div>
          <div className="h-64 flex flex-col justify-between">
            <div className="flex-1 flex items-stretch justify-between px-2 pb-2 border-b border-slate-100 relative">
              {chartSalesData.map((day, i) => {
                const pctHeight = (day.value / maxChartSaleVal) * 100;
                return (
                  <div key={i} className="h-full flex flex-col justify-end items-center flex-1 group z-10 relative">
                    <div
                      style={{ height: `${day.value > 0 ? Math.max(pctHeight, 4) : 0}%` }}
                      className="w-6 sm:w-10 bg-gradient-to-t from-blue-600 to-indigo-500 hover:from-blue-700 hover:to-indigo-600 rounded-t-lg transition-all duration-300 shadow-3xs cursor-pointer relative group/bar"
                    >
                      {day.value > 0 && (
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] font-bold rounded-lg px-2 py-1 opacity-0 group-hover/bar:opacity-100 transition-opacity duration-150 shadow-md border border-slate-700 pointer-events-none z-35 whitespace-nowrap">
                          ${day.value.toFixed(2)}
                        </div>
                      )}
                    </div>
                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wide mt-2">
                      {day.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tax Breakdown & Cashflow Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">Estructura Financiera</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                Impuestos y Métodos de Cobro
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Subtotal Gravado IVA</span>
                <span className="text-xs font-bold text-slate-700 tabular-nums">${dashboardStats.subtotalIvaVal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Subtotal 0% IVA</span>
                <span className="text-xs font-bold text-slate-700 tabular-nums">${dashboardStats.subtotal0Val.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Total IVA Cobrado</span>
                <span className="text-xs font-bold text-slate-700 tabular-nums">${dashboardStats.taxCollected.toFixed(2)}</span>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Orígenes de Flujo de Caja</h4>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1 font-bold">
                    <span className="text-slate-500">Efectivo / Sin Utiliz. (01)</span>
                    <span className="text-slate-700 tabular-nums">
                      ${paymentStats.cash.toFixed(2)} ({paymentStats.cashPct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5">
                    <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${paymentStats.cashPct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] mb-1 font-bold">
                    <span className="text-slate-500">Bancos / Financiero (20)</span>
                    <span className="text-slate-700 tabular-nums">
                      ${paymentStats.financial.toFixed(2)} ({paymentStats.financialPct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5">
                    <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${paymentStats.financialPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-6">
            <p className="text-[10px] text-slate-400 leading-normal">
              * Este resumen contempla únicamente comprobantes que han sido procesados y marcados en estado{" "}
              <strong>AUTORIZADA</strong> por el SRI en Ecuador.
            </p>
          </div>
        </div>
      </div>

      {/* Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mt-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-5 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">Productos Más Vendidos</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  Top 5 por Volumen de Ventas
                </p>
              </div>
              <ShoppingCart className="h-4 w-4 text-blue-500" />
            </div>

            <div className="space-y-4">
              {topProducts.map((prod) => {
                const maxQty = topProducts[0]?.cantidad || 1;
                const relativePct = (prod.cantidad / maxQty) * 100;
                return (
                  <div key={prod.codigo} className="space-y-1">
                    <div className="flex justify-between items-center text-xs">
                      <div className="min-w-0">
                        <span className="font-extrabold text-slate-700 block truncate">{prod.nombre}</span>
                        <span className="text-[10px] font-mono text-slate-400 uppercase">{prod.codigo}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-black text-slate-850 block">{prod.cantidad} und.</span>
                        <span className="text-[10px] font-bold text-slate-400 tabular-nums">${prod.total.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5">
                      <div
                        className="bg-gradient-to-r from-blue-500 to-indigo-500 h-1.5 rounded-full"
                        style={{ width: `${relativePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {topProducts.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">
                  No hay registros de ventas para este periodo.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-5 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">Clientes Más Valiosos</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  Top 5 por Volumen de Compra
                </p>
              </div>
              <Users className="h-4 w-4 text-indigo-500" />
            </div>

            <div className="space-y-4">
              {topClients.map((client) => (
                <div
                  key={client.identificacion}
                  className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] font-black text-slate-650 shrink-0">
                      {client.nombres
                        .split(" ")
                        .map((n: string) => n.charAt(0))
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-700 block truncate">{client.nombres}</span>
                      <span className="text-[9px] font-mono text-slate-400">{client.identificacion}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-black text-slate-900 block tabular-nums">${client.total.toFixed(2)}</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      {client.compras} factura{client.compras > 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              ))}
              {topClients.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">
                  No hay registros de ventas para este periodo.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Invoices list */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-800 tracking-tight">Comprobantes Recientes</h3>
          <button
            type="button"
            onClick={onGoToHistory}
            className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
          >
            Ver Historial Completo
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {recentInvoices.slice(0, 5).map((inv) => (
            <div key={inv.id} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors gap-3">
              <div className="flex items-center space-x-3.5 min-w-0">
                <div className="h-9 w-9 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-700 truncate">{inv.client.nombres}</p>
                  <div className="flex items-center space-x-2 mt-0.5">
                    <span className="text-[10px] text-slate-400 font-mono">Factura: {inv.secuencial}</span>
                    <span className="text-[10px] text-slate-300">•</span>
                    <span className="text-[10px] text-slate-400">
                      {(() => {
                        const d = new Date(inv.fechaEmision);
                        return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
                      })()}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-3 sm:space-x-6 shrink-0">
                <span
                  className={`text-[10px] font-bold uppercase rounded-full px-2 py-0.5 border ${
                    inv.estado === "AUTORIZADA"
                      ? "bg-green-50 border-green-200 text-green-700"
                      : inv.estado === "DEVUELTA"
                      ? "bg-red-50 border-red-200 text-red-700"
                      : "bg-yellow-50 border-yellow-200 text-yellow-700"
                  }`}
                >
                  {inv.estado}
                </span>
                <span className="text-sm font-bold text-slate-700 tabular-nums">${inv.total.toFixed(2)}</span>
              </div>
            </div>
          ))}
          {recentInvoices.length === 0 && (
            <div className="px-6 py-10 text-center text-slate-400 text-xs">
              Aún no se han emitido facturas en este emisor.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
