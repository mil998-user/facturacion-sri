"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Code2,
  FileCheck2,
  FileKey2,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Zap,
} from "lucide-react";
import { EcommerceCheckoutDrawer, type CartItem } from "./EcommerceCheckoutDrawer";

interface LandingPageProps {
  systemConfig: {
    id: number;
    adminWhatsapp: string;
    bankAccounts: string;
    defaultBalance: number;
    systemName?: string;
    pageTitle?: string;
    systemLogo?: string | null;
    systemFavicon?: string | null;
    loginTitle?: string;
    loginSubtitle?: string;
    metaDescription?: string | null;
    metaKeywords?: string | null;
    pricePerInvoice?: number;
    monthlyPlanFee?: number;
    packagePlanInvoices?: number;
    signaturePriceNatural1Y?: number;
    signaturePriceNatural2Y?: number;
    signaturePriceNatural3Y?: number;
    signaturePriceNatural4Y?: number;
    signaturePriceNatural5Y?: number;
    signaturePriceJuridica1Y?: number;
    signaturePriceJuridica2Y?: number;
    signaturePriceJuridica3Y?: number;
    signaturePriceJuridica4Y?: number;
    signaturePriceJuridica5Y?: number;
    signatureIncludedMonths?: number;
    signatureIncludedInvoices?: number;
  } | null;
  onOpenAuth?: (tab: "login" | "register" | "admin") => void;
}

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

const FAQS = [
  {
    q: "¿Cómo compro un plan o mi Firma Electrónica?",
    a: "Solo haz clic en 'Comprar ahora' en el plan o firma electrónica que necesites, ingresa tus datos (si eres nuevo creamos tu cuenta automáticamente), realiza la transferencia a nuestras cuentas y sube tu comprobante. Al verificarse el pago se activa de inmediato.",
  },
  {
    q: "¿Qué incluye la compra de la Firma Electrónica (.p12)?",
    a: "Incluye el trámite de tu certificado digital (.p12) por 1, 2, 3, 4 o 5 años más 1 año completo de facturación electrónica en nuestra plataforma (activado de inmediato al aprobarse tu compra) y soporte para múltiples establecimientos.",
  },
  {
    q: "¿Qué diferencia hay entre Pago por Factura y el Plan Pro de $30?",
    a: "En Pago por Factura pagas exactamente $0.10 por cada comprobante emitido sin caducidad de saldo (1 establecimiento). Con el Plan Pro ($30) obtienes 200 facturas acumulables, múltiples establecimientos/sucursales, soporte técnico prioritario, actualizaciones SRI y acceso a API.",
  },
  {
    q: "¿Puedo manejar varias sucursales o establecimientos con el mismo RUC?",
    a: "Sí. Subes tu firma electrónica .p12 una sola vez para tu RUC y puedes configurar cada establecimiento (001, 002, 003...) con su propia dirección tributaria, logo, régimen, ambiente y puntos de emisión.",
  },
  {
    q: "¿Cuánto tarda en autorizarse una factura con el SRI?",
    a: "El firmado XAdES-BES, envío al Web Service del SRI y generación del RIDE en PDF + XML toma menos de 3 segundos en condiciones normales.",
  },
];

