"use client";

import React, { useEffect, useState } from "react";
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
      direccion: found.direccion,
      mail: found.mail,
      celular: found.celular,
    });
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
        setClientForm({ identificacion: "", nombres: "", tipoIdentificacion: "05", direccion: "", mail: "", celular: "" });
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
            <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-950">Nueva Proforma / Cotización</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProforma} className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Cliente */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900">1. Datos del Cliente</span>
                  <select
                    onChange={(e) => handleSelectExistingClient(e.target.value)}
                    defaultValue=""
                    className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-700 bg-white"
                  >
                    <option value="">Cargar cliente existente...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.identificacion} — {c.nombres}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Cédula o RUC *"
                    value={clientForm.identificacion}
                    onChange={(e) =>
                      setClientForm({
                        ...clientForm,
                        identificacion: e.target.value,
                        tipoIdentificacion: e.target.value.trim().length === 13 ? "04" : "05",
                      })
                    }
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Nombres o Razón Social *"
                    value={clientForm.nombres}
                    onChange={(e) => setClientForm({ ...clientForm, nombres: e.target.value.toUpperCase() })}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    placeholder="Correo electrónico"
                    value={clientForm.mail}
                    onChange={(e) => setClientForm({ ...clientForm, mail: e.target.value })}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Celular / WhatsApp"
                    value={clientForm.celular}
                    onChange={(e) => setClientForm({ ...clientForm, celular: e.target.value })}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Ítems */}
              <div className="space-y-3 border-t border-zinc-200 pt-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900">2. Productos o Servicios</span>
                  <select
                    value={itemInput.productId}
                    onChange={(e) => handleSelectExistingProduct(e.target.value)}
                    className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-700 bg-white"
                  >
                    <option value="">Seleccionar del catálogo...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (${p.precio.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Descripción del servicio/producto"
                    value={itemInput.nombre}
                    onChange={(e) => setItemInput({ ...itemInput, nombre: e.target.value })}
                    className="col-span-2 sm:col-span-5 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Cant."
                    value={itemInput.cantidad}
                    onChange={(e) => setItemInput({ ...itemInput, cantidad: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-zinc-300 px-2.5 py-2 text-xs text-center font-mono"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Precio $"
                    value={itemInput.precio}
                    onChange={(e) => setItemInput({ ...itemInput, precio: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-zinc-300 px-2.5 py-2 text-xs text-right font-mono"
                  />
                  <select
                    value={itemInput.iva}
                    onChange={(e) => setItemInput({ ...itemInput, iva: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-zinc-300 px-2 py-2 text-xs bg-white"
                  >
                    <option value="15">15%</option>
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddDraftItem}
                    className="col-span-2 sm:col-span-1 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white py-2 flex items-center justify-center cursor-pointer"
                    title="Agregar ítem"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {draftItems.length > 0 && (
                  <div className="border border-zinc-200 rounded-xl divide-y divide-zinc-100 text-xs">
                    {draftItems.map((it, idx) => (
                      <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate">{it.nombre}</p>
                          <p className="text-[11px] text-zinc-500 font-mono">
                            {it.cantidad} × ${parseFloat(it.precio).toFixed(2)} · IVA {it.iva}%
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="px-3 py-2.5 bg-zinc-50 flex items-center justify-between font-bold text-zinc-950">
                      <span>Total cotizado:</span>
                      <span className="font-mono text-emerald-700 text-sm tabular-nums">
                        ${draftTotals.total.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Validez y notas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-200 pt-4">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Validez (días)</label>
                  <input
                    type="number"
                    min="1"
                    value={validezDias}
                    onChange={(e) => setValidezDias(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Observaciones (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Condiciones de pago, tiempo de entrega..."
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-semibold text-zinc-700 cursor-pointer"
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
