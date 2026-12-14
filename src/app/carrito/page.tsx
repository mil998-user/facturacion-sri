"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Trash2, ArrowRight, ShieldCheck, ArrowLeft } from "lucide-react";
import { StoreHeader } from "@/components/StoreHeader";
import { useCart } from "@/context/CartContext";

export default function CarritoPage() {
  const { cart, total, removeItem, updateTopupAmount, clearCart } = useCart();

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 flex flex-col">
      <StoreHeader activePath="carrito" />

      <main className="max-w-5xl w-full mx-auto px-5 sm:px-6 py-12 flex-1 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
          <div>
            <Link
              href="/tienda"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Seguir viendo servicios
            </Link>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
              Tu carrito de compra
            </h1>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-zinc-500 hover:text-red-600 cursor-pointer"
            >
              Vaciar carrito
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-14 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-950">Tu carrito está vacío</h2>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
                Explora nuestros planes de facturación SRI o adquiere tu Firma Electrónica con 1 año incluido.
              </p>
            </div>
            <Link
              href="/tienda"
              className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-5 py-2.5 rounded-xl transition"
            >
              Ir a la tienda <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Lista de ítems */}
            <div className="lg:col-span-8 space-y-3">
              {cart.map((item) => {
                const itemPrice = item.kind === "TOPUP" ? item.amount || item.price : item.price;
                return (
                  <div
                    key={item.uid}
                    className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                          {item.kind === "SIGNATURE"
                            ? "Firma Electrónica + 1 Año"
                            : item.kind === "TOPUP"
                            ? "Recarga Billetera"
                            : "Plan de Facturación"}
                        </span>
                        <h3 className="text-base font-semibold text-zinc-950 mt-0.5">{item.title}</h3>
                        <p className="text-xs text-zinc-500 mt-1">{item.subtitle}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-semibold text-zinc-950 tabular-nums">${itemPrice.toFixed(2)}</p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.uid)}
                          className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Quitar
                        </button>
                      </div>
                    </div>

                    {item.kind === "TOPUP" && (
                      <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-600">Elige monto de recarga:</span>
                        <div className="flex items-center gap-1.5">
                          {[5, 10, 20, 50, 100].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => updateTopupAmount(item.uid, amt)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums border cursor-pointer transition ${
                                itemPrice === amt
                                  ? "bg-zinc-950 text-white border-zinc-950"
                                  : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400"
                              }`}
                            >
                              ${amt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Resumen lateral */}
            <aside className="lg:col-span-4 bg-white rounded-2xl border border-zinc-200 p-6 space-y-5 sticky top-24">
              <h2 className="text-sm font-semibold text-zinc-950">Resumen del pedido</h2>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Servicios ({cart.length})</span>
                  <span className="tabular-nums font-medium">${total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Activación</span>
                  <span className="text-emerald-700 font-medium">Inmediata al aprobar</span>
                </div>
                <div className="pt-3 border-t border-zinc-200 flex justify-between items-baseline text-sm font-semibold text-zinc-950">
                  <span>Total</span>
                  <span className="text-xl tabular-nums">${total.toFixed(2)} USD</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition"
              >
                <span>Continuar al checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Pago verificado con soporte directo
              </p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
