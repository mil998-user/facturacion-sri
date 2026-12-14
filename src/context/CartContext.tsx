"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface CartItem {
  uid: string;
  kind: "PLAN" | "TOPUP" | "SIGNATURE";
  title: string;
  subtitle: string;
  price: number;
  planId?: number;
  amount?: number;
  tipoPersona?: "NATURAL" | "JURIDICA";
  vigenciaAnios?: 1 | 2 | 3 | 4 | 5;
}

interface CartContextValue {
  cart: CartItem[];
  total: number;
  itemCount: number;
  hasSignatureInCart: boolean;
  addItem: (item: CartItem) => void;
  removeItem: (uid: string) => void;
  updateTopupAmount: (uid: string, amount: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "lojafac_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart, hydrated]);

  const addItem = (item: CartItem) => {
    setCart((prev) => [...prev, item]);
  };

  const removeItem = (uid: string) => {
    setCart((prev) => prev.filter((i) => i.uid !== uid));
  };

  const updateTopupAmount = (uid: string, amount: number) => {
    setCart((prev) =>
      prev.map((i) => (i.uid === uid ? { ...i, amount, price: amount } : i))
    );
  };

  const clearCart = () => setCart([]);

  const total = cart.reduce(
    (sum, item) => sum + (item.kind === "TOPUP" ? item.amount || item.price : item.price),
    0
  );

  const hasSignatureInCart = cart.some((i) => i.kind === "SIGNATURE");

  return (
    <CartContext.Provider
      value={{
        cart,
        total,
        itemCount: cart.length,
        hasSignatureInCart,
        addItem,
        removeItem,
        updateTopupAmount,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart debe utilizarse dentro de CartProvider");
  }
  return ctx;
}
