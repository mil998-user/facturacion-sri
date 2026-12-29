"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Plus,
  Download,
  ArrowRightCircle,
  Trash2,
  MessageSquare,
  X,
  Loader2,
  CheckCircle2,
  Search,
  UserCheck,
  Package,
} from "lucide-react";

export interface ProformaItemRecord {
  productId?: string;
  codigoPrincipal?: string;
  nombre: string;
  cantidad: string;
  precio: string;
  descuento: string;
  iva: string;
  isDynamic?: boolean;
}

export interface ProformaRecord {
  id: number;
  numero: string;
  clientIdentificacion: string;
  clientNombres: string;
  clientTipoIdentificacion: string;
  clientDireccion: string;
  clientMail: string;
  clientCelular: string;
  fechaEmision: string;
  validezDias: number;
  subtotal0: number;
  subtotalIva: number;
  valorIva: number;
  total: number;
  estado: string;
  observaciones?: string | null;
  items: ProformaItemRecord[];
}

interface ProformasTabProps {
  issuerId: number;
  clients: Array<{
    id: number;
    nombres: string;
    tipoIdentificacion: string;
    identificacion: string;
    direccion: string;
    mail: string;
    celular: string;
  }>;
  products: Array<{
    id: number;
    codigoPrincipal: string;
    nombre: string;
    precio: number;
    iva: number;
  }>;
  getApiUrl: (path: string) => string;
  onConvertToInvoice: (proforma: ProformaRecord) => void;
}

