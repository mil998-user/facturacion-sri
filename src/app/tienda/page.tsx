"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingCart, ShieldCheck, ArrowRight } from "lucide-react";
import { StoreHeader } from "@/components/StoreHeader";
import { useCart } from "@/context/CartContext";

interface PublicPlan {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  billingType: string;
  price: number;
  invoiceLimit: number;
  isUnlimited: boolean;
  durationDays: number;
  allowMultiEstablishment: boolean;
  features: string;
  badge?: string | null;
  highlighted: boolean;
}

export default function TiendaPage() {
  const router = useRouter();
  const { addItem } = useCart();
  const [filter, setFilter] = useState<"all" | "plans" | "signatures">("all");
  const [sigTab, setSigTab] = useState<"NATURAL" | "JURIDICA">("NATURAL");
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [sysConfig, setSysConfig] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/plans"), fetch("/api/system-config")])
      .then(async ([pRes, sRes]) => {
        if (pRes.ok) {
          const pData = await pRes.json();
          if (Array.isArray(pData)) setPlans(pData);
        }
        if (sRes.ok) {
          const sData = await sRes.json();
          setSysConfig(sData);
        }
      })
      .catch(() => {});
  }, []);

  const sigPrices = {
    NATURAL: {
      1: sysConfig?.signaturePriceNatural1Y ?? 25.0,
      2: sysConfig?.signaturePriceNatural2Y ?? 40.0,
      3: sysConfig?.signaturePriceNatural3Y ?? 55.0,
      4: sysConfig?.signaturePriceNatural4Y ?? 70.0,
      5: sysConfig?.signaturePriceNatural5Y ?? 85.0,
    },
    JURIDICA: {
      1: sysConfig?.signaturePriceJuridica1Y ?? 35.0,
      2: sysConfig?.signaturePriceJuridica2Y ?? 55.0,
      3: sysConfig?.signaturePriceJuridica3Y ?? 75.0,
      4: sysConfig?.signaturePriceJuridica4Y ?? 95.0,
      5: sysConfig?.signaturePriceJuridica5Y ?? 115.0,
    },
  };

  const sigIncludedMonths = sysConfig?.signatureIncludedMonths ?? 12;
  const sigIncludedInvoices = sysConfig?.signatureIncludedInvoices ?? 200;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handlePlan = (plan: PublicPlan, goCheckout: boolean) => {
    const isPayPerUse = plan.billingType === "PAY_PER_INVOICE";
    addItem({
      uid: `plan-${plan.id}-${Date.now()}`,
      kind: isPayPerUse ? "TOPUP" : "PLAN",
      title: isPayPerUse ? "Recarga Billetera (Pago por Factura)" : plan.name,
      subtitle: isPayPerUse
        ? `$${plan.price.toFixed(2)} por factura emitida · Sin caducidad`
        : plan.isUnlimited
        ? `Facturación ilimitada por ${plan.durationDays} días · Multi-establecimiento`
        : `${plan.invoiceLimit} facturas incluidas · ${plan.allowMultiEstablishment ? "Multi-establecimiento" : "1 establecimiento"}`,
      price: isPayPerUse ? 10.0 : plan.price,
      amount: isPayPerUse ? 10.0 : plan.price,
      planId: plan.id,
    });
    if (goCheckout) {
      router.push("/checkout");
    } else {
      notify(`${plan.name} agregado al carrito.`);
    }
  };

  const handleSignature = (tipoPersona: "NATURAL" | "JURIDICA", vigenciaAnios: 1 | 2 | 3 | 4 | 5, goCheckout: boolean) => {
    const price = sigPrices[tipoPersona][vigenciaAnios];
    addItem({
      uid: `sig-${tipoPersona}-${vigenciaAnios}-${Date.now()}`,
      kind: "SIGNATURE",
      title: `Firma Electrónica ${tipoPersona === "NATURAL" ? "Persona Natural" : "Persona Jurídica"} (${vigenciaAnios} ${vigenciaAnios === 1 ? "año" : "años"})`,
      subtitle: `Incluye ${sigIncludedMonths} meses de facturación (${sigIncludedInvoices <= 0 ? "ilimitada" : `${sigIncludedInvoices} facturas`}) + Multi-establecimiento`,
      price,
      tipoPersona,
      vigenciaAnios,
    });
    if (goCheckout) {
      router.push("/checkout");
    } else {
      notify(`Firma ${vigenciaAnios} ${vigenciaAnios === 1 ? "año" : "años"} agregada al carrito.`);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 flex flex-col">
      <StoreHeader activePath="tienda" />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-zinc-950 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-xl flex items-center gap-3">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => router.push("/carrito")}
            className="underline text-emerald-400 cursor-pointer"
          >
            Ver carrito
          </button>
        </div>
      )}

      <main className="max-w-6xl w-full mx-auto px-5 sm:px-6 py-12 space-y-12 flex-1">
        {/* Cabecera y Filtros */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-zinc-200 pb-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Tienda en línea</p>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 mt-1">
              Planes de Facturación y Firma Electrónica
            </h1>
            <p className="text-sm text-zinc-600 mt-1.5">
              Agrega los servicios que necesites al carrito o compra directo en 2 minutos.
            </p>
          </div>

          <div className="inline-flex bg-zinc-200/70 p-1 rounded-xl self-start">
            {[
              { id: "all" as const, label: "Todo el catálogo" },
              { id: "plans" as const, label: "Planes de facturación" },
              { id: "signatures" as const, label: "Firma electrónica (1-5 años)" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filter === f.id ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* SECCIÓN PLANES */}
        {(filter === "all" || filter === "plans") && (
          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-zinc-950">Planes y Paquetes de Facturación</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const feats = (plan.features || "")
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean);
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-6 flex flex-col justify-between bg-white ${
                      plan.highlighted ? "border-2 border-zinc-950 shadow-sm" : "border border-zinc-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-zinc-950">{plan.name}</h3>
                        {plan.badge && (
                          <span
                            className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full ${
                              plan.highlighted
                                ? "bg-zinc-950 text-white"
                                : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                            }`}
                          >
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      {plan.description && (
                        <p className="text-xs text-zinc-500 mt-2 leading-relaxed">{plan.description}</p>
                      )}
                      <div className="mt-5 pb-5 border-b border-zinc-100 flex items-baseline gap-1.5 tabular-nums">
                        <span className="text-3xl font-semibold text-zinc-950">${plan.price.toFixed(2)}</span>
                        <span className="text-xs text-zinc-500">
                          {plan.billingType === "PAY_PER_INVOICE"
                            ? "/ factura emitida"
                            : plan.isUnlimited
                            ? `/ ${plan.durationDays} días ilimitado`
                            : `/ ${plan.invoiceLimit} facturas`}
                        </span>
                      </div>
                      <ul className="mt-5 space-y-2 text-xs text-zinc-600">
                        {feats.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handlePlan(plan, false)}
                        className="py-2.5 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Agregar
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePlan(plan, true)}
                        className="py-2.5 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        Comprar <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SECCIÓN FIRMA ELECTRÓNICA 1 A 5 AÑOS */}
        {(filter === "all" || filter === "signatures") && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Incluye {sigIncludedMonths} meses de facturación (activación inmediata)
                </div>
                <h2 className="text-lg font-semibold text-zinc-950">
                  Firma Electrónica (.p12) con 1 Año de Facturación Incluido
                </h2>
              </div>

              <div className="inline-flex bg-zinc-200/70 p-1 rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => setSigTab("NATURAL")}
                  className={`px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    sigTab === "NATURAL" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600"
                  }`}
                >
                  Persona Natural
                </button>
                <button
                  type="button"
                  onClick={() => setSigTab("JURIDICA")}
                  className={`px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    sigTab === "JURIDICA" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600"
                  }`}
                >
                  Persona Jurídica
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {([1, 2, 3, 4, 5] as const).map((years) => {
                const price = sigPrices[sigTab][years];
                const isBest = years === 5;
                return (
                  <div
                    key={`${sigTab}-${years}`}
                    className={`rounded-2xl p-5 flex flex-col justify-between bg-white ${
                      isBest ? "border-2 border-zinc-950 shadow-sm" : "border border-zinc-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] text-zinc-500 font-medium">
                          {sigTab === "NATURAL" ? "Natural" : "Jurídica"}
                        </span>
                        {isBest && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-950 text-white">
                            Mejor valor
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-zinc-950 mt-1">
                        {years} {years === 1 ? "Año" : "Años"}
                      </h3>
                      <div className="mt-4 pb-4 border-b border-zinc-100 tabular-nums">
                        <span className="text-2xl font-semibold text-zinc-950">${price.toFixed(2)}</span>
                        <span className="text-[11px] text-zinc-500 ml-1">único</span>
                      </div>
                      <ul className="mt-4 space-y-2 text-[11px] text-zinc-600">
                        <li className="flex items-start gap-1.5 font-medium text-zinc-900">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            {sigIncludedMonths}m facturación ({sigIncludedInvoices <= 0 ? "ilimitada" : `${sigIncludedInvoices} fact.`})
                          </span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>Activación inmediata</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>Multi-establecimiento</span>
                        </li>
                      </ul>
                    </div>

                    <div className="mt-5 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => handleSignature(sigTab, years, true)}
                        className="w-full py-2 px-3 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
                      >
                        Comprar ahora
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSignature(sigTab, years, false)}
                        className="w-full py-2 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-medium transition cursor-pointer"
                      >
                        Agregar al carrito
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
