"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ShoppingCart,
  Store,
  Search,
  Barcode,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  UserCheck,
  X,
  Banknote,
  Building2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
  Percent,
  Package,
  Keyboard,
} from "lucide-react";
import type { EmissionPoint } from "@/components/EmissionPointsTab";

export interface PosProduct {
  id: number;
  nombre: string;
  codigoPrincipal: string;
  descripcion: string | null;
  precio: number;
  iva: number;
  imagen?: string | null;
}

export interface PosClient {
  id: number;
  nombres: string;
  tipoIdentificacion: string;
  identificacion: string;
  direccion: string;
  mail: string;
  celular: string;
  telefono?: string;
}

export interface PosCartItem {
  product: PosProduct;
  cantidad: number;
  descuento?: number;
  isDynamic?: boolean;
}

interface HeldTicket {
  id: string;
  savedAt: string;
  clientId: string;
  clientLabel: string;
  formaPago: string;
  items: PosCartItem[];
  total: number;
}

export interface PosClientPrefill {
  identificacion?: string;
  nombres?: string;
}

interface PosTabProps {
  issuerKey: string;
  products: PosProduct[];
  clients: PosClient[];
  posCart: PosCartItem[];
  setPOSCart: React.Dispatch<React.SetStateAction<PosCartItem[]>>;
  selectedClientId: string;
  onSelectClientId: (clientId: string) => void;
  userRole: "ADMIN" | "OPERATOR";
  emissionPoints: EmissionPoint[];
  selectedEmissionPointId: number | null;
  onSelectEmissionPointId: (id: number) => void;
  operatorEmissionPoint: EmissionPoint | null;
  onOpenNewClient: (prefill?: PosClientPrefill) => void;
  onOpenFreeProduct: () => void;
  onCheckout: (options: {
    quickClientRuc?: string;
    formaPago: string;
    clientId?: string;
  }) => Promise<void> | void;
}

const PAYMENT_METHODS = [
  { code: "01", label: "Efectivo", short: "Efectivo", icon: Banknote },
  { code: "20", label: "Transferencia", short: "Transf.", icon: Building2 },
  { code: "16", label: "Tarjeta Débito", short: "Débito", icon: CreditCard },
  { code: "19", label: "Tarjeta Crédito", short: "Crédito", icon: CreditCard },
] as const;

const QUICK_BILLS = [5, 10, 20, 50];

