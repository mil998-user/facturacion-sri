"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingCart, ArrowRight } from "lucide-react";
import { useCart } from "@/context/CartContext";

interface Props {
  activePath?: "tienda" | "carrito" | "checkout";
}

export function StoreHeader({ activePath }: Props) {
  const { itemCount } = useCart();
  const [brand, setBrand] = useState<{ name: string; logo?: string | null }>({ name: "Lojafac" });

  useEffect(() => {
    fetch("/api/system-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setBrand({ name: d.systemName || "Lojafac", logo: d.systemLogo });
      })
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-zinc-200">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5">
          {brand.logo ? (
            <img src={brand.logo} alt={brand.name} className="h-8 w-auto max-w-[130px] object-contain" />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-zinc-950 flex items-center justify-center text-white font-semibold text-sm">
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-tight text-zinc-950">{brand.name}</span>
            <span className="hidden sm:inline text-[11px] font-medium text-zinc-400">SRI Ecuador</span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-600">
          <Link href="/" className="hover:text-zinc-950 transition">
            Inicio
          </Link>
          <Link
            href="/tienda"
            className={activePath === "tienda" ? "text-zinc-950 font-semibold" : "hover:text-zinc-950 transition"}
          >
            Tienda
          </Link>
          <Link
            href="/carrito"
            className={activePath === "carrito" ? "text-zinc-950 font-semibold" : "hover:text-zinc-950 transition"}
          >
            Carrito
          </Link>
          <Link
            href="/checkout"
            className={activePath === "checkout" ? "text-zinc-950 font-semibold" : "hover:text-zinc-950 transition"}
          >
            Checkout
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/carrito"
            className="px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 transition"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Carrito</span>
            {itemCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-zinc-950 text-white text-[10px] font-semibold tabular-nums">
                {itemCount}
              </span>
            )}
          </Link>
          <Link
            href="/auth?tab=login"
            className="px-3.5 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition"
          >
            <span>Ingresar</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
