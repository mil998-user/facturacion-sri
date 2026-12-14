"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle, ArrowRight } from "lucide-react";
import { StoreHeader } from "@/components/StoreHeader";

export default function ConfirmacionPage() {
  const [order, setOrder] = useState<any>(null);
  const [whatsappNumber, setWhatsappNumber] = useState("593999999999");
  const [brandName, setBrandName] = useState("Lojafac");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lojafac_last_order");
      if (raw) setOrder(JSON.parse(raw));
    } catch {
      // ignore
    }

    fetch("/api/system-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          if (d.adminWhatsapp) setWhatsappNumber(String(d.adminWhatsapp).replace(/\D/g, ""));
          if (d.systemName) setBrandName(d.systemName);
        }
      })
      .catch(() => {});
  }, []);

  const whatsappUrl = order
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hola ${brandName}, acabo de completar el pedido #${order.orderCode} por $${Number(order.total).toFixed(2)} (${order.itemsSummary}). RUC: ${order.ruc}. Ref: ${order.referencia}.`
      )}`
    : `https://wa.me/${whatsappNumber}`;

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 flex flex-col">
      <StoreHeader />

      <main className="max-w-xl w-full mx-auto px-5 py-16 flex-1">
        <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
              {order ? `Pedido confirmado · #${order.orderCode}` : "Pedido registrado"}
            </p>
            <h1 className="text-2xl font-semibold text-zinc-950 mt-1">¡Gracias por tu compra!</h1>
            <p className="text-xs text-zinc-600 mt-2 leading-relaxed">
              {order?.isNewAccount
                ? `Creamos tu cuenta automáticamente con el RUC ${order.ruc}. Apenas verifiquemos tu transferencia, tu servicio se activará de inmediato.`
                : "Hemos recibido tu comprobante y documentos. Apenas verifiquemos tu pago, tu servicio quedará activo al instante."}
            </p>
          </div>

          {order && (
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-500">Número de orden</span>
                <span className="font-mono font-semibold text-zinc-950">#{order.orderCode}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-zinc-500">Servicios</span>
                <span className="font-medium text-zinc-900 text-right">{order.itemsSummary}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 font-semibold text-zinc-950">
                <span>Total reportado</span>
                <span className="tabular-nums">${Number(order.total).toFixed(2)} USD</span>
              </div>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              Notificar por WhatsApp (Activación más rápida)
            </a>
            <Link
              href="/auth?tab=login"
              className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition"
            >
              <span>Iniciar sesión en mi cuenta</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