export default function PosTab({
  issuerKey,
  products,
  clients,
  posCart,
  setPOSCart,
  selectedClientId,
  onSelectClientId,
  userRole,
  emissionPoints,
  selectedEmissionPointId,
  onSelectEmissionPointId,
  operatorEmissionPoint,
  onOpenNewClient,
  onOpenFreeProduct,
  onCheckout,
}: PosTabProps) {
  const [posCategory, setPosCategory] = useState<string>("TODOS");
  const [mobilePosView, setMobilePosView] = useState<"products" | "cart">("products");
  const [productQuery, setProductQuery] = useState("");
  const [barcodeFeedback, setBarcodeFeedback] = useState<string | null>(null);

  // Buscador inteligente de clientes
  const [clientQuery, setClientQuery] = useState("");
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [highlightedClientIdx, setHighlightedClientIdx] = useState(0);

  // Pago y cambio
  const [formaPago, setFormaPago] = useState<string>("01");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [showDiscountInputs, setShowDiscountInputs] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Tickets en espera (localStorage por empresa)
  const heldStorageKey = `lojafac_pos_held_${issuerKey}`;
  const [heldTickets, setHeldTickets] = useState<HeldTicket[]>([]);
  const [showHeldModal, setShowHeldModal] = useState(false);

  const productSearchRef = useRef<HTMLInputElement>(null);
  const clientSearchRef = useRef<HTMLInputElement>(null);
  const clientBoxRef = useRef<HTMLDivElement>(null);

  // Cargar tickets en espera al cambiar de empresa
  useEffect(() => {
    try {
      const raw = localStorage.getItem(heldStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHeldTickets(parsed);
      } else {
        setHeldTickets([]);
      }
    } catch {
      setHeldTickets([]);
    }
  }, [heldStorageKey]);

  const persistHeldTickets = (next: HeldTicket[]) => {
    setHeldTickets(next);
    try {
      localStorage.setItem(heldStorageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  // Cerrar dropdown de clientes al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (clientBoxRef.current && !clientBoxRef.current.contains(e.target as Node)) {
        setClientDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Categorías dinámicas
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.descripcion && p.descripcion.startsWith("CAT:")) {
        set.add(p.descripcion.replace("CAT:", "").trim().toUpperCase());
      }
    });
    return ["TODOS", ...Array.from(set)];
  }, [products]);

  // Filtrado de productos en tiempo real (categoría + búsqueda)
  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        posCategory === "TODOS" ||
        (p.descripcion &&
          p.descripcion.replace("CAT:", "").trim().toUpperCase() === posCategory);
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.codigoPrincipal.toLowerCase().includes(q) ||
        (p.descripcion || "").toLowerCase().includes(q)
      );
    });
  }, [products, posCategory, productQuery]);

  // Mapa rápido de cantidades en carrito por product.id
  const cartQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    posCart.forEach((item) => {
      map.set(item.product.id, (map.get(item.product.id) || 0) + item.cantidad);
    });
    return map;
  }, [posCart]);

  // Cliente seleccionado actual
  const selectedClient = useMemo(() => {
    if (!selectedClientId) return null;
    return clients.find((c) => String(c.id) === String(selectedClientId)) || null;
  }, [clients, selectedClientId]);

  // Filtrado inteligente de clientes
  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const list = clients.filter((c) => c.identificacion !== "9999999999999");
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (c) =>
          c.identificacion.toLowerCase().includes(q) ||
          c.nombres.toLowerCase().includes(q) ||
          (c.mail || "").toLowerCase().includes(q) ||
          (c.celular || "").toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [clients, clientQuery]);

  // Totales del carrito (con descuentos por ítem)
  const totals = useMemo(() => {
    let subtotal0 = 0;
    let subtotalIva = 0;
    let valorIva = 0;
    let totalDescuento = 0;
    let itemCount = 0;

    posCart.forEach((item) => {
      const qty = Math.max(0, Number(item.cantidad) || 0);
      const bruto = item.product.precio * qty;
      const desc = Math.min(bruto, Math.max(0, Number(item.descuento) || 0));
      const base = Math.max(0, bruto - desc);
      totalDescuento += desc;
      itemCount += qty;
      if (!item.product.iva || item.product.iva === 0) {
        subtotal0 += base;
      } else {
        subtotalIva += base;
        valorIva += base * (item.product.iva / 100);
      }
    });

    const total = subtotal0 + subtotalIva + valorIva;
    return { subtotal0, subtotalIva, valorIva, totalDescuento, total, itemCount };
  }, [posCart]);

  const isConsumidorFinal =
    !selectedClient ||
    selectedClient.tipoIdentificacion === "07" ||
    selectedClient.identificacion === "9999999999999";

  const exceedsConsumidorFinalLimit = isConsumidorFinal && totals.total > 50.0;

  // Operaciones del carrito
  const addToCart = (product: PosProduct) => {
    setPOSCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, cantidad: Number((item.cantidad + 1).toFixed(3)) }
            : item
        );
      }
      return [...prev, { product, cantidad: 1, descuento: 0 }];
    });
  };

  const updateCartQty = (productId: number, delta: number) => {
    setPOSCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, cantidad: Number((item.cantidad + delta).toFixed(3)) }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const setExactCartQty = (productId: number, rawVal: string) => {
    const parsed = parseFloat(rawVal);
    if (isNaN(parsed) || parsed <= 0) return;
    setPOSCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, cantidad: parsed } : item
      )
    );
  };

  const setItemDiscount = (productId: number, rawVal: string) => {
    const parsed = rawVal === "" ? 0 : Math.max(0, parseFloat(rawVal) || 0);
    setPOSCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const maxDesc = item.product.precio * item.cantidad;
        return { ...item, descuento: Math.min(maxDesc, parsed) };
      })
    );
  };

  const removeFromCart = (productId: number) => {
    setPOSCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Enter en buscador de productos / pistola código de barras
  const handleProductSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = productQuery.trim();
    if (!q) return;

    const exact = products.find(
      (p) => p.codigoPrincipal.toLowerCase() === q.toLowerCase()
    );
    if (exact) {
      addToCart(exact);
      setProductQuery("");
      setBarcodeFeedback(`Agregado: ${exact.nombre}`);
      setTimeout(() => setBarcodeFeedback(null), 1800);
      return;
    }

    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setProductQuery("");
      setBarcodeFeedback(`Agregado: ${filteredProducts[0].nombre}`);
      setTimeout(() => setBarcodeFeedback(null), 1800);
      return;
    }

    if (filteredProducts.length === 0) {
      setBarcodeFeedback(`Sin coincidencias para "${q}"`);
      setTimeout(() => setBarcodeFeedback(null), 2200);
    }
  };

  // Teclado en buscador de clientes
  const handleClientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!clientDropdownOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        setClientDropdownOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedClientIdx((prev) =>
        filteredClients.length === 0 ? 0 : (prev + 1) % filteredClients.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedClientIdx((prev) =>
        filteredClients.length === 0
          ? 0
          : (prev - 1 + filteredClients.length) % filteredClients.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredClients[highlightedClientIdx]) {
        const c = filteredClients[highlightedClientIdx];
        onSelectClientId(String(c.id));
        setClientQuery("");
        setClientDropdownOpen(false);
      }
    } else if (e.key === "Escape") {
      setClientDropdownOpen(false);
    }
  };

  // Pausar ticket actual
  const handlePauseTicket = () => {
    if (posCart.length === 0) return;
    const ticket: HeldTicket = {
      id: `${Date.now()}`,
      savedAt: new Date().toLocaleTimeString("es-EC", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      clientId: selectedClientId,
      clientLabel: selectedClient ? selectedClient.nombres : "Consumidor Final",
      formaPago,
      items: posCart,
      total: totals.total,
    };
    const next = [ticket, ...heldTickets].slice(0, 5);
    persistHeldTickets(next);
    setPOSCart([]);
    setCashReceived("");
    onSelectClientId("");
  };

  const handleRestoreTicket = (ticket: HeldTicket) => {
    setPOSCart(ticket.items);
    onSelectClientId(ticket.clientId || "");
    setFormaPago(ticket.formaPago || "01");
    persistHeldTickets(heldTickets.filter((t) => t.id !== ticket.id));
    setShowHeldModal(false);
    setMobilePosView("cart");
  };

  const handleDeleteHeldTicket = (id: string) => {
    persistHeldTickets(heldTickets.filter((t) => t.id !== id));
  };

  // Acción principal de cobro
  const triggerPrimaryCheckout = async () => {
    if (posCart.length === 0 || submitting) return;
    if (exceedsConsumidorFinalLimit) {
      setMobilePosView("cart");
      setClientDropdownOpen(true);
      setTimeout(() => clientSearchRef.current?.focus(), 50);
      return;
    }

    setSubmitting(true);
    try {
      if (isConsumidorFinal) {
        await onCheckout({
          quickClientRuc: "9999999999999",
          formaPago,
        });
      } else {
        await onCheckout({
          clientId: String(selectedClient!.id),
          formaPago,
        });
      }
      setCashReceived("");
    } finally {
      setSubmitting(false);
    }
  };

  // Atajos de teclado F2 / F4 / F9
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        productSearchRef.current?.focus();
      } else if (e.key === "F4") {
        e.preventDefault();
        setClientDropdownOpen(true);
        clientSearchRef.current?.focus();
      } else if (e.key === "F9") {
        e.preventDefault();
        triggerPrimaryCheckout();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Abrir registro de cliente prellenado desde búsqueda
  const handleQuickCreateClient = () => {
    const q = clientQuery.trim();
    const isNumeric = /^\d{6,13}$/.test(q);
    onOpenNewClient(
      q
        ? isNumeric
          ? { identificacion: q }
          : { nombres: q.toUpperCase() }
        : undefined
    );
    setClientDropdownOpen(false);
  };

  const cashNumeric = parseFloat(cashReceived) || 0;
  const changeAmount = cashNumeric - totals.total;

  return (
    <div className="space-y-3 lg:space-y-0 animate-fade-in">
      {/* Switcher móvil Productos / Ticket de Caja */}
      <div className="lg:hidden grid grid-cols-2 gap-2 bg-white border border-zinc-200 p-1.5 rounded-2xl shadow-2xs">
        <button
          type="button"
          onClick={() => setMobilePosView("products")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
            mobilePosView === "products"
              ? "bg-zinc-950 text-white shadow-xs"
              : "text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          Productos ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePosView("cart")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 tabular-nums ${
            mobilePosView === "cart"
              ? "bg-emerald-700 text-white shadow-xs"
              : posCart.length > 0
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          <span>
            Caja ({totals.itemCount}) · ${totals.total.toFixed(2)}
          </span>
        </button>
      </div>

      <div className="h-auto lg:h-[calc(100vh-170px)] grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        {/* COLUMNA IZQUIERDA: CATÁLOGO DE PRODUCTOS (7 cols en desktop) */}
        <div
          className={`lg:col-span-7 ${
            mobilePosView === "products" ? "flex" : "hidden lg:flex"
          } flex-col min-h-[440px] lg:h-full bg-white border border-zinc-200 rounded-2xl shadow-2xs p-4 sm:p-5 overflow-hidden`}
        >
          {/* Barra superior: Punto de Emisión + Tickets en Espera + Atajos */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="h-7 w-7 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
                <Store className="h-4 w-4" />
              </div>
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
                Caja SRI:
              </span>
              {userRole === "ADMIN" ? (
                <select
                  value={selectedEmissionPointId || ""}
                  onChange={(e) => onSelectEmissionPointId(parseInt(e.target.value, 10))}
                  className="px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-bold text-zinc-900 focus:outline-none focus:border-zinc-900 cursor-pointer"
                >
                  {emissionPoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.establecimiento}-{ep.puntoEmision} · {ep.nombre}{" "}
                      {!ep.activo ? "(Inactivo)" : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="px-2.5 py-1 bg-zinc-100 border border-zinc-200 rounded-lg font-mono text-xs font-bold text-zinc-900">
                  {operatorEmissionPoint?.establecimiento || "001"}-
                  {operatorEmissionPoint?.puntoEmision || "001"} (
                  {operatorEmissionPoint?.nombre || "Caja Asignada"})
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {heldTickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHeldModal((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>En espera ({heldTickets.length})</span>
                </button>
              )}
              <span
                className="hidden xl:inline-flex items-center gap-1 text-[11px] text-zinc-400 font-medium"
                title="Atajos de teclado en caja"
              >
                <Keyboard className="h-3.5 w-3.5" />
                F2 Producto · F4 Cliente · F9 Cobrar
              </span>
            </div>
          </div>

          {/* Panel desplegable de Tickets en Espera */}
          {showHeldModal && heldTickets.length > 0 && (
            <div className="mb-3 p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">
                  Tickets pausados ({heldTickets.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowHeldModal(false)}
                  className="text-amber-700 hover:text-amber-950 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {heldTickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-white border border-amber-200/80 rounded-lg px-3 py-2 gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {t.clientLabel}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        {t.savedAt} · {t.items.length} ítem(s) · ${t.total.toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestoreTicket(t)}
                        className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded-md text-[11px] font-bold cursor-pointer"
                      >
                        Retomar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHeldTicket(t.id)}
                        className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                        title="Descartar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Buscador en vivo de productos / código de barras + Producto Rápido */}
          <form onSubmit={handleProductSearchSubmit} className="flex flex-col sm:flex-row gap-2 mb-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Barcode className="h-4 w-4 text-zinc-400" />
              </div>
              <input
                ref={productSearchRef}
                type="text"
                placeholder="Buscar producto por nombre o escanear código de barras (F2)..."
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                className="block w-full pl-9 pr-8 py-2.5 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 text-sm transition"
              />
              {productQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setProductQuery("");
                    productSearchRef.current?.focus();
                  }}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenFreeProduct}
              className="bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Producto Rápido</span>
            </button>
          </form>

          {barcodeFeedback && (
            <div className="mb-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              {barcodeFeedback}
            </div>
          )}

          {/* Filtros de categoría */}
          {categories.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPosCategory(cat)}
                  className={`text-[11px] font-bold rounded-lg px-3 py-1.5 border transition shrink-0 uppercase cursor-pointer ${
                    posCategory === cat
                      ? "bg-zinc-950 border-zinc-950 text-white"
                      : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Grilla de productos */}
          <div className="flex-1 overflow-y-auto pr-0.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {filteredProducts.map((prod) => {
                const qtyInCart = cartQtyMap.get(prod.id) || 0;
                const finalPrice = prod.precio * (1 + (prod.iva || 0) / 100);
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => addToCart(prod)}
                    className={`relative bg-white border rounded-xl p-3 text-left transition-all active:scale-[0.98] flex flex-col justify-between min-h-[116px] cursor-pointer ${
                      qtyInCart > 0
                        ? "border-emerald-500 ring-1 ring-emerald-500/20 bg-emerald-50/20"
                        : "border-zinc-200 hover:border-zinc-400 hover:shadow-xs"
                    }`}
                  >
                    {qtyInCart > 0 && (
                      <span className="absolute -top-2 -right-2 min-w-[24px] h-6 px-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-black flex items-center justify-center shadow-sm tabular-nums">
                        ×{qtyInCart}
                      </span>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono font-bold text-zinc-500 bg-zinc-100 rounded px-1.5 py-0.5 truncate max-w-[75%]">
                          {prod.codigoPrincipal}
                        </span>
                        <span className="text-[10px] font-semibold text-zinc-400 shrink-0">
                          IVA {prod.iva}%
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-zinc-900 line-clamp-2 uppercase leading-snug pt-0.5">
                        {prod.nombre}
                      </h4>
                    </div>

                    <div className="flex items-end justify-between mt-2 pt-2 border-t border-zinc-100 w-full">
                      <span className="text-[10px] text-zinc-400 tabular-nums">
                        Base ${prod.precio.toFixed(2)}
                      </span>
                      <span className="text-sm font-black text-zinc-950 tabular-nums">
                        ${finalPrice.toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}

              {filteredProducts.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-16 text-center text-zinc-400">
                  <Package className="h-8 w-8 mb-2 text-zinc-300" />
                  <p className="text-xs font-semibold text-zinc-600">
                    {products.length === 0
                      ? "No hay productos en el catálogo."
                      : `No se encontraron productos para "${productQuery}".`}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenFreeProduct}
                    className="mt-3 px-3 py-1.5 bg-zinc-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    + Agregar Producto Rápido
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: CLIENTE + CARRITO + COBRO (5 cols en desktop) */}
        <div
          className={`lg:col-span-5 ${
            mobilePosView === "cart" ? "flex" : "hidden lg:flex"
          } flex-col min-h-[480px] lg:h-full bg-white border border-zinc-200 rounded-2xl shadow-2xs p-4 sm:p-5 overflow-hidden`}
        >
          {/* 1. BUSCADOR INTELIGENTE DE CLIENTE */}
          <div ref={clientBoxRef} className="pb-3 mb-3 border-b border-zinc-100 relative">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
                Cliente de la Factura (F4)
              </label>
              <button
                type="button"
                onClick={handleQuickCreateClient}
                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Nuevo cliente</span>
              </button>
            </div>

            {selectedClient ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-7 w-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-950 truncate uppercase">
                      {selectedClient.nombres}
                    </p>
                    <p className="text-[11px] text-zinc-600 font-mono truncate">
                      {selectedClient.identificacion}
                      {selectedClient.mail ? ` · ${selectedClient.mail}` : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectClientId("");
                    setClientQuery("");
                    setTimeout(() => clientSearchRef.current?.focus(), 30);
                  }}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-white cursor-pointer shrink-0"
                  title="Cambiar cliente (volver a Consumidor Final)"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={clientSearchRef}
                  type="text"
                  value={clientQuery}
                  onFocus={() => {
                    setClientDropdownOpen(true);
                    setHighlightedClientIdx(0);
                  }}
                  onChange={(e) => {
                    setClientQuery(e.target.value);
                    setClientDropdownOpen(true);
                    setHighlightedClientIdx(0);
                  }}
                  onKeyDown={handleClientKeyDown}
                  placeholder="Consumidor Final · Buscar por cédula, RUC o nombre..."
                  className={`w-full pl-9 pr-8 py-2 border rounded-xl text-xs font-medium text-zinc-900 placeholder-zinc-400 focus:outline-none transition ${
                    exceedsConsumidorFinalLimit
                      ? "border-amber-400 bg-amber-50/40 focus:border-amber-600"
                      : "border-zinc-200 focus:border-zinc-900"
                  }`}
                />
                {clientQuery && (
                  <button
                    type="button"
                    onClick={() => setClientQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {clientDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg z-30 max-h-60 overflow-y-auto py-1">
                    {!clientQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectClientId("");
                          setClientDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-zinc-50 flex items-center justify-between border-b border-zinc-100 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-bold text-zinc-900">
                            CONSUMIDOR FINAL (9999999999999)
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            Venta rápida hasta $50.00 sin datos
                          </p>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Express
                        </span>
                      </button>
                    )}

                    {filteredClients.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseEnter={() => setHighlightedClientIdx(idx)}
                        onClick={() => {
                          onSelectClientId(String(c.id));
                          setClientQuery("");
                          setClientDropdownOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                          idx === highlightedClientIdx
                            ? "bg-zinc-900 text-white"
                            : "hover:bg-zinc-50 text-zinc-900"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate uppercase">
                            {c.nombres}
                          </p>
                          <p
                            className={`text-[11px] font-mono truncate ${
                              idx === highlightedClientIdx
                                ? "text-zinc-300"
                                : "text-zinc-500"
                            }`}
                          >
                            {c.identificacion}
                            {c.celular ? ` · ${c.celular}` : ""}
                          </p>
                        </div>
                      </button>
                    ))}

                    {filteredClients.length === 0 && (
                      <div className="px-3 py-3 text-center">
                        <p className="text-xs text-zinc-500 mb-2">
                          No existe &quot;{clientQuery}&quot; en tu cartera
                        </p>
                        <button
                          type="button"
                          onClick={handleQuickCreateClient}
                          className="w-full py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Registrar &quot;{clientQuery}&quot; ahora</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. CABECERA DEL TICKET */}
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
              <ShoppingCart className="h-4 w-4 text-emerald-700" />
              <span>Ticket ({totals.itemCount})</span>
            </h3>
            <div className="flex items-center gap-2">
              {posCart.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDiscountInputs((v) => !v)}
                    className={`text-[11px] font-bold flex items-center gap-1 px-2 py-1 rounded-md transition cursor-pointer ${
                      showDiscountInputs
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                    title="Mostrar/ocultar descuentos por ítem"
                  >
                    <Percent className="h-3 w-3" />
                    <span>Desc.</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePauseTicket}
                    className="text-[11px] font-bold text-amber-700 hover:bg-amber-50 px-2 py-1 rounded-md flex items-center gap-1 cursor-pointer transition"
                    title="Pausar venta y atender a otro cliente"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Pausar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPOSCart([])}
                    className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-1 rounded-md cursor-pointer transition"
                  >
                    Limpiar
                  </button>
                </>
              )}
            </div>
          </div>

          {/* 3. LISTA DE ÍTEMS EN CARRITO */}
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 pr-0.5 min-h-[120px]">
            {posCart.map((item) => {
              const lineBruto = item.product.precio * item.cantidad;
              const lineDesc = Math.min(lineBruto, Number(item.descuento) || 0);
              const lineNeto = Math.max(0, lineBruto - lineDesc);
              return (
                <div key={item.product.id} className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-zinc-900 truncate uppercase">
                        {item.product.nombre}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        ${item.product.precio.toFixed(2)} c/u · IVA {item.product.iva}%
                      </p>
                    </div>

                    {/* Control de cantidad editable */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, -1)}
                        className="h-7 w-7 border border-zinc-200 hover:bg-zinc-100 rounded-lg flex items-center justify-center text-zinc-700 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.cantidad}
                        onChange={(e) => setExactCartQty(item.product.id, e.target.value)}
                        className="w-12 h-7 text-center text-xs font-bold text-zinc-900 border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-900 tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, 1)}
                        className="h-7 w-7 border border-zinc-200 hover:bg-zinc-100 rounded-lg flex items-center justify-center text-zinc-700 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="text-right w-16 shrink-0">
                      <p className="text-xs font-black text-zinc-950 tabular-nums">
                        ${lineNeto.toFixed(2)}
                      </p>
                      {lineDesc > 0 && (
                        <p className="text-[10px] text-emerald-700 font-semibold tabular-nums">
                          -${lineDesc.toFixed(2)}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id)}
                      className="p-1 text-zinc-300 hover:text-red-600 cursor-pointer shrink-0"
                      title="Quitar producto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {showDiscountInputs && (
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-[10px] font-semibold text-zinc-500">
                        Descuento ($):
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.descuento || ""}
                        onChange={(e) => setItemDiscount(item.product.id, e.target.value)}
                        placeholder="0.00"
                        className="w-20 px-2 py-0.5 text-right text-xs font-semibold border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-900 tabular-nums"
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {posCart.length === 0 && (
              <div className="py-12 text-center text-zinc-400">
                <ShoppingCart className="h-7 w-7 mx-auto mb-2 text-zinc-300" />
                <p className="text-xs font-medium text-zinc-500">
                  Ticket vacío. Haz clic en un producto o escanea su código.
                </p>
              </div>
            )}
          </div>

          {/* 4. TOTALES, FORMA DE PAGO Y BOTÓN DE COBRO */}
          <div className="border-t border-zinc-200 pt-3 mt-2 space-y-3">
            {/* Resumen de subtotales */}
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-zinc-500 tabular-nums">
                <span>Subtotal 0% / Gravado</span>
                <span className="font-semibold text-zinc-800">
                  ${totals.subtotal0.toFixed(2)} / ${totals.subtotalIva.toFixed(2)}
                </span>
              </div>
              {totals.totalDescuento > 0 && (
                <div className="flex justify-between text-emerald-700 tabular-nums">
                  <span>Descuento aplicado</span>
                  <span className="font-semibold">
                    -${totals.totalDescuento.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-zinc-500 tabular-nums">
                <span>IVA</span>
                <span className="font-semibold text-zinc-800">
                  ${totals.valorIva.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-1.5 border-t border-zinc-100">
                <span className="text-xs font-black text-zinc-900 uppercase tracking-wider">
                  Total a Pagar
                </span>
                <span className="text-xl font-black text-zinc-950 tabular-nums">
                  ${totals.total.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Selector de forma de pago SRI */}
            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENT_METHODS.map((pm) => {
                const Icon = pm.icon;
                const active = formaPago === pm.code;
                return (
                  <button
                    key={pm.code}
                    type="button"
                    onClick={() => setFormaPago(pm.code)}
                    className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      active
                        ? "bg-zinc-950 border-zinc-950 text-white"
                        : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate max-w-full">{pm.short}</span>
                  </button>
                );
              })}
            </div>

            {/* Calculadora de efectivo (solo cuando es Efectivo 01) */}
            {formaPago === "01" && posCart.length > 0 && (
              <div className="space-y-1.5 bg-zinc-50 border border-zinc-200/80 rounded-xl p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                      $
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Recibido..."
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="w-full pl-6 pr-2 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-bold text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums"
                    />
                  </div>
                  {cashReceived !== "" && (
                    <div
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-black tabular-nums shrink-0 ${
                        changeAmount >= 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {changeAmount >= 0
                        ? `Cambio: $${changeAmount.toFixed(2)}`
                        : `Falta: $${Math.abs(changeAmount).toFixed(2)}`}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCashReceived(totals.total.toFixed(2))}
                    className="flex-1 py-1 rounded-md bg-white border border-zinc-200 hover:border-zinc-400 text-[10px] font-bold text-zinc-700 cursor-pointer"
                  >
                    Exacto
                  </button>
                  {QUICK_BILLS.map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => setCashReceived(String(bill))}
                      className="flex-1 py-1 rounded-md bg-white border border-zinc-200 hover:border-zinc-400 text-[10px] font-bold text-zinc-700 tabular-nums cursor-pointer"
                    >
                      ${bill}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Alerta en vivo regla SRI $50 Consumidor Final */}
            {exceedsConsumidorFinalLimit && (
              <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  El monto supera <strong>$50.00</strong> (límite SRI para Consumidor
                  Final). Selecciona o registra un cliente arriba para emitir.
                </span>
              </div>
            )}

            {/* Botón Principal de Cobro / Facturación */}
            <button
              type="button"
              disabled={posCart.length === 0 || submitting}
              onClick={triggerPrimaryCheckout}
              className={`w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm tracking-tight transition flex items-center justify-center gap-2 tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                exceedsConsumidorFinalLimit
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm"
              }`}
            >
              {submitting ? (
                <span>Emitiendo al SRI...</span>
              ) : exceedsConsumidorFinalLimit ? (
                <span>Seleccionar Cliente para Facturar · ${totals.total.toFixed(2)}</span>
              ) : isConsumidorFinal ? (
                <span>Cobrar Consumidor Final · ${totals.total.toFixed(2)}</span>
              ) : (
                <span className="truncate">
                  Facturar a {selectedClient!.nombres} · ${totals.total.toFixed(2)}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