export default function ProformasTab({
  issuerId,
  clients,
  products,
  getApiUrl,
  onConvertToInvoice,
}: ProformasTabProps) {
  const [proformas, setProformas] = useState<ProformaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [clientForm, setClientForm] = useState({
    identificacion: "",
    nombres: "",
    tipoIdentificacion: "05",
    direccion: "",
    mail: "",
    celular: "",
  });
  const [validezDias, setValidezDias] = useState("15");
  const [observaciones, setObservaciones] = useState("");
  const [draftItems, setDraftItems] = useState<ProformaItemRecord[]>([]);
  const [itemInput, setItemInput] = useState({
    productId: "",
    nombre: "",
    cantidad: "1",
    precio: "",
    iva: "15",
  });

  // Buscador inteligente de clientes en el modal
  const [clientQuery, setClientQuery] = useState("");
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [highlightedClientIdx, setHighlightedClientIdx] = useState(0);
  const [loadedClientLabel, setLoadedClientLabel] = useState<string | null>(null);
  const clientBoxRef = useRef<HTMLDivElement>(null);

  // Buscador inteligente de productos del catálogo en el modal
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [highlightedProductIdx, setHighlightedProductIdx] = useState(0);
  const productBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (clientBoxRef.current && !clientBoxRef.current.contains(e.target as Node)) {
        setClientDropdownOpen(false);
      }
      if (productBoxRef.current && !productBoxRef.current.contains(e.target as Node)) {
        setProductDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filteredModalClients = useMemo(() => {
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

  const filteredModalProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 8);
    return products
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.codigoPrincipal.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [products, productQuery]);

  const fetchProformas = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiUrl("/api/proformas"), {
        headers: { "x-issuer-id": String(issuerId) },
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.proformas)) {
        setProformas(data.proformas);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (issuerId) fetchProformas();
  }, [issuerId]);

  const handleSelectExistingClient = (clientIdStr: string) => {
    const found = clients.find((c) => String(c.id) === clientIdStr);
    if (!found) return;
    setClientForm({
      identificacion: found.identificacion,
      nombres: found.nombres,
      tipoIdentificacion: found.tipoIdentificacion,
      direccion: found.direccion || "",
      mail: found.mail || "",
      celular: found.celular || "",
    });
    setLoadedClientLabel(`${found.identificacion} — ${found.nombres}`);
    setClientQuery("");
    setClientDropdownOpen(false);
  };

  const handleClearClientForm = () => {
    setClientForm({
      identificacion: "",
      nombres: "",
      tipoIdentificacion: "05",
      direccion: "",
      mail: "",
      celular: "",
    });
    setLoadedClientLabel(null);
    setClientQuery("");
  };

  const handleSelectExistingProduct = (prodIdStr: string) => {
    const found = products.find((p) => String(p.id) === prodIdStr);
    if (!found) {
      setItemInput({ ...itemInput, productId: "" });
      return;
    }
    setItemInput({
      productId: String(found.id),
      nombre: found.nombre,
      cantidad: "1",
      precio: String(found.precio),
      iva: String(found.iva),
    });
    setProductQuery("");
    setProductDropdownOpen(false);
  };

  const handleClientSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!clientDropdownOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setClientDropdownOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedClientIdx((prev) =>
        filteredModalClients.length === 0 ? 0 : (prev + 1) % filteredModalClients.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedClientIdx((prev) =>
        filteredModalClients.length === 0
          ? 0
          : (prev - 1 + filteredModalClients.length) % filteredModalClients.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredModalClients[highlightedClientIdx];
      if (target) handleSelectExistingClient(String(target.id));
    } else if (e.key === "Escape") {
      setClientDropdownOpen(false);
    }
  };

  const handleProductSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!productDropdownOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setProductDropdownOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedProductIdx((prev) =>
        filteredModalProducts.length === 0 ? 0 : (prev + 1) % filteredModalProducts.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedProductIdx((prev) =>
        filteredModalProducts.length === 0
          ? 0
          : (prev - 1 + filteredModalProducts.length) % filteredModalProducts.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredModalProducts[highlightedProductIdx];
      if (target) handleSelectExistingProduct(String(target.id));
    } else if (e.key === "Escape") {
      setProductDropdownOpen(false);
    }
  };

  const handleAddDraftItem = () => {
    if (!itemInput.nombre.trim() || !itemInput.precio) return;
    setDraftItems((prev) => [
      ...prev,
      {
        productId: itemInput.productId || "",
        nombre: itemInput.nombre.trim(),
        cantidad: itemInput.cantidad || "1",
        precio: itemInput.precio,
        descuento: "0",
        iva: itemInput.iva || "0",
        isDynamic: !itemInput.productId,
      },
    ]);
    setItemInput({ productId: "", nombre: "", cantidad: "1", precio: "", iva: "15" });
  };

  const draftTotals = draftItems.reduce(
    (acc, it) => {
      const c = parseFloat(it.cantidad) || 1;
      const p = parseFloat(it.precio) || 0;
      const iva = parseFloat(it.iva) || 0;
      const sub = c * p;
      const tax = sub * (iva / 100);
      return { sub: acc.sub + sub, tax: acc.tax + tax, total: acc.total + sub + tax };
    },
    { sub: 0, tax: 0, total: 0 }
  );

  const handleCreateProforma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientForm.identificacion.trim() || !clientForm.nombres.trim()) {
      alert("Ingresa la identificación y el nombre del cliente.");
      return;
    }
    if (draftItems.length === 0) {
      alert("Agrega al menos un producto o servicio a la cotización.");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(getApiUrl("/api/proformas"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-issuer-id": String(issuerId),
        },
        body: JSON.stringify({
          client: clientForm,
          validezDias: parseInt(validezDias, 10) || 15,
          observaciones,
          items: draftItems,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowCreateModal(false);
        handleClearClientForm();
        setProductQuery("");
        setDraftItems([]);
        setObservaciones("");
        fetchProformas();
      } else {
        alert(data.error || "No se pudo guardar la proforma.");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async (proforma: ProformaRecord) => {
    await fetch(getApiUrl("/api/proformas"), {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-issuer-id": String(issuerId),
      },
      body: JSON.stringify({ id: proforma.id, estado: "FACTURADA" }),
    }).catch(() => {});
    onConvertToInvoice(proforma);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("¿Eliminar esta proforma?")) return;
    await fetch(getApiUrl(`/api/proformas?id=${id}`), {
      method: "DELETE",
      headers: { "x-issuer-id": String(issuerId) },
    });
    fetchProformas();
  };

  const filtered = proformas.filter(
    (p) =>
      p.numero.toLowerCase().includes(search.toLowerCase()) ||
      p.clientNombres.toLowerCase().includes(search.toLowerCase()) ||
      p.clientIdentificacion.includes(search)
  );

  return (
    <div className="space-y-5 animate-fade-in font-sans">
      {/* Cabecera y acciones */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-zinc-950 tracking-tight flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-700" />
            Proformas y Cotizaciones
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Crea cotizaciones profesionales en PDF y conviértelas en Factura Electrónica SRI en 1 clic.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar proforma o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl border border-zinc-200 text-xs focus:outline-none focus:border-zinc-900"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            Nueva Proforma
          </button>
        </div>
      </div>

      {/* Lista de proformas */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando proformas...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center px-4 space-y-2">
            <p className="text-sm font-semibold text-zinc-800">Aún no tienes proformas registradas</p>
            <p className="text-xs text-zinc-500">
              Crea tu primera cotización y envíala en PDF o WhatsApp antes de facturar al SRI.
            </p>
          </div>
        ) : (
          <>
            {/* Vista Móvil (Tarjetas) */}
            <div className="md:hidden divide-y divide-zinc-100">
              {filtered.map((p) => {
                const phone = (p.clientCelular || "").replace(/\D/g, "");
                const waText = encodeURIComponent(
                  `Hola ${p.clientNombres}, te compartimos tu cotización ${p.numero} por $${p.total.toFixed(2)} (válida ${p.validezDias} días).`
                );
                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-xs text-zinc-950">{p.numero}</span>
                        <p className="text-[11px] text-zinc-500">
                          {new Date(p.fechaEmision).toLocaleDateString("es-EC")} · Validez {p.validezDias}d
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-black text-sm text-zinc-950 tabular-nums">${p.total.toFixed(2)}</div>
                        <span
                          className={`inline-block text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                            p.estado === "FACTURADA"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-zinc-100 text-zinc-700 border-zinc-200"
                          }`}
                        >
                          {p.estado}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs">
                      <p className="font-bold text-zinc-900 uppercase truncate">{p.clientNombres}</p>
                      <p className="font-mono text-[11px] text-zinc-500">{p.clientIdentificacion}</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleConvert(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 text-white text-[11px] font-semibold"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5 text-emerald-400" />
                        Facturar SRI
                      </button>
                      <a
                        href={getApiUrl(`/api/proformas/pdf?id=${p.id}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 text-[11px] font-semibold"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </a>
                      {phone && (
                        <a
                          href={`https://wa.me/${phone.startsWith("0") ? "593" + phone.slice(1) : phone}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-semibold"
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="inline-flex items-center px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vista Escritorio (Tabla) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Número</th>
                    <th className="px-5 py-3">Fecha / Validez</th>
                    <th className="px-5 py-3">Cliente</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-center">Estado</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filtered.map((p) => {
                    const phone = (p.clientCelular || "").replace(/\D/g, "");
                    const waText = encodeURIComponent(
                      `Hola ${p.clientNombres}, te compartimos tu cotización ${p.numero} por $${p.total.toFixed(2)} (válida ${p.validezDias} días).`
                    );
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50/70 transition">
                        <td className="px-5 py-3.5 font-mono font-bold text-zinc-900">{p.numero}</td>
                        <td className="px-5 py-3.5 text-zinc-600">
                          {new Date(p.fechaEmision).toLocaleDateString("es-EC")}
                          <span className="block text-[10px] text-zinc-400">{p.validezDias} días vigencia</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-zinc-900 uppercase">{p.clientNombres}</div>
                          <div className="font-mono text-[10px] text-zinc-500">{p.clientIdentificacion}</div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-zinc-950 tabular-nums">
                          ${p.total.toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                              p.estado === "FACTURADA"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-zinc-100 text-zinc-700 border-zinc-200"
                            }`}
                          >
                            {p.estado}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleConvert(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-[11px] font-semibold cursor-pointer"
                            title="Cargar esta proforma en Emitir Factura SRI"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5 text-emerald-400" />
                            Convertir a Factura
                          </button>
                          <a
                            href={getApiUrl(`/api/proformas/pdf?id=${p.id}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-[11px] font-semibold"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </a>
                          {phone && (
                            <a
                              href={`https://wa.me/${phone.startsWith("0") ? "593" + phone.slice(1) : phone}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="inline-flex items-center px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Crear Nueva Proforma */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold text-zinc-950">Nueva Proforma / Cotización</h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Busca un cliente existente o ingresa los datos manualmente
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateProforma}
              className="p-5 sm:p-6 overflow-y-auto overflow-x-hidden space-y-5 flex-1 min-w-0"
            >
              {/* 1. Datos del Cliente */}
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-950 uppercase tracking-wider">
                    1. Datos del Cliente
                  </span>
                  {(loadedClientLabel || clientForm.identificacion || clientForm.nombres) && (
                    <button
                      type="button"
                      onClick={handleClearClientForm}
                      className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 cursor-pointer"
                    >
                      <X className="h-3 w-3" /> Limpiar datos
                    </button>
                  )}
                </div>

                {/* Buscador inteligente de clientes */}
                <div ref={clientBoxRef} className="relative min-w-0">
                  <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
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
                    onKeyDown={handleClientSearchKeyDown}
                    placeholder="Buscar cliente existente por cédula, RUC, nombre, correo o celular..."
                    className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-zinc-300 bg-zinc-50/50 focus:bg-white text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-950 transition"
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
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto py-1">
                      {filteredModalClients.length > 0 ? (
                        filteredModalClients.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onMouseEnter={() => setHighlightedClientIdx(idx)}
                            onClick={() => handleSelectExistingClient(String(c.id))}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                              idx === highlightedClientIdx
                                ? "bg-zinc-950 text-white"
                                : "hover:bg-zinc-50 text-zinc-900"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate uppercase">{c.nombres}</p>
                              <p
                                className={`text-[11px] font-mono truncate ${
                                  idx === highlightedClientIdx ? "text-zinc-300" : "text-zinc-500"
                                }`}
                              >
                                {c.identificacion}
                                {c.celular ? ` · ${c.celular}` : ""}
                                {c.mail ? ` · ${c.mail}` : ""}
                              </p>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-3 text-center text-xs text-zinc-500">
                          No se encontró &quot;{clientQuery}&quot;. Puedes escribir los datos abajo directamente.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {loadedClientLabel && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold min-w-0">
                    <UserCheck className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Cliente cargado: {loadedClientLabel}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Cédula o RUC *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. 1102368972001"
                      value={clientForm.identificacion}
                      onChange={(e) => {
                        setLoadedClientLabel(null);
                        setClientForm({
                          ...clientForm,
                          identificacion: e.target.value,
                          tipoIdentificacion: e.target.value.trim().length === 13 ? "04" : "05",
                        });
                      }}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Nombres o Razón Social *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nombre completo o empresa"
                      value={clientForm.nombres}
                      onChange={(e) => {
                        setLoadedClientLabel(null);
                        setClientForm({ ...clientForm, nombres: e.target.value.toUpperCase() });
                      }}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      placeholder="cliente@correo.com"
                      value={clientForm.mail}
                      onChange={(e) => setClientForm({ ...clientForm, mail: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Celular / WhatsApp
                    </label>
                    <input
                      type="text"
                      placeholder="0999999999"
                      value={clientForm.celular}
                      onChange={(e) => setClientForm({ ...clientForm, celular: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Dirección (Opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ciudad / Calle principal"
                      value={clientForm.direccion}
                      onChange={(e) => setClientForm({ ...clientForm, direccion: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Productos o Servicios */}
              <div className="space-y-3 border-t border-zinc-200 pt-4 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-950 uppercase tracking-wider">
                    2. Productos o Servicios
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    {products.length} en catálogo
                  </span>
                </div>

                {/* Buscador de productos del catálogo */}
                {products.length > 0 && (
                  <div ref={productBoxRef} className="relative min-w-0">
                    <Package className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={productQuery}
                      onFocus={() => {
                        setProductDropdownOpen(true);
                        setHighlightedProductIdx(0);
                      }}
                      onChange={(e) => {
                        setProductQuery(e.target.value);
                        setProductDropdownOpen(true);
                        setHighlightedProductIdx(0);
                      }}
                      onKeyDown={handleProductSearchKeyDown}
                      placeholder="Buscar producto del catálogo por nombre o código..."
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-zinc-300 bg-zinc-50/50 focus:bg-white text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-950 transition"
                    />
                    {productQuery && (
                      <button
                        type="button"
                        onClick={() => setProductQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {productDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-xl z-30 max-h-52 overflow-y-auto py-1">
                        {filteredModalProducts.length > 0 ? (
                          filteredModalProducts.map((p, idx) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseEnter={() => setHighlightedProductIdx(idx)}
                              onClick={() => handleSelectExistingProduct(String(p.id))}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                                idx === highlightedProductIdx
                                  ? "bg-zinc-950 text-white"
                                  : "hover:bg-zinc-50 text-zinc-900"
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold truncate uppercase">{p.nombre}</p>
                                <p
                                  className={`text-[11px] font-mono truncate ${
                                    idx === highlightedProductIdx ? "text-zinc-300" : "text-zinc-500"
                                  }`}
                                >
                                  {p.codigoPrincipal} · IVA {p.iva}%
                                </p>
                              </div>
                              <span
                                className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                                  idx === highlightedProductIdx ? "text-emerald-400" : "text-zinc-900"
                                }`}
                              >
                                ${p.precio.toFixed(2)}
                              </span>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-3 text-center text-xs text-zinc-500">
                            Sin coincidencias. Escribe el ítem manualmente abajo.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Descripción del servicio o producto"
                    value={itemInput.nombre}
                    onChange={(e) => setItemInput({ ...itemInput, nombre: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDraftItem();
                      }
                    }}
                    className="col-span-2 sm:col-span-5 rounded-xl border border-zinc-300 px-3 py-2 text-xs focus:outline-none focus:border-zinc-950"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    placeholder="Cant."
                    value={itemInput.cantidad}
                    onChange={(e) => setItemInput({ ...itemInput, cantidad: e.target.value })}
                    className="sm:col-span-2 rounded-xl border border-zinc-300 px-2.5 py-2 text-xs text-center font-mono focus:outline-none focus:border-zinc-950"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="Precio $"
                    value={itemInput.precio}
                    onChange={(e) => setItemInput({ ...itemInput, precio: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDraftItem();
                      }
                    }}
                    className="sm:col-span-2 rounded-xl border border-zinc-300 px-2.5 py-2 text-xs text-right font-mono focus:outline-none focus:border-zinc-950"
                  />
                  <select
                    value={itemInput.iva}
                    onChange={(e) => setItemInput({ ...itemInput, iva: e.target.value })}
                    className="sm:col-span-2 rounded-xl border border-zinc-300 px-2 py-2 text-xs bg-white focus:outline-none focus:border-zinc-950"
                  >
                    <option value="15">15%</option>
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddDraftItem}
                    className="col-span-2 sm:col-span-1 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white py-2 flex items-center justify-center cursor-pointer"
                    title="Agregar ítem"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {draftItems.length > 0 && (
                  <div className="border border-zinc-200 rounded-xl divide-y divide-zinc-100 text-xs overflow-hidden">
                    {draftItems.map((it, idx) => {
                      const lineTotal =
                        (parseFloat(it.cantidad) || 0) *
                        (parseFloat(it.precio) || 0) *
                        (1 + (parseFloat(it.iva) || 0) / 100);
                      return (
                        <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-zinc-900 truncate">{it.nombre}</p>
                            <p className="text-[11px] text-zinc-500 font-mono tabular-nums">
                              {it.cantidad} × ${parseFloat(it.precio).toFixed(2)} · IVA {it.iva}%
                            </p>
                          </div>
                          <span className="font-mono font-bold text-zinc-900 tabular-nums shrink-0">
                            ${lineTotal.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-zinc-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                            title="Quitar ítem"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    <div className="px-3 py-2.5 bg-zinc-50 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                        <span>Subtotal / IVA</span>
                        <span className="font-mono font-semibold text-zinc-700">
                          ${draftTotals.sub.toFixed(2)} + ${draftTotals.tax.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-zinc-950">
                        <span>Total cotizado</span>
                        <span className="font-mono text-emerald-700 text-sm tabular-nums">
                          ${draftTotals.total.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Validez y notas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-200 pt-4">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Validez (días)</label>
                  <input
                    type="number"
                    min="1"
                    value={validezDias}
                    onChange={(e) => setValidezDias(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Observaciones (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Condiciones de pago, tiempo de entrega..."
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  Guardar Proforma
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
