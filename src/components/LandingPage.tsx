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
  Store,
  Zap,
} from "lucide-react";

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
    signaturePriceJuridica1Y?: number;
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
    q: "¿Cuánto tarda en autorizarse una factura con el SRI?",
    a: "El firmado XAdES-BES con tu certificado .p12, envío al Web Service del SRI y generación del RIDE en PDF + XML toma menos de 3 segundos en condiciones normales.",
  },
  {
    q: "¿Qué diferencia hay entre Pago por Factura y el Plan Pro de $30?",
    a: "En Pago por Factura pagas exactamente $0.10 por cada comprobante emitido sin caducidad de saldo (1 establecimiento). Con el Plan Pro ($30) obtienes 200 facturas acumulables, múltiples establecimientos/sucursales, soporte técnico prioritario, actualizaciones SRI y acceso a API.",
  },
  {
    q: "¿Cómo funciona la compra de Firma Electrónica con 1 año incluido?",
    a: "Solicitas tu firma electrónica (Persona Natural o Jurídica, por 1, 2 o 3 años) desde tu cuenta. Apenas se aprueba tu compra, tu facturación electrónica se activa de inmediato por 12 meses completos junto con múltiples establecimientos.",
  },
  {
    q: "¿Puedo manejar varias sucursales o establecimientos con el mismo RUC?",
    a: "Sí. Puedes registrar cada establecimiento (001, 002, 003...) con su propia dirección tributaria, puntos de emisión y secuenciales independientes. Al iniciar sesión eliges en qué sucursal trabajar.",
  },
  {
    q: "¿Puedo conectar mi tienda online o sistema propio?",
    a: "Sí. Incluimos API REST con autenticación por API Key para emitir facturas automáticamente desde WooCommerce, Shopify, aplicaciones móviles o ERPs.",
  },
];

export default function LandingPage({ systemConfig }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [plans, setPlans] = useState<PublicPlan[]>([]);

  const brandName = systemConfig?.systemName || "Lojafac";
  const pricePerInvoice = systemConfig?.pricePerInvoice ?? 0.1;
  const packagePrice = systemConfig?.monthlyPlanFee ?? 30.0;
  const packageInvoices = systemConfig?.packagePlanInvoices ?? 200;
  const sigNatural1Y = systemConfig?.signaturePriceNatural1Y ?? 25.0;
  const sigJuridica1Y = systemConfig?.signaturePriceJuridica1Y ?? 35.0;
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

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 font-sans selection:bg-zinc-950 selection:text-white">
      {/* 1. NAVBAR MINIMALISTA */}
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
              Firma Electrónica
            </a>
            <a href="#faqs" className="hover:text-zinc-950 transition-colors">
              Preguntas
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth?tab=login"
              className="px-3.5 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/auth?tab=register"
              className="px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5"
            >
              <span>Crear cuenta</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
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
              Emite facturas autorizadas por el SRI en segundos, administra múltiples establecimientos con sus propios puntos de emisión y obtén tu firma electrónica con 1 año de facturación incluido.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/auth?tab=register"
                className="px-5 py-3 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-xl transition inline-flex items-center gap-2"
              >
                <span>Empezar ahora</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#precios"
                className="px-5 py-3 bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 text-xs font-medium rounded-xl transition"
              >
                Ver planes desde ${pricePerInvoice.toFixed(2)}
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
                <p className="text-xl font-semibold text-zinc-950">Multi-local</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Sucursales y cajas</p>
              </div>
            </div>
          </div>

          {/* Tarjeta realística de Comprobante Autorizado (en vez de ilustraciones genéricas) */}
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

      {/* 3. CAPACIDADES DE LA PLATAFORMA */}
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
              desc: "Configura matriz y sucursales (001, 002, 003...) con su propia dirección tributaria. Al iniciar sesión eliges en qué local facturar.",
            },
            {
              icon: ShoppingBag,
              title: "Punto de venta POS",
              desc: "Cobra en segundos con buscador de productos, lector de código de barras, formas de pago SRI y descarga inmediata del RIDE.",
            },
            {
              icon: Store,
              title: "Cajas y usuarios delegados",
              desc: "Crea puntos de emisión independientes por cajero con control de secuenciales y trazabilidad por punto de venta.",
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

      {/* 4. PLANES Y PRECIOS DINÁMICOS */}
      <section id="precios" className="bg-white border-y border-zinc-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Tarifas transparentes</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 mt-1">
              Elige el plan que se adapta a tu volumen
            </h2>
            <p className="text-sm text-zinc-600 mt-2">
              Empieza pagando $0.10 por factura o ahorra con paquetes que incluyen múltiples establecimientos y soporte prioritario.
            </p>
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
                          ? "/ factura"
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

                  <Link
                    href="/auth?tab=register"
                    className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-medium text-center transition ${
                      plan.highlighted
                        ? "bg-zinc-950 hover:bg-zinc-800 text-white"
                        : "bg-white hover:bg-zinc-50 text-zinc-950 border border-zinc-300"
                    }`}
                  >
                    Comenzar con {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>

          {/* 5. BANNER FIRMA ELECTRÓNICA + 1 AÑO INCLUIDO */}
          <div
            id="firma"
            className="rounded-2xl border border-zinc-200 bg-[#f8f9fa] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                Incluye {sigIncludedMonths} meses de facturación electrónica
              </div>
              <h3 className="text-xl font-semibold text-zinc-950 tracking-tight flex items-center gap-2">
                <FileKey2 className="w-5 h-5 text-zinc-700" />
                ¿No tienes Firma Electrónica (.p12)? Adquiérela aquí
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                Tramita tu firma electrónica para Persona Natural (desde <strong>${sigNatural1Y.toFixed(2)}</strong>) o Persona Jurídica (desde{" "}
                <strong>${sigJuridica1Y.toFixed(2)}</strong>). Al aprobarse tu compra se activa de inmediato{" "}
                <strong>1 año completo de facturación</strong> ({sigIncludedInvoices <= 0 ? "ilimitada" : `${sigIncludedInvoices} comprobantes incluidos`}) con múltiples establecimientos.
              </p>
            </div>
            <Link
              href="/auth?tab=register"
              className="px-5 py-3 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-xl transition inline-flex items-center justify-center gap-2 shrink-0"
            >
              <span>Solicitar firma electrónica</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. PREGUNTAS FRECUENTES */}
      <section id="faqs" className="max-w-3xl mx-auto px-5 sm:px-6 py-20 space-y-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Preguntas frecuentes</p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 mt-1">
            Respuestas claras antes de empezar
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
    </div>
  );
}