export default function LandingPage({ systemConfig }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [sigTab, setSigTab] = useState<"NATURAL" | "JURIDICA">("NATURAL");

  // Estado del E-commerce (Carrito + Checkout Drawer)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const brandName = systemConfig?.systemName || "Lojafac";
  const pricePerInvoice = systemConfig?.pricePerInvoice ?? 0.1;
  const packagePrice = systemConfig?.monthlyPlanFee ?? 30.0;
  const packageInvoices = systemConfig?.packagePlanInvoices ?? 200;

  const sigPrices = {
    NATURAL: {
      1: systemConfig?.signaturePriceNatural1Y ?? 25.0,
      2: systemConfig?.signaturePriceNatural2Y ?? 40.0,
      3: systemConfig?.signaturePriceNatural3Y ?? 55.0,
      4: systemConfig?.signaturePriceNatural4Y ?? 70.0,
      5: systemConfig?.signaturePriceNatural5Y ?? 85.0,
    },
    JURIDICA: {
      1: systemConfig?.signaturePriceJuridica1Y ?? 35.0,
      2: systemConfig?.signaturePriceJuridica2Y ?? 55.0,
      3: systemConfig?.signaturePriceJuridica3Y ?? 75.0,
      4: systemConfig?.signaturePriceJuridica4Y ?? 95.0,
      5: systemConfig?.signaturePriceJuridica5Y ?? 115.0,
    },
  };

  const sigIncludedMonths = systemConfig?.signatureIncludedMonths ?? 12;
  const sigIncludedInvoices = systemConfig?.signatureIncludedInvoices ?? 200;
  const whatsappNumber = (systemConfig?.adminWhatsapp || "593999999999").replace(/\D/g, "");

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setPlans(data);
      })
      .catch(() => {});
  }, []);

  const displayedPlans: PublicPlan[] =
    plans.length > 0
      ? plans
      : [
          {
            id: 1,
            code: "PAY_PER_INVOICE",
            name: "Pago por Factura",
            description: "Paga únicamente por los comprobantes que emites, sin cuotas mensuales.",
            billingType: "PAY_PER_INVOICE",
            price: pricePerInvoice,
            invoiceLimit: 0,
            isUnlimited: false,
            durationDays: 0,
            allowMultiEstablishment: false,
            features:
              "Solo $0.10 por cada factura generada\nSin vencimiento de saldo\n1 establecimiento principal (001)\nRIDE PDF, XML y envío por correo",
            badge: "Sin compromiso",
            highlighted: false,
          },
          {
            id: 2,
            code: "PRO_200",
            name: "Plan Pro 200",
            description: "Diseñado para negocios con múltiples sucursales y operación continua.",
            billingType: "PACKAGE",
            price: packagePrice,
            invoiceLimit: packageInvoices,
            isUnlimited: false,
            durationDays: 365,
            allowMultiEstablishment: true,
            features: `${packageInvoices} facturas electrónicas incluidas\nMúltiples establecimientos ilimitados\nSoporte técnico prioritario por WhatsApp\nActualizaciones constantes SRI\nExportación contable Excel/CSV y API REST`,
            badge: "Más popular",
            highlighted: true,
          },
        ];

  const addPlanToCart = (plan: PublicPlan) => {
    const isPayPerUse = plan.billingType === "PAY_PER_INVOICE";
    const newItem: CartItem = {
      uid: `plan-${plan.id}-${Date.now()}`,
      kind: isPayPerUse ? "TOPUP" : "PLAN",
      title: isPayPerUse ? "Recarga Billetera (Pago por Factura)" : plan.name,
      subtitle: isPayPerUse
        ? `$${plan.price.toFixed(2)} por cada factura emitida · Sin caducidad`
        : plan.isUnlimited
        ? `Facturación ilimitada por ${plan.durationDays} días · Multi-establecimiento`
        : `${plan.invoiceLimit} facturas incluidas · ${plan.allowMultiEstablishment ? "Multi-establecimiento" : "1 establecimiento"}`,
      price: isPayPerUse ? 10.0 : plan.price,
      amount: isPayPerUse ? 10.0 : plan.price,
      planId: plan.id,
    };
    setCart((prev) => [...prev, newItem]);
    setIsCheckoutOpen(true);
  };

  const addSignatureToCart = (tipoPersona: "NATURAL" | "JURIDICA", vigenciaAnios: 1 | 2 | 3 | 4 | 5) => {
    const price = sigPrices[tipoPersona][vigenciaAnios];
    const newItem: CartItem = {
      uid: `sig-${tipoPersona}-${vigenciaAnios}-${Date.now()}`,
      kind: "SIGNATURE",
      title: `Firma Electrónica ${tipoPersona === "NATURAL" ? "Persona Natural" : "Persona Jurídica"} (${vigenciaAnios} ${vigenciaAnios === 1 ? "año" : "años"})`,
      subtitle: `Incluye ${sigIncludedMonths} meses de facturación (${sigIncludedInvoices <= 0 ? "ilimitada" : `${sigIncludedInvoices} facturas`}) + Multi-establecimiento`,
      price,
      tipoPersona,
      vigenciaAnios,
    };
    setCart((prev) => [...prev, newItem]);
    setIsCheckoutOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 font-sans selection:bg-zinc-950 selection:text-white">
      {/* 1. NAVBAR MINIMALISTA + BOTÓN CARRITO */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          <div
            className="flex items-center gap-2.5 cursor-pointer"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            {systemConfig?.systemLogo ? (
              <img
                src={systemConfig.systemLogo}
                alt={brandName}
                className="h-8 w-auto max-w-[130px] object-contain"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-zinc-950 flex items-center justify-center text-white font-semibold text-sm">
                {brandName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex items-baseline gap-2">
              <span className="text-base font-semibold tracking-tight text-zinc-950">{brandName}</span>
              <span className="hidden sm:inline text-[11px] font-medium text-zinc-400">SRI Ecuador</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-600">
            <a href="#plataforma" className="hover:text-zinc-950 transition-colors">
              Plataforma
            </a>
            <a href="#precios" className="hover:text-zinc-950 transition-colors">
              Planes
            </a>
            <a href="#firma" className="hover:text-zinc-950 transition-colors">
              Firma + 1 Año
            </a>
            <a href="#faqs" className="hover:text-zinc-950 transition-colors">
              Preguntas
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="relative px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
              aria-label="Abrir carrito"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Carrito</span>
              {cart.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-zinc-950 text-white text-[10px] font-semibold tabular-nums">
                  {cart.length}
                </span>
              )}
            </button>
            <Link
              href="/auth?tab=login"
              className="px-3 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors"
            >
              Ingresar
            </Link>
            <a
              href="#precios"
              className="px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5"
            >
              <span>Comprar</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* 2. HERO EDITORIAL FINTECH */}
      <section className="bg-white border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-[11px] font-medium text-zinc-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Facturación electrónica homologada SRI Ecuador
            </div>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-950 leading-[1.08]">
              Facturación electrónica rápida, clara y lista para crecer con tus sucursales.
            </h1>

            <p className="text-base text-zinc-600 leading-relaxed max-w-xl">
              Compra tu plan o tu firma electrónica directamente en línea. Emite facturas autorizadas por el SRI en segundos y administra múltiples establecimientos desde una sola cuenta.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#precios"
                className="px-5 py-3 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-xl transition inline-flex items-center gap-2"
              >
                <span>Ver planes y comprar</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#firma"
                className="px-5 py-3 bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 text-xs font-medium rounded-xl transition inline-flex items-center gap-2"
              >
                <FileKey2 className="w-4 h-4 text-zinc-600" />
                <span>Firma Electrónica desde ${sigPrices.NATURAL[1].toFixed(2)}</span>
              </a>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-zinc-100 max-w-lg tabular-nums">
              <div>
                <p className="text-xl font-semibold text-zinc-950">&lt; 3 seg</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Autorización SRI</p>
              </div>
              <div>
                <p className="text-xl font-semibold text-zinc-950">${pricePerInvoice.toFixed(2)}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Por factura emitida</p>
              </div>
              <div>
                <p className="text-xl font-semibold text-zinc-950">1 Año</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Incluido con tu firma</p>
              </div>
            </div>
          </div>

          {/* Vista previa realística de comprobante SRI */}
          <div className="lg:col-span-5">
            <div className="bg-[#f8f9fa] border border-zinc-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div>
                  <p className="text-[11px] text-zinc-500 font-medium">Comprobante electrónico</p>
                  <p className="font-mono text-sm font-semibold text-zinc-950 tabular-nums mt-0.5">
                    002-001-000001482
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  Autorizado SRI
                </span>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Establecimiento</span>
                  <span className="font-medium text-zinc-900">002 · Sucursal Norte</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Cliente</span>
                  <span className="font-medium text-zinc-900">Comercial Andes S.A.</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-zinc-500">RUC / Cédula</span>
                  <span className="font-mono text-zinc-900">1191782341001</span>
                </div>
                <div className="pt-2.5 border-t border-zinc-100 flex justify-between items-baseline tabular-nums">
                  <span className="text-zinc-500">Total facturado</span>
                  <span className="text-lg font-semibold text-zinc-950">$148.35</span>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl px-4 py-3 flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">Entregado al cliente</span>
                <span className="font-medium text-zinc-900">RIDE PDF + XML · Correo enviado</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PLANES DE FACTURACIÓN CON COMPRA DIRECTA (ECOMMERCE) */}
      <section id="precios" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Tienda de Planes</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 mt-1">
              Elige tu plan y actívalo en minutos
            </h2>
            <p className="text-sm text-zinc-600 mt-2">
              Agrega al carrito y completa tu compra en 2 pasos sin trámites complicados.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedPlans.map((plan) => {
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
                    <span className="text-3xl font-semibold text-zinc-950 tracking-tight">
                      ${plan.price.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {plan.billingType === "PAY_PER_INVOICE"
                        ? "/ factura emitida"
                        : plan.isUnlimited
                        ? `/ ${plan.durationDays} días ilimitado`
                        : `/ ${plan.invoiceLimit} facturas`}
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-zinc-600">
                    {feats.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => addPlanToCart(plan)}
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                    plan.highlighted
                      ? "bg-zinc-950 hover:bg-zinc-800 text-white"
                      : "bg-white hover:bg-zinc-50 text-zinc-950 border border-zinc-300"
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>{plan.billingType === "PAY_PER_INVOICE" ? "Recargar y empezar" : `Comprar ${plan.name}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. SECCIÓN COMPLETA DE PRECIOS: FIRMA ELECTRÓNICA + 1 AÑO DE FACTURACIÓN INCLUIDO */}
      <section id="firma" className="bg-white border-y border-zinc-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                Incluye {sigIncludedMonths} meses de facturación electrónica (activación inmediata)
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
                Precios de Firma Electrónica (.p12) con Facturación Incluida
              </h2>
              <p className="text-sm text-zinc-600">
                Al adquirir tu firma electrónica recibes <strong>1 año completo de facturación</strong> (
                {sigIncludedInvoices <= 0 ? "facturas ilimitadas" : `${sigIncludedInvoices} comprobantes incluidos`}) + múltiples establecimientos, activado enseguida al aprobarse tu compra.
              </p>
            </div>

            {/* Selector Persona Natural / Jurídica */}
            <div className="inline-flex bg-zinc-100 p-1 rounded-xl border border-zinc-200 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setSigTab("NATURAL")}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  sigTab === "NATURAL" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Persona Natural
              </button>
              <button
                type="button"
                onClick={() => setSigTab("JURIDICA")}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  sigTab === "JURIDICA" ? "bg-white text-zinc-950 shadow-2xs" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Persona Jurídica (Empresa)
              </button>
            </div>
          </div>

          {/* 5 Tarjetas de Vigencia (1 a 5 Años) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {([1, 2, 3, 4, 5] as const).map((years) => {
              const price = sigPrices[sigTab][years];
              const isPopular = years === 5;
              return (
                <div
                  key={`${sigTab}-${years}`}
                  className={`rounded-2xl p-5 flex flex-col justify-between transition bg-white ${
                    isPopular ? "border-2 border-zinc-950 shadow-sm" : "border border-zinc-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-medium text-zinc-500">
                        {sigTab === "NATURAL" ? "Natural" : "Jurídica"}
                      </span>
                      {isPopular && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-950 text-white">
                          Mejor valor
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 mt-1">
                      {years} {years === 1 ? "Año" : "Años"}
                    </h3>

                    <div className="mt-4 pb-4 border-b border-zinc-100 flex items-baseline gap-1 tabular-nums">
                      <span className="text-2xl font-semibold text-zinc-950 tracking-tight">
                        ${price.toFixed(2)}
                      </span>
                      <span className="text-[11px] text-zinc-500">único</span>
                    </div>

                    <ul className="mt-4 space-y-2 text-[11px] text-zinc-600">
                      <li className="flex items-start gap-2 font-medium text-zinc-900">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>{sigIncludedMonths} meses facturación</strong> (
                          {sigIncludedInvoices <= 0 ? "ilimitada" : `${sigIncludedInvoices} fact.`})
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Activación inmediata</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Certificado .p12 SRI ({years} {years === 1 ? "año" : "años"})</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Multi-establecimiento</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => addSignatureToCart(sigTab, years)}
                    className={`mt-5 w-full py-2.5 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      isPopular
                        ? "bg-zinc-950 hover:bg-zinc-800 text-white"
                        : "bg-white hover:bg-zinc-50 text-zinc-950 border border-zinc-300"
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Comprar</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. CAPACIDADES DE LA PLATAFORMA */}
      <section id="plataforma" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-10">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Plataforma</p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 mt-1">
            Todo lo que necesitas para operar sin fricción ante el SRI
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Building2,
              title: "Múltiples establecimientos",
              desc: "Configura matriz y sucursales (001, 002, 003...) con su propio logo, dirección y régimen bajo el mismo RUC y firma .p12.",
            },
            {
              icon: ShoppingBag,
              title: "Punto de venta POS",
              desc: "Cobra en segundos con buscador de productos, lector de código de barras, formas de pago SRI y descarga inmediata del RIDE.",
            },
            {
              icon: Store,
              title: "Cajas y usuarios delegados",
              desc: "Crea puntos de emisión independientes por cajero con control de secuenciales y trazabilidad por sucursal.",
            },
            {
              icon: FileCheck2,
              title: "Firma XAdES-BES nativa",
              desc: "Sube tu archivo .p12 una sola vez. Firmamos, enviamos, autorizamos y respaldamos cada XML y PDF automáticamente.",
            },
            {
              icon: Code2,
              title: "API REST e integraciones",
              desc: "Conecta WooCommerce, Shopify o tu propio sistema administrativo mediante API Key segura.",
            },
            {
              icon: Zap,
              title: "Reportes y exportación",
              desc: "Descarga tus reportes contables en Excel/CSV listos para declaración mensual y envía comprobantes por correo al instante.",
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-900">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-zinc-950">{item.title}</h3>
                <p className="text-xs text-zinc-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. PREGUNTAS FRECUENTES */}
      <section id="faqs" className="max-w-3xl mx-auto px-5 sm:px-6 pb-20 space-y-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Preguntas frecuentes</p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 mt-1">
            Respuestas claras antes de comprar
          </h2>
        </div>

        <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-2xl bg-white overflow-hidden">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-zinc-50 transition cursor-pointer"
                >
                  <span className="text-sm font-medium text-zinc-950">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && <div className="px-5 pb-4 text-xs text-zinc-600 leading-relaxed">{item.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="bg-white border-t border-zinc-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-900">{brandName}</span>
            <span>·</span>
            <span>Facturación Electrónica SRI Ecuador</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-zinc-950 font-medium"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              Soporte WhatsApp
            </a>
            <Link href="/auth?tab=login" className="hover:text-zinc-950 font-medium">
              Acceso clientes
            </Link>
          </div>
        </div>
      </footer>

      {/* DRAWER DE CARRITO Y CHECKOUT ECOMMERCE */}
      <EcommerceCheckoutDrawer
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cart={cart}
        onRemoveItem={(uid) => setCart((prev) => prev.filter((i) => i.uid !== uid))}
        onUpdateTopupAmount={(uid, amount) =>
          setCart((prev) => prev.map((i) => (i.uid === uid ? { ...i, amount, price: amount } : i)))
        }
        onClearCart={() => setCart([])}
        whatsappNumber={whatsappNumber}
        brandName={brandName}
      />
    </div>
  );
}
